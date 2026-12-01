"""Check scripts/ingest/court_pdftext.py on real opinion PDFs: compared word by word with plain
pdftotext, the only changes should be "f" -> "fi"/"fl". Prints counts and every other change.
Honors Crawl-delay: 1. Prints only; writes nothing."""
import collections
import difflib
import re
import subprocess
import sys
import time
import urllib.request

print(subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "pypdf"], capture_output=True, text=True).stderr[-800:])
sys.path.insert(0, "scripts/ingest")
from court_pdftext import text_of  # noqa: E402

UA = {"User-Agent": "civic-atlas data check (github.com/christofogis/civic-atlas)"}
BASE = "https://www.supremecourt.gov"
PDFS = ["/opinions/23pdf/603us1r59_4fci.pdf", "/opinions/23pdf/603us1r58_8mj9.pdf", "/opinions/25pdf/609us2r73_k5fm.pdf", "/opinions/26pdf/26a560_onkq.pdf"]

for href in PDFS:
    time.sleep(1.1)
    data = urllib.request.urlopen(urllib.request.Request(BASE + href, headers=UA), timeout=90).read()
    open("/tmp/x.pdf", "wb").write(data)
    plain = subprocess.run(["pdftotext", "-enc", "UTF-8", "/tmp/x.pdf", "-"], capture_output=True, text=True).stdout
    fixed_text, fixed = text_of("/tmp/x.pdf")
    a, b = plain.split(), fixed_text.split()
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    kinds = collections.Counter()
    other = []
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == "equal":
            continue
        if op == "replace" and i2 - i1 == j2 - j1 and all(re.sub("fi|fl", "f", y) == x for x, y in zip(a[i1:i2], b[j1:j2])):
            kinds["ligature"] += i2 - i1
            continue
        kinds[op] += 1
        other.append((op, " ".join(a[i1:i2])[:120], " ".join(b[j1:j2])[:120]))
    print(f"\n== {href}: fonts fixed {fixed}; words {len(a)} -> {len(b)}; {dict(kinds)}")
    for o in other[:25]:
        print("   ", o)
    for w in ("filed", "fled", "first", "frst", "official", "offcial", "influence", "infuence"):
        print(f"   {w}: {len(re.findall(r'(?<![A-Za-z])' + w + r'(?![A-Za-z])', fixed_text))}", end="")
    print()
    print("   sample:", " ".join(b[300:380]))
