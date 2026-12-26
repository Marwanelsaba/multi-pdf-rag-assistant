from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from backend import auth, database
from backend.main import app
from backend.models.chat import ChatMessage
from backend.models.document import Document
from backend.models.session import Session as ChatSession
from backend.routers import dashboard
from backend.services import llm_service, rag_service
from scripts.pdf_fixture import pdf_bytes
from tests.test_workspace import Model, ask, session, upload


def answer_with(monkeypatch, output):
    monkeypatch.setattr(rag_service, "get_llm", lambda: Model(output))


def cite_every_passage(prompt):
    return "Mars " + " ".join(passage["reference"] for passage in prompt["passages"])


def test_dashboard_summarizes_documents_chats_and_questions(client, monkeypatch):
    first, second = session(client), session(client)
    client.patch(f"/api/sessions/{first}", json={"name": "Planets"})
    atlas = upload(client, first, pdf_bytes("Cobalt beacon on Mars.", "Copper lamps on Mars."), "atlas.pdf").json()
    unused = upload(client, second, pdf_bytes("A red kite is a bird."), "birds.pdf").json()
    answer_with(monkeypatch, cite_every_passage)
    assert ask(client, first, "Where is the beacon?").json()["sources"]
    answer_with(monkeypatch, rag_service.NO_ANSWER)
    ask(client, first, "Who built the beacon?")

    data = client.get("/api/dashboard").json()
    assert data["totals"] == {
        "documents": 2, "pages": 3, "passages": 3, "chats": 2, "questions": 2, "answered": 1,
    }
    # Two cited pages of one PDF still count as one answer.
    assert [(item["id"], item["citations"], item["session_name"]) for item in data["documents"]] == [
        (unused["document_id"], 0, "New Chat"), (atlas["document_id"], 1, "Planets"),
    ]
    assert [(item["answered"], item["document_ids"]) for item in data["questions"]] == [
        (True, [atlas["document_id"]]), (False, []),
    ]
    asked_at = datetime.fromisoformat(data["questions"][-1]["asked_at"])
    assert asked_at.utcoffset() == timedelta(0)
    assert abs(datetime.now(timezone.utc) - asked_at) < timedelta(minutes=1)
    assert [(item["question"], item["session_id"], item["session_name"]) for item in data["unanswered"]] == [
        ("Who built the beacon?", first, "Planets"),
    ]
    # The chat that was used last comes first, even though the other one is newer.
    assert [(item["id"], item["last_question"], item["questions"], item["documents"]) for item in data["recent_chats"]] == [
        (first, "Who built the beacon?", 2, 1), (second, None, 0, 1),
    ]

    # An answer replaces the failed attempt, and a deleted PDF disappears from every count.
    answer_with(monkeypatch, cite_every_passage)
    ask(client, first, "who built the beacon?")
    assert client.get("/api/dashboard").json()["unanswered"] == []
    client.delete(f'/api/documents/{atlas["document_id"]}')
    data = client.get("/api/dashboard").json()
    assert [item["filename"] for item in data["documents"]] == ["birds.pdf"]
    assert [(item["answered"], item["document_ids"]) for item in data["questions"]] == [
        (True, []), (False, []), (True, []),
    ]
    client.delete(f"/api/sessions/{first}")
    data = client.get("/api/dashboard").json()
    assert data["totals"]["questions"] == 0 and data["questions"] == []
    assert [item["id"] for item in data["recent_chats"]] == [second]


def test_dashboard_of_an_empty_workspace(client):
    data = client.get("/dashboard").json()
    assert set(data["totals"].values()) == {0}
    assert all(data[key] == [] for key in ("questions", "unanswered", "recent_chats", "documents"))


def test_dashboard_reads_records_from_earlier_versions(client):
    old = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=dashboard.ACTIVITY_DAYS + 1)
    with database.SessionLocal() as db:
        chat = ChatSession(name="Old chat")
        db.add(chat)
        db.flush()
        document = Document(filename="old.pdf", file_hash="0", session_id=chat.id, page_count=4)
        db.add(document)
        db.flush()

        def add(role, sources=None, created_at=None):
            message = ChatMessage(session_id=chat.id, role=role, content=role)
            if sources is not None:
                message.set_sources(sources)
            db.add(message)
            db.flush()
            # The column default fills in the current time, so set missing times afterwards.
            message.created_at = created_at
            db.flush()

        # Citations without a document UID, an answer without a time, and a question without a reply.
        add("user", created_at=old)
        add("assistant", [{"file": "old.pdf", "page": 1, "document_id": document.id}], old)
        add("user")
        add("assistant", [{"file": "gone.pdf", "page": 1, "document_id": document.id, "document_uid": "gone"}])
        add("assistant")
        add("user")
        chat.created_at = document.upload_date = None
        db.commit()

    data = client.get("/api/dashboard").json()
    assert data["totals"] == {
        "documents": 1, "pages": 4, "passages": 0, "chats": 1, "questions": 3, "answered": 2,
    }
    assert data["documents"][0]["citations"] == 1
    assert data["documents"][0]["upload_date"] is None
    assert data["questions"] == []
    assert data["unanswered"][0]["asked_at"] is None
    assert datetime.fromisoformat(data["recent_chats"][0]["last_activity"]).replace(tzinfo=None) == old


def test_dashboard_lists_only_the_newest_items(client):
    chats = [session(client) for _ in range(dashboard.RECENT_ITEMS + 2)]
    for chat in chats:
        ask(client, chat, f"Question {chat}")
    data = client.get("/api/dashboard").json()
    newest = chats[:-dashboard.RECENT_ITEMS - 1:-1]
    assert data["totals"]["chats"] == data["totals"]["questions"] == len(data["questions"]) == len(chats)
    assert [item["id"] for item in data["recent_chats"]] == newest
    assert [item["question"] for item in data["unanswered"]] == [f"Question {chat}" for chat in newest]


def test_unanswered_question_can_be_asked_again_in_full(client):
    question = "Why? " * 399 + "Done?"
    ask(client, session(client), question)
    assert client.get("/api/dashboard").json()["unanswered"][0]["question"] == question


def test_dashboard_and_status_respect_accounts(isolated, monkeypatch):
    monkeypatch.setattr(auth, "AUTH_ENABLED", True)
    monkeypatch.setattr(dashboard, "get_model_state", lambda: "ready")
    with TestClient(app) as alice, TestClient(app) as bob:
        assert alice.get("/api/dashboard").status_code == 401
        assert alice.get("/api/status").status_code == 401
        for client, username in ((alice, "alice"), (bob, "bob")):
            client.post("/api/auth/register", json={"username": username, "password": "some-long-password"})
        chat = session(alice)
        upload(alice, chat, pdf_bytes("Account-specific PDF."))
        ask(alice, session(alice), "A private question?")
        assert alice.get("/api/dashboard").json()["totals"]["questions"] == 1
        hidden = bob.get("/api/dashboard").json()
        assert set(hidden["totals"].values()) == {0}
        assert all(hidden[key] == [] for key in ("questions", "unanswered", "recent_chats", "documents"))
        assert bob.get("/api/status").json()["state"] == "ready"


@pytest.mark.parametrize(("configured", "installed", "state"), [
    ("qwen2.5:7b", ["llama3:latest", "qwen2.5:7b"], "ready"),
    ("llama3", ["llama3:latest"], "ready"),
    ("Team/Model", ["team/model:latest"], "ready"),
    ("qwen2.5:7b", ["qwen2.5:3b"], "missing"),
    ("qwen2.5:7b", [], "missing"),
    ("qwen2.5:7b", None, "offline"),
])
def test_status_reports_whether_the_model_can_answer(client, monkeypatch, configured, installed, state):
    def list_models():
        if installed is None:
            raise ConnectionError("Ollama unavailable")
        return SimpleNamespace(models=[SimpleNamespace(model=name) for name in installed])

    monkeypatch.setattr(llm_service, "OLLAMA_MODEL", configured)
    monkeypatch.setattr(llm_service, "get_ollama_client", lambda: SimpleNamespace(list=list_models))
    status = client.get("/api/status").json()
    assert status["state"] == state
    assert status["model"] and status["embedding_model"]
