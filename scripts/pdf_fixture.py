from io import BytesIO

from pypdf import PdfWriter
from pypdf.generic import (
    DecodedStreamObject, DictionaryObject, NameObject,
)


def text_at(text, x=42, y=720, size=14, sideways=False):
    """Return PDF operators that draw one line of text."""
    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    position = f"0 1 -1 0 {x} {y} Tm" if sideways else f"{x} {y} Td"
    return f"BT /F1 {size} Tf {position} ({escaped}) Tj ET\n"


def pdf_from_content(*pages, character_map=None):
    """Build a PDF from drawing operators, optionally mapping characters to other UTF-16 text."""
    writer = PdfWriter()
    font = DictionaryObject({
        NameObject("/Type"): NameObject("/Font"),
        NameObject("/Subtype"): NameObject("/Type1"),
        NameObject("/BaseFont"): NameObject("/Helvetica"),
    })
    if character_map:
        rows = "\n".join(f"<{ord(char):02X}> <{utf16}>" for char, utf16 in character_map.items())
        unicode_map = DecodedStreamObject()
        unicode_map.set_data((
            "begincmap\n1 begincodespacerange\n<00> <FF>\nendcodespacerange\n"
            f"{len(character_map)} beginbfchar\n{rows}\nendbfchar\nendcmap"
        ).encode("ascii"))
        font[NameObject("/ToUnicode")] = unicode_map
    for content in pages:
        page = writer.add_blank_page(width=612, height=792)
        if content:
            page[NameObject("/Resources")] = DictionaryObject({
                NameObject("/Font"): DictionaryObject({NameObject("/F1"): font}),
            })
            stream = DecodedStreamObject()
            stream.set_data(content.encode("ascii"))
            page[NameObject("/Contents")] = stream
    output = BytesIO()
    writer.write(output)
    return output.getvalue()


def pdf_bytes(*texts):
    """Build a PDF with one line of text per page. Empty text leaves the page blank."""
    return pdf_from_content(*(text_at(text) if text else "" for text in texts))
