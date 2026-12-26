import json

import pytest
from langchain_core.messages import AIMessage, AIMessageChunk

from backend.services import rag_service
from scripts.pdf_fixture import pdf_bytes
from tests.test_workspace import ask, session, upload


class UncitedModel:
    """Answers without source markers, then replies to the request to name its passages."""

    def __init__(self, answer, markers):
        self.answer = answer
        self.markers = markers
        self.requests = []

    def stream(self, _messages):
        yield AIMessageChunk(content=self.answer)

    def invoke(self, messages):
        self.requests.append(messages)
        passages = json.loads(messages[1].content)["passages"]
        return AIMessage(content=self.markers(passages) if callable(self.markers) else self.markers)


def ask_uncited(client, monkeypatch, answer, markers):
    sid = session(client)
    upload(client, sid, pdf_bytes("Gardens contain copper lamps.", "The cobalt beacon is on Mars."), "atlas.pdf")
    model = UncitedModel(answer, markers)
    monkeypatch.setattr(rag_service, "get_llm", lambda: model)
    response = ask(client, sid)
    assert response.status_code == 200, response.text
    return response.json(), model


def test_uncited_answer_is_kept_when_the_model_names_its_passages(client, monkeypatch):
    answer = "The cobalt beacon is on Mars."

    def second_page(passages):
        return next(passage["reference"] for passage in passages if passage["page"] == 2)

    result, model = ask_uncited(client, monkeypatch, answer, second_page)
    assert result["answer"] == answer
    assert [(source["file"], source["page"]) for source in result["sources"]] == [("atlas.pdf", 2)]
    # The follow-up shows the model the same passages and its own answer.
    assert len(model.requests) == 1
    assert model.requests[0][-2].content == answer


@pytest.mark.parametrize("markers", ["NONE", "", "[source:9]", "I am not sure."])
def test_uncited_answer_without_support_is_refused(client, monkeypatch, markers):
    result, _ = ask_uncited(client, monkeypatch, "Paris is the capital of France.", markers)
    assert result["answer"] == rag_service.NO_ANSWER and result["sources"] == []


@pytest.mark.parametrize("answer", [rag_service.NO_ANSWER, rag_service.NO_ANSWER.rstrip(".")])
def test_refusal_is_not_questioned(client, monkeypatch, answer):
    result, model = ask_uncited(client, monkeypatch, answer, "[source:1]")
    assert result["answer"] == rag_service.NO_ANSWER and result["sources"] == []
    assert model.requests == []


@pytest.mark.parametrize(("answer", "text", "references"), [
    ("Mars [source:1].", "Mars.", [1]),
    ("Mars [source:1, source:2].", "Mars.", [1, 2]),
    ("Mars [source:1, 3] and Venus [Source 2].", "Mars and Venus.", [1, 3, 2]),
    ("Mars [source:2][source:1][source:2].", "Mars.", [2, 1]),
    ("Mars [Sources: 1-3].", "Mars.", [1, 2, 3]),
    ("Mars (source:2).", "Mars.", [2]),
    (r"Mars \[source:2\].", "Mars.", [2]),
    (r"\[ E = mc^2 [source:2] \]", r"\[ E = mc^2 \]", [2]),
    (r"Use \(y^{[1]} [source:3]\).", r"Use \(y^{[1]}\).", [3]),
    ("Keep `data[source:2]` [source:1].", "Keep `data[source:2]`.", [1]),
    ("Written in 2020 (source 2020 census) [source:1].", "Written in 2020 (source 2020 census).", [1]),
    ("Older style [2] still works.", "Older style still works.", [2]),
    ("No citation at all.", "No citation at all.", []),
])
def test_citation_formats(answer, text, references):
    assert rag_service.extract_references(answer) == (text, references)
