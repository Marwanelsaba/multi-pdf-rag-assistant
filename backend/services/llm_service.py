import logging

from langchain_ollama import ChatOllama
from ollama import Client

from backend.config import OLLAMA_MODEL, OLLAMA_URL
from backend.utils.shared import shared

logger = logging.getLogger(__name__)


@shared
def get_llm():
    return ChatOllama(
        model=OLLAMA_MODEL,
        base_url=OLLAMA_URL,
        temperature=0,
        num_ctx=4096,
        num_predict=768,
        client_kwargs={"timeout": 600.0, "trust_env": False},
        validate_model_on_init=False,
    )


@shared
def get_ollama_client():
    # A short timeout keeps status checks quick when Ollama does not respond.
    return Client(host=OLLAMA_URL, timeout=3.0, trust_env=False)


def full_model_name(name):
    """Ollama treats a name without a tag as the latest version and ignores letter case."""
    name = (name or "").casefold()
    return name if ":" in name.rsplit("/", 1)[-1] else f"{name}:latest"


def get_model_state():
    """Return "ready", "missing" when the model is not installed, or "offline" without Ollama."""
    try:
        installed = get_ollama_client().list().models
    except Exception as exc:
        logger.info("Ollama did not answer the status check: %s", exc)
        return "offline"
    names = {full_model_name(item.model) for item in installed}
    return "ready" if full_model_name(OLLAMA_MODEL) in names else "missing"
