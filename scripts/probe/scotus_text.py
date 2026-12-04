"""Supreme Court PDFs, third look: the PDFs the opinion lists link to are the preliminary-print
versions, and pdftotext and mutool turn their fi/fl ligatures into a bare "f" ("fled" for
"filed"). See whether the ligature glyphs carry names a reader can map exactly (mutool trace,
pdfminer, pypdf), and show where each separate opinion begins in a preliminary print and in a
current-term slip opinion. Honors Crawl-delay: 1. Prints only; writes nothing."""
import re
import subprocess
import sys
import tempfile
import time
import urllib.request
from urllib.parse import urljoin

UA = {"User-Agent": "civic-atlas data check (github.com/christofogis/civic-atlas)"}
BASE = "https://www.supremecourt.gov"
subprocess.run([sys.executable, "-m", "venv", "/tmp/venv"], check=False)
subprocess.run(["/tmp/venv/bin/pip", "install", "-q", "pdfminer.six", "pypdf"], check=False)
subprocess.run(["sudo", "apt-get", "install", "-y", "-qq", "mupdf-tools"], check=False, capture_output=True)


def get(url):
    time.sleep(1.1)
    req = urllib.request.Request(url, headers=UA)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b""


def counts(t):
    return " ".join(f"{w}:{len(re.findall(r'(?<![A-Za-z])' + w + r'(?![A-Za-z])', t))}" for w in ("filed", "fled", "first", "frst", "official", "offcial", "influence", "infuence"))


s, pdf = get(BASE + "/opinions/23pdf/603us1r59_4fci.pdf")  # Corner Post (22-1008)
path = "/tmp/cp.pdf"
open(path, "wb").write(pdf)
r = subprocess.run(["mutool", "trace", path, "4"], capture_output=True, text=True)
tr = r.stdout
print("mutool trace page 4:", len(tr), "chars")
gl = re.findall(r'<g unicode="([^"]*)" glyph="([^"]*)"', tr)
odd = sorted({(u, g) for u, g in gl if len(g) > 1 and g not in ("space",) and not re.fullmatch(r"[A-Za-z]", g)})
print("multi-letter glyph names (unicode, glyph):", odd[:60])
code = r"""
import sys, re
from pdfminer.high_level import extract_text
t = extract_text(sys.argv[1], maxpages=12)
print('pdfminer', len(t))
print(' '.join(t.split())[:300])
import unicodedata
t2 = unicodedata.normalize('NFKC', t)
for w in ('filed','fled','first','frst','official','offcial','influence','infuence'):
    print(w, len(re.findall(r'(?<![A-Za-z])'+w+r'(?![A-Za-z])', t2)), end='  ')
print()
from pypdf import PdfReader
t = '\n'.join((p.extract_text() or '') for p in PdfReader(sys.argv[1]).pages[:12])
t2 = unicodedata.normalize('NFKC', t)
print('pypdf', len(t))
for w in ('filed','fled','first','frst','official','offcial','influence','infuence'):
    print(w, len(re.findall(r'(?<![A-Za-z])'+w+r'(?![A-Za-z])', t2)), end='  ')
print()
"""
open("/tmp/x.py", "w").write(code)
r = subprocess.run(["/tmp/venv/bin/python", "/tmp/x.py", path], capture_output=True, text=True)
print(r.stdout[-3000:], r.stderr[-1500:])
t = subprocess.run(["pdftotext", "-layout", "-l", "12", path, "-"], capture_output=True, text=True).stdout
print("pdftotext first 12 pages:", counts(t))

# Pages heads of a preliminary print with several opinions (Corner Post): where does each begin?
t = subprocess.run(["pdftotext", "-layout", path, "-"], capture_output=True, text=True).stdout
for n, p in enumerate(t.split("\f")):
    ls = [x.strip() for x in p.splitlines() if x.strip()]
    heads = " / ".join(ls[:4])
    starts = [x for x in ls if re.match(r"(?:Chief )?Justice [A-Z][a-z]+.*(?:concurring|dissenting|delivered|announced)", x) or re.match(r"(?:CHIEF )?JUSTICE [A-Z]+", x)]
    print(f"--- p{n + 1}: {heads[:220]} || starts: {starts[:3]}")

# A current-term slip opinion (OT2026): page heads and opinion starts.
s, html = get(BASE + "/opinions/slipopinion/26")
hrefs = [h for h in re.findall(r'href=["\']([^"\']+\.pdf)["\']', html.decode("utf8", "replace"), re.I) if "/opinions/26pdf/" in h]
for href in hrefs[:2]:
    s, pdf = get(urljoin(BASE + "/opinions/slipopinion/26", href))
    open("/tmp/slip.pdf", "wb").write(pdf)
    t = subprocess.run(["pdftotext", "-layout", "/tmp/slip.pdf", "-"], capture_output=True, text=True).stdout
    print(f"\n== {href}: {len(t)} chars; {counts(t)}")
    for n, p in enumerate(t.split("\f")):
        ls = [x.strip() for x in p.splitlines() if x.strip()]
        print(f"--- p{n + 1}: {' / '.join(ls[:12])[:600]}")
