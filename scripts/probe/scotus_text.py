"""Supreme Court PDFs, third look: the PDFs the opinion lists link to are the preliminary-print
versions, and pdftotext drops their fi/fl ligatures ("fled" for "filed"). Compare text extractors
on one of them, look for the original slip-opinion PDF on the docket page, and show where each
separate opinion begins. Honors Crawl-delay: 1. Prints only; writes nothing."""
import re
import subprocess
import sys
import tempfile
import time
import urllib.request

UA = {"User-Agent": "civic-atlas data check (github.com/christofogis/civic-atlas)"}
BASE = "https://www.supremecourt.gov"
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "pdfminer.six", "pypdf"], check=False)
subprocess.run(["sudo", "apt-get", "install", "-y", "-qq", "mupdf-tools"], check=False, capture_output=True)


def get(url):
    time.sleep(1.1)
    req = urllib.request.Request(url, headers=UA)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b""


def show(name, text):
    t = re.sub(r"\s+", " ", text)
    i = t.find("delivered the opinion")
    print(f"--- {name}: {len(text)} chars")
    print("   ", t[max(0, i - 200): i + 500] if i >= 0 else t[:600])
    for w in ("filed", "fled", "official", "offcial", "first", "frst", "benefit", "beneft"):
        print(f"    {w}: {len(re.findall(r'\b' + w + r'\b', t))}", end="")
    print()


PDF = BASE + "/opinions/23pdf/603us1r59_4fci.pdf"  # Corner Post (22-1008), from the OT2023 list
s, pdf = get(PDF)
print("pdf", s, len(pdf))
with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as f:
    f.write(pdf)
    path = f.name
for name, cmd in [("pdftotext -layout", ["pdftotext", "-layout", path, "-"]),
                  ("pdftotext", ["pdftotext", path, "-"]),
                  ("pdftotext -raw", ["pdftotext", "-raw", path, "-"]),
                  ("mutool", ["mutool", "draw", "-F", "txt", path])]:
    r = subprocess.run(cmd, capture_output=True, text=True)
    show(name, r.stdout or r.stderr)
try:
    from pdfminer.high_level import extract_text
    show("pdfminer", extract_text(path))
except Exception as e:  # noqa: BLE001
    print("pdfminer failed", e)
try:
    from pypdf import PdfReader
    show("pypdf", "\n".join(p.extract_text() or "" for p in PdfReader(path).pages))
except Exception as e:  # noqa: BLE001
    print("pypdf failed", e)
r = subprocess.run(["pdffonts", path], capture_output=True, text=True)
print(r.stdout[:2500])

# The docket page: any other opinion PDFs (the original slip opinion)?
for d in ("22-1008", "22-451", "24-1287"):
    s, html = get(f"{BASE}/search.aspx?filename=/docket/docketfiles/html/public/{d}.html")
    h = html.decode("utf8", "replace")
    links = sorted(set(re.findall(r'href=["\']([^"\']*opinions[^"\']*)["\']', h, re.I)))
    print(f"\n== docket {d}: {s}; opinion links: {links[:10]}")
    print("   lower court lines:", re.findall(r"Lower Ct[^<]*<[^>]*>[^<]*", h)[:3])

# Known slip-opinion file names (pattern {docket}_{code}.pdf) linked from elsewhere on the site?
for page in ("/opinions/slipopinion/23", "/opinions/slipopinion/25", "/opinions/slipopinion/26"):
    s, html = get(BASE + page)
    h = html.decode("utf8", "replace")
    allpdf = re.findall(r'href=["\']([^"\']+\.pdf)["\']', h, re.I)
    print(f"\n== {page}: {len(allpdf)} pdf links; sample: {allpdf[:6]}")
    print("   other link kinds:", sorted(set(re.sub(r"\d+", "N", x) for x in re.findall(r'href=["\']([^"\']+)["\']', h)))[:40])

# OT2026 (current term, slip form): a full opinion's page heads, to see where opinions begin.
s, html = get(BASE + "/opinions/slipopinion/26")
first = re.findall(r'href=["\']([^"\']+\.pdf)["\']', html.decode("utf8", "replace"), re.I)
for href in first[:2]:
    s, pdf = get(BASE + href if href.startswith("/") else href)
    with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
        f.write(pdf)
        f.flush()
        text = subprocess.run(["pdftotext", "-layout", f.name, "-"], capture_output=True, text=True).stdout
    print(f"\n== {href}: {len(text)} chars")
    show("slip", text)
    for n, p in enumerate(text.split("\f")):
        print(f"--- page {n + 1}:", " / ".join(x.strip() for x in p.splitlines() if x.strip())[:400])

# A long preliminary print with several opinions: page heads (first lines of each page).
s, html = get(BASE + "/opinions/slipopinion/23")
h = html.decode("utf8", "replace")
m = re.search(r'href=["\']([^"\']+\.pdf)["\'][^>]*>\s*Loper', h)
if m:
    s, pdf = get(BASE + m.group(1))
    with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
        f.write(pdf)
        f.flush()
        text = subprocess.run(["pdftotext", "-layout", f.name, "-"], capture_output=True, text=True).stdout
    print(f"\n== Loper Bright {m.group(1)}")
    for n, p in enumerate(text.split("\f")):
        print(f"--- page {n + 1}:", " / ".join(x.strip() for x in p.splitlines() if x.strip())[:300])
