import logging
import re
import unicodedata

from pypdf import PdfReader

logger = logging.getLogger(__name__)

COLUMN_GAP = re.compile(r" {3,}")
SPARSE_PAGE = 200
# Ligatures such as "ﬁ" and Arabic or Hebrew presentation forms stand for ordinary letters.
PRESENTATION_FORMS = re.compile("[\ufb00-\ufdff\ufe70-\ufefc]+")
CONTROL_CHARACTERS = re.compile(r"[\x00-\x08\x0b-\x1f\x7f]")


def clean_text(text):
    """Return text that the embedding model can match and Chroma can store."""
    # Broken font maps produce lone surrogates, which cannot be encoded as UTF-8.
    text = text.encode("utf-16", "surrogatepass").decode("utf-16", "replace")
    text = PRESENTATION_FORMS.sub(lambda match: unicodedata.normalize("NFKC", match.group()), text)
    return CONTROL_CHARACTERS.sub(" ", text)


def has_text_columns(layout):
    """Detect side-by-side prose. Table rows have short cells and do not count."""
    lines = [line.strip() for line in layout.splitlines() if line.strip()]
    paired = sum(sum(len(part) >= 20 for part in COLUMN_GAP.split(line)) > 1 for line in lines)
    return paired >= 3 and paired >= 0.2 * len(lines)


def visible_length(text):
    return len("".join(text.split()))


def try_extract(page, number, mode):
    try:
        return page.extract_text(extraction_mode=mode)
    except Exception:
        # pypdf raises many error types on malformed content. Keep the pages that can be read.
        logger.warning("Could not extract page %s in %s mode", number, mode, exc_info=True)
        return ""


def page_text(page, number):
    """Keep the visual layout unless it would weave columns together or drop rotated text."""
    layout = try_extract(page, number, "layout")
    columns = has_text_columns(layout)
    if not columns and visible_length(layout) >= SPARSE_PAGE:
        return layout
    plain = try_extract(page, number, "plain")
    if columns and plain.strip():
        return plain
    return max(layout, plain, key=visible_length)


def extract_pages(pdf_path: str):
    """Extract readable text with one-based physical page numbers."""
    with open(pdf_path, "rb") as file:
        reader = PdfReader(file)
        if reader.is_encrypted and not reader.decrypt(""):
            raise ValueError("The PDF is password-protected.")
        return [
            {"page": number, "text": clean_text(page_text(page, number)) if "/Contents" in page else ""}
            for number, page in enumerate(reader.pages, start=1)
        ]
