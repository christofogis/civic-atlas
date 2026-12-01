"""Text of a Supreme Court opinion PDF, with the fi and fl ligatures read correctly.

The preliminary prints on supremecourt.gov map their fi and fl ligature glyphs to a bare "f" in
the fonts' ToUnicode tables, so every text reader prints "fled" for "filed" and "frst" for
"first". The glyphs themselves are named "fi" and "fl" in the fonts' encodings. For each font
whose encoding names those glyphs, this drops the faulty ToUnicode table, so pdftotext reads the
characters from the glyph names instead, and then folds the ligature characters to plain letters.
Nothing else in the text changes; slip opinions (which have no such fonts) pass through as is.

  python3 scripts/ingest/court_pdftext.py IN.pdf OUT.txt    (prints how many fonts it fixed)
Needs pikepdf (pip install pikepdf) and pdftotext (poppler-utils).
"""
import subprocess
import sys
import tempfile
import unicodedata

import pikepdf

LIGATURES = {"/fi", "/fl", "/ff", "/ffi", "/ffl"}
FOLD = {"ﬀ": "ff", "ﬁ": "fi", "ﬂ": "fl", "ﬃ": "ffi", "ﬄ": "ffl"}


def fix_fonts(pdf):
    fixed = 0
    seen = set()
    for page in pdf.pages:
        fonts = page.obj.get("/Resources", {}).get("/Font", {})
        for _, font in fonts.items():
            if font.objgen in seen:
                continue
            seen.add(font.objgen)
            enc = font.get("/Encoding")
            if not isinstance(enc, pikepdf.Dictionary):
                continue
            diffs = enc.get("/Differences", [])
            names = {str(x) for x in diffs if isinstance(x, pikepdf.Name)}
            if names & LIGATURES and "/ToUnicode" in font:
                del font["/ToUnicode"]
                fixed += 1
    return fixed


def text_of(path):
    with pikepdf.open(path) as pdf:
        fixed = fix_fonts(pdf)
        with tempfile.NamedTemporaryFile(suffix=".pdf") as tmp:
            pdf.save(tmp.name)
            out = subprocess.run(["pdftotext", "-enc", "UTF-8", tmp.name, "-"], capture_output=True, text=True, check=True).stdout
    for k, v in FOLD.items():
        out = out.replace(k, v)
    return unicodedata.normalize("NFC", out), fixed


if __name__ == "__main__":
    text, fixed = text_of(sys.argv[1])
    with open(sys.argv[2], "w", encoding="utf8") as f:
        f.write(text)
    print(fixed)
