import json
from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import case
from sqlalchemy.orm import Session

from backend.auth import current_owner
from backend.config import EMBEDDING_MODEL, OLLAMA_MODEL
from backend.database import get_db
from backend.models.chat import ChatMessage
from backend.models.document import Document
from backend.models.session import Session as ChatSession
from backend.services.llm_service import get_model_state

router = APIRouter(tags=["Dashboard"])
ACTIVITY_DAYS = 90
RECENT_ITEMS = 5
NEVER = datetime.min.replace(tzinfo=timezone.utc)


def as_utc(value):
    # The database stores UTC without an offset, which browsers would read as local time.
    return value and value.replace(tzinfo=timezone.utc)


def load_questions(db, owner_id, documents):
    """Pair each question with the current documents its answer cites, in the order they were asked."""
    ids_by_uid = {document.document_uid: document.id for document in documents}
    known_ids = set(ids_by_uid.values())
    messages = db.query(
        ChatMessage.session_id, ChatMessage.role, ChatMessage.sources, ChatMessage.created_at,
        # Leave out the answers, because they can be long and are not shown.
        case((ChatMessage.role == "user", ChatMessage.content)).label("question"),
    ).join(ChatSession).filter(ChatSession.owner_id == owner_id).order_by(ChatMessage.id)

    questions = []
    waiting = {}
    for message in messages:
        if message.role == "user":
            waiting[message.session_id] = question = {
                "session_id": message.session_id, "text": message.question,
                "asked_at": as_utc(message.created_at), "answered": False, "document_ids": [],
            }
            questions.append(question)
        elif question := waiting.pop(message.session_id, None):
            sources = json.loads(message.sources or "[]")
            cited = {
                ids_by_uid.get(source["document_uid"]) if source.get("document_uid") else source.get("document_id")
                for source in sources
            }
            question["answered"] = bool(sources)
            question["document_ids"] = sorted(cited & known_ids)
    return questions


def latest_unanswered(questions):
    """Return the newest questions without an answer. Asking again replaces the earlier attempt."""
    unanswered = []
    seen = set()
    for question in reversed(questions):
        attempt = (question["session_id"], question["text"].casefold())
        if attempt not in seen and not question["answered"]:
            unanswered.append(question)
        seen.add(attempt)
    return unanswered[:RECENT_ITEMS]


@router.get("/dashboard")
def get_dashboard(db: Session = Depends(get_db), owner_id: int | None = Depends(current_owner)):
    sessions = db.query(ChatSession).filter_by(owner_id=owner_id).order_by(ChatSession.id.desc()).all()
    documents = db.query(Document).join(ChatSession).filter(
        ChatSession.owner_id == owner_id
    ).order_by(Document.id.desc()).all()
    questions = load_questions(db, owner_id, documents)

    names = {session.id: session.name for session in sessions}
    citations = Counter(document_id for question in questions for document_id in question["document_ids"])
    chat_documents = Counter(document.session_id for document in documents)
    chat_questions = Counter(question["session_id"] for question in questions)
    last_question = {question["session_id"]: question["text"] for question in questions}
    last_activity = {}
    for session_id, when in (
        *((session.id, as_utc(session.created_at)) for session in sessions),
        *((document.session_id, as_utc(document.upload_date)) for document in documents),
        *((question["session_id"], question["asked_at"]) for question in questions),
    ):
        last_activity[session_id] = max(last_activity.get(session_id, NEVER), when or NEVER)

    recent = sorted(sessions, key=lambda session: last_activity[session.id], reverse=True)[:RECENT_ITEMS]
    since = datetime.now(timezone.utc) - timedelta(days=ACTIVITY_DAYS)
    return {
        "totals": {
            "documents": len(documents),
            "pages": sum(document.page_count for document in documents),
            "passages": sum(document.chunk_count for document in documents),
            "chats": len(sessions),
            "questions": len(questions),
            "answered": sum(question["answered"] for question in questions),
        },
        "questions": [
            {key: question[key] for key in ("asked_at", "answered", "document_ids")}
            for question in questions if question["asked_at"] and question["asked_at"] >= since
        ],
        "unanswered": [
            {
                "session_id": question["session_id"], "session_name": names.get(question["session_id"]),
                "question": question["text"], "asked_at": question["asked_at"],
            }
            for question in latest_unanswered(questions)
        ],
        "recent_chats": [
            {
                "id": session.id, "name": session.name, "last_question": last_question.get(session.id),
                "last_activity": None if last_activity[session.id] == NEVER else last_activity[session.id],
                "questions": chat_questions[session.id], "documents": chat_documents[session.id],
            }
            for session in recent
        ],
        "documents": [
            {
                "id": document.id, "filename": document.filename,
                "page_count": document.page_count, "chunk_count": document.chunk_count,
                "session_id": document.session_id, "session_name": names.get(document.session_id),
                "upload_date": as_utc(document.upload_date), "citations": citations[document.id],
            }
            for document in documents
        ],
    }


@router.get("/status")
def get_status(owner_id: int | None = Depends(current_owner)):
    return {"state": get_model_state(), "model": OLLAMA_MODEL, "embedding_model": EMBEDDING_MODEL}
