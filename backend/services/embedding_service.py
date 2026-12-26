from contextlib import suppress
from importlib import import_module
from threading import Thread

from langchain_huggingface import HuggingFaceEmbeddings

from backend.config import EMBEDDING_MODEL
from backend.utils.shared import shared


def preload_libraries():
    """Import PyTorch in the background, so that the API starts at once and the first upload is quick."""
    def load():
        with suppress(ImportError):
            import_module("sentence_transformers")

    Thread(target=load, name="preload-libraries", daemon=True).start()


@shared
def get_embedding_model():
    return HuggingFaceEmbeddings(model_name=EMBEDDING_MODEL, model_kwargs={"device": "cpu"})


def get_token_limits(embeddings):
    """Return the token counter and token limit of a local model as chunking arguments."""
    # LangChain exposes the SentenceTransformer instance only through this attribute.
    model = getattr(embeddings, "_client", None)
    limit = getattr(model, "max_seq_length", None)
    if not limit:
        return {}
    tokenizer = model.tokenizer
    return {
        "count_tokens": lambda text: len(tokenizer.encode(text, add_special_tokens=False, verbose=False)),
        "max_tokens": limit - tokenizer.num_special_tokens_to_add(),
    }
