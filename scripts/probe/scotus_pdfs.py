"""Supreme Court slip opinions, second look: the list pages' raw rows (to find PDF links), then
for every opinion OT2023-OT2026 the syllabus and the line naming who wrote and who joined, and for
six cases the first lines of every page (to see where each separate opinion begins). Honors the
site's Crawl-delay: 1 (robots.txt). Prints only; writes nothing."""
import re
import subprocess
import tempfile
import time
import urllib.request
from urllib.parse import urljoin

UA = {"User-Agent": "civic-atlas data check (github.com/christofogis/civic-atlas)"}
BASE = "https://www.supremecourt.gov"
SIX = {"22-451", "23-939", "22-915", "23-477", "23-411", "23-477", "24-342", "23-719"}


def get(url):
    time.sleep(1.1)
    req = urllib.request.Request(url, headers=UA)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b""
    except Exception as e:  # noqa: BLE001
        return None, str(e).encode()


def pdftext(data):
    with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
        f.write(data)
        f.flush()
        return subprocess.run(["pdftotext", "-layout", f.name, "-"], capture_output=True, text=True).stdout


for term in ("23", "24", "25", "26"):
    s, body = get(f"{BASE}/opinions/slipopinion/{term}")
    html = body.decode("utf8", "replace")
    rows = re.findall(r"<tr[^>]*>(.*?)</tr>", html, re.S)
    data = [r for r in rows if "<td" in r]
    print(f"\n######## TERM {term}: {len(data)} rows")
    print("RAW1:", re.sub(r"\s+", " ", data[1])[:2500] if len(data) > 1 else "")
    for r in data:
        cells = [re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", c)).strip() for c in re.findall(r"<td[^>]*>(.*?)</td>", r, re.S)]
        hrefs = re.findall(r'href=["\']([^"\']+)["\']', r, re.I)
        titles = re.findall(r'title=["\']([^"\']+)["\']', r, re.I)
        print("ROW", term, cells, hrefs, titles[:3])
        pdfs = [h for h in hrefs if h.lower().endswith(".pdf")]
        if not pdfs or len(cells) < 4:
            continue
        url = urljoin(f"{BASE}/opinions/slipopinion/{term}", pdfs[0])
        st, pdf = get(url)
        print(f"<<<PDF {term} {cells[2]} {url} status={st} bytes={len(pdf)}")
        if st != 200:
            continue
        text = pdftext(pdf)
        pages = text.split("\f")
        # Syllabus through the opinion line (or the first 4 pages for a per curiam without syllabus).
        stop = None
        for i, ln in enumerate(text.splitlines()):
            if re.search(r"delivered the opinion of the|PER CURIAM|per curiam opinion", ln):
                stop = i
                break
        lines = text.splitlines()
        upto = (stop + 15) if stop is not None else 160
        print("\n".join(lines[: min(upto, 700)]))
        print(f">>>END pages={len(pages)} chars={len(text)} stop={stop}")
        if cells[2] in SIX:
            print(f"<<<PAGEHEADS {cells[2]}")
            for n, p in enumerate(pages):
                pl = [x for x in p.splitlines() if x.strip()][:9]
                print(f"--- page {n + 1}")
                print("\n".join(pl))
            print(">>>PAGEHEADS")
