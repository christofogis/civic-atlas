"""Text of a Supreme Court opinion PDF, with the fi and fl ligatures read correctly.

The preliminary prints on supremecourt.gov map their fi and fl ligature glyphs to a bare "f" in
the fonts' ToUnicode tables, so every text reader prints "fled" for "filed" and "frst" for
"first". The glyphs themselves are named "fi" and "fl" in the fonts' encodings. For each font
whose encoding names those glyphs, this drops the faulty ToUnicode table, so pdftotext reads the
characters from the glyph names instead, and then folds the ligature characters to plain letters.
Nothing else in the text changes; slip opinions (which have no such fonts) pass through as is.
Text comes in the order the PDF draws it (-raw), which keeps the page-proof watermark ("Page Proof
Pending Publication") in one piece instead of interleaved with the lines it overlaps.

  python3 scripts/ingest/court_pdftext.py IN.pdf OUT.txt    (prints how many fonts it fixed)
Needs pypdf (pip install pypdf; pure Python) and pdftotext (poppler-utils).
"""
import subprocess
import sys
import tempfile
import unicodedata

from pypdf import PdfReader, PdfWriter
from pypdf.generic import ArrayObject, DictionaryObject, NameObject

LIGATURES = {"/fi", "/fl", "/ff", "/ffi", "/ffl"}
FOLD = {"ﬀ": "ff", "ﬁ": "fi", "ﬂ": "fl", "ﬃ": "ffi", "ﬄ": "ffl"}


def fix_fonts(writer):
    fixed = 0
    seen = set()
    for page in writer.pages:
        res = page.get("/Resources")
        res = res.get_object() if res is not None else {}
        fonts = res.get("/Font")
        fonts = fonts.get_object() if fonts is not None else {}
        for _, ref in fonts.items():
            font = ref.get_object()
            key = id(font)
            if key in seen:
                continue
            seen.add(key)
            enc = font.get("/Encoding")
            enc = enc.get_object() if enc is not None else None
            if not isinstance(enc, DictionaryObject):
                continue
            diffs = enc.get("/Differences")
            diffs = diffs.get_object() if diffs is not None else ArrayObject()
            names = {str(x) for x in diffs if isinstance(x, NameObject)}
            if names & LIGATURES and "/ToUnicode" in font:
                del font[NameObject("/ToUnicode")]
                fixed += 1
    return fixed


def text_of(path):
    writer = PdfWriter(clone_from=PdfReader(path))
    fixed = fix_fonts(writer)
    with tempfile.NamedTemporaryFile(suffix=".pdf") as tmp:
        writer.write(tmp.name)
        out = subprocess.run(["pdftotext", "-raw", "-enc", "UTF-8", tmp.name, "-"], capture_output=True, text=True, check=True).stdout
    for k, v in FOLD.items():
        out = out.replace(k, v)
    return unicodedata.normalize("NFC", out), fixed


if __name__ == "__main__":
    text, fixed = text_of(sys.argv[1])
    with open(sys.argv[2], "w", encoding="utf8") as f:
        f.write(text)
    print(fixed)
