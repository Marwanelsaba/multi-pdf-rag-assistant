from io import BytesIO

import pytest
from pypdf import PdfReader, PdfWriter

from backend.services import vectordb_service
from backend.services.chunking_service import create_chunks
from backend.services.embedding_service import get_token_limits
from backend.services.pdf_service import extract_pages
from scripts.pdf_fixture import pdf_bytes, pdf_from_content, text_at
from tests.test_workspace import document_url, session, upload


def indexed_text():
    return "\n".join(vectordb_service.get_collection().get()["documents"])


def extract(tmp_path, contents):
    path = tmp_path / "document.pdf"
    path.write_bytes(contents)
    return [page["text"] for page in extract_pages(path)]


def lines(rows, x, top=720):
    return "".join(text_at(row, x, top - 16 * index, size=11) for index, row in enumerate(rows))


def encrypted(contents, password=""):
    writer = PdfWriter(clone_from=PdfReader(BytesIO(contents)))
    writer.encrypt(user_password=password, owner_password="owner-only", algorithm="AES-256")
    output = BytesIO()
    writer.write(output)
    return output.getvalue()


def test_two_column_pages_are_read_one_column_at_a_time(tmp_path):
    left = ["Cobalt beacons were first built", "on Mars in 2031 by the survey", "team to guide supply ships."]
    right = ["Copper lamps are used on Venus", "because they tolerate the acid", "clouds better than steel does."]
    text, = extract(tmp_path, pdf_from_content(lines(left, 42) + lines(right, 330)))
    words = " ".join(text.split())
    assert " ".join(left) in words
    assert " ".join(right) in words


def test_table_rows_stay_together(tmp_path):
    names, scores = ["Model", "Baseline network", "Proposed network"], ["Accuracy", "81.4 percent", "93.2 percent"]
    # Draw one column after the other, as some PDF writers do.
    text, = extract(tmp_path, pdf_from_content(lines(names, 42) + lines(scores, 330)))
    rows = [" ".join(row.split()) for row in text.splitlines() if row.strip()]
    assert rows == ["Model Accuracy", "Baseline network 81.4 percent", "Proposed network 93.2 percent"]


def test_sideways_table_is_not_dropped(tmp_path):
    page = text_at("Page 7") + text_at("Sideways results: the cobalt beacon reached 412 lumens.", 300, 200, sideways=True)
    text, = extract(tmp_path, pdf_from_content(page))
    assert "412 lumens" in text and "Page 7" in text


def test_one_malformed_page_does_not_reject_the_document(client):
    sid = session(client)
    result = upload(client, sid, pdf_from_content(text_at("Broken.", size=0), text_at("Cobalt beacon on Mars.")))
    assert result.status_code == 200, result.text
    assert result.json()["pages"] == 2
    assert "Cobalt beacon on Mars." in indexed_text()


def test_unusual_characters_are_indexed_as_readable_text(client):
    # A lone surrogate, a null character and an "fi" ligature, as math and LaTeX fonts produce them.
    contents = pdf_from_content(
        text_at("A is a set. B is empty. A classiFcation."), character_map={"A": "D835", "B": "0000", "F": "FB01"}
    )
    result = upload(client, session(client), contents)
    assert result.status_code == 200, result.text
    text = indexed_text()
    assert "classification" in text
    assert "\x00" not in text and "\ud835" not in text


def test_encrypted_pdfs(client):
    contents = pdf_bytes("The restricted cobalt beacon is on Mars.")
    sid = session(client)
    locked = upload(client, sid, encrypted(contents, "secret"))
    assert locked.status_code == 400 and "password-protected" in locked.json()["detail"]
    assert client.get("/api/documents").json() == []
    assert upload(client, sid, encrypted(contents)).status_code == 200
    assert "cobalt beacon" in indexed_text()


@pytest.mark.parametrize("contents", [b"%PDF-1.7\nnot really a PDF", pdf_bytes("Cobalt beacon.")[:200]])
def test_damaged_pdfs_are_explained(client, contents):
    result = upload(client, session(client), contents)
    assert result.status_code == 400 and "damaged" in result.json()["detail"]


def test_chunks_fit_the_embedding_model():
    sentence = "Each word here is short and plain. "
    words = [f"w{index}" for index in range(600)]
    page = {"page": 1, "text": " ".join(words)}

    def count_tokens(text):
        return 4 * len(text.split())

    chunks = create_chunks([page], count_tokens=count_tokens, max_tokens=254)
    assert max(count_tokens(chunk["text"]) for chunk in chunks) <= 254
    assert {word for chunk in chunks for word in chunk["text"].split()} == set(words)
    # Text that already fits keeps the usual chunk size.
    plain = [{"page": 1, "text": sentence * 100}]
    assert create_chunks(plain, count_tokens=lambda text: len(text.split()), max_tokens=254) == create_chunks(plain)


def test_token_limits_come_from_the_embedding_model():
    class Tokenizer:
        def encode(self, text, **_):
            return text.split()

        def num_special_tokens_to_add(self):
            return 2

    class LocalModel:
        max_seq_length = 128
        tokenizer = Tokenizer()

    class Embeddings:
        _client = LocalModel()

    limits = get_token_limits(Embeddings())
    assert limits["max_tokens"] == 126 and limits["count_tokens"]("three short words") == 3
    assert get_token_limits(object()) == {}


def test_deleting_a_copy_keeps_the_stored_pdf_it_was_named_after(client):
    first, second = session(client), session(client)
    contents = pdf_bytes("The original file.")
    original = upload(client, first, contents).json()
    copy = upload(client, second, contents, f'{original["document_uid"]}.pdf').json()
    assert client.delete(f'/api/documents/{copy["document_id"]}').status_code == 200
    assert client.get(document_url(original, first)).content == contents


@pytest.mark.parametrize("filename", ["What is AI?.pdf", "a:b.pdf", "س" * 250 + ".pdf"])
def test_deletion_clears_the_index_for_any_filename(client, filename):
    document = upload(client, session(client), pdf_bytes("Cobalt beacon."), filename).json()
    assert client.get(document_url(document, document["session_id"])).status_code == 200
    assert client.delete(f'/api/documents/{document["document_id"]}').status_code == 200
    assert vectordb_service.get_collection().get(include=[])["ids"] == []
