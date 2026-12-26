import re
from math import ceil

CHUNK_SIZE = 1000
CHUNK_OVERLAP = 160


def create_splitter(length_function=len):
    # This package imports PyTorch, which would delay the start of the API by many seconds.
    from langchain_text_splitters import RecursiveCharacterTextSplitter

    return RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP,
        length_function=length_function,
        separators=["\n\n", "\n", ". ", "? ", "! ", " ", ""],
        keep_separator="end",
    )


def create_chunks(pages, count_tokens=None, max_tokens=None):
    """Prefer paragraph and sentence boundaries while keeping each chunk on one page.

    Embedding models ignore text beyond their token limit. Chunks that need more tokens, such as
    equations or non-Latin scripts, are split again so that all of their text can be found.
    """
    splitter = create_splitter()
    dense_splitter = create_splitter(lambda text: ceil(count_tokens(text) * CHUNK_SIZE / max_tokens))
    chunks = []
    for page in pages:
        text = re.sub(r"[ \t]{2,}", " ", page["text"])
        for part in splitter.split_text(text):
            fits = not max_tokens or count_tokens(part) <= max_tokens
            for chunk in [part] if fits else dense_splitter.split_text(part):
                chunks.append({"page": page["page"], "text": chunk})
    return chunks
