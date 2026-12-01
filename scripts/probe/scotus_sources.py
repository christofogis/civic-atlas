"""Supreme Court opinions: can supremecourt.gov be read from GitHub Actions, and what do the
slip-opinion pages, opinion PDFs and docket files look like? Also checks CourtListener as a
fallback. Prints only; writes nothing."""
import json
import re
import subprocess
import tempfile
import urllib.request

UA = {"User-Agent": "civic-atlas data check (github.com/christofogis/civic-atlas)"}
BASE = "https://www.supremecourt.gov"


def get(url, limit=8000000):
    req = urllib.request.Request(url, headers=UA)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, r.headers.get("Content-Type", ""), r.read(limit)
    except urllib.error.HTTPError as e:
        return e.code, "", e.read(2000)
    except Exception as e:  # noqa: BLE001
        return None, "", str(e).encode()


def pdftext(data):
    with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
        f.write(data)
        f.flush()
        return subprocess.run(["pdftotext", "-layout", f.name, "-"], capture_output=True, text=True).stdout


print("== robots.txt")
s, ct, body = get(BASE + "/robots.txt")
print(s, body.decode("utf8", "replace")[:1500])

rows_by_term = {}
for term in ("23", "24", "25", "26"):
    url = f"{BASE}/opinions/slipopinion/{term}"
    s, ct, body = get(url)
    html = body.decode("utf8", "replace")
    print(f"\n== {url}: {s} {ct} {len(body)} bytes")
    rows = re.findall(r"<tr[^>]*>(.*?)</tr>", html, re.S)
    print("table rows:", len(rows))
    parsed = []
    for r in rows:
        cells = [re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", c)).strip() for c in re.findall(r"<td[^>]*>(.*?)</td>", r, re.S)]
        links = re.findall(r'href="([^"]+\.pdf)"', r)
        if cells:
            parsed.append((cells, links))
    rows_by_term[term] = parsed
    for cells, links in parsed[:4]:
        print("  ", cells, links)
    print("   ...", len(parsed), "data rows")
    if parsed:
        print("  raw first row html:", rows[1][:1500] if len(rows) > 1 else rows[0][:1500])
    # per curiam / other pages
for extra in ("/opinions/opinions.aspx", "/opinions/relatingtoorders/24", "/opinions/slipopinion/22"):
    s, ct, body = get(BASE + extra)
    print(f"\n== {extra}: {s} {len(body)}")

# Read three PDFs fully: first row of OT23, a known split case, a per curiam if any.
targets = []
for term in ("24", "23"):
    for cells, links in rows_by_term.get(term, [])[:2]:
        if links:
            targets.append(links[0])
for t in ("24",):
    for cells, links in rows_by_term.get(t, []):
        if any("Trump" in c for c in cells) and links:
            targets.append(links[0])
            break
for href in targets[:4]:
    url = href if href.startswith("http") else BASE + href
    s, ct, body = get(url)
    print(f"\n== PDF {url}: {s} {ct} {len(body)} bytes")
    if s != 200:
        continue
    text = pdftext(body)
    lines = text.splitlines()
    print("lines:", len(lines))
    print("\n".join(lines[:140]))
    print("   [...]")
    for i, ln in enumerate(lines):
        if re.search(r"delivered the opinion|filed a (dissenting|concurring)|took no part|PER CURIAM|join(ed)?\b.*opinion", ln):
            print(f"   L{i}: {ln.strip()}")

print("\n== docket JSON")
for d in ("23-719", "22-451", "23-939"):
    s, ct, body = get(f"{BASE}/RSS/Cases/JSON/{d}.json")
    print(d, s, ct, len(body))
    if s == 200:
        try:
            j = json.loads(body)
            print("  keys:", list(j.keys())[:30])
            print("  ", {k: j.get(k) for k in ("CaseNumber", "Captions", "LowerCourt", "DocketedDate", "QPLink", "LowerCourtCaseNumbers", "LowerCourtDecision")})
        except Exception as e:  # noqa: BLE001
            print("  not json:", e, body[:300])
    s, ct, body = get(f"{BASE}/search.aspx?filename=/docket/docketfiles/html/public/{d}.html")
    print("  html docket:", s, len(body))

print("\n== CourtListener")
for url in ("https://www.courtlistener.com/api/rest/v4/clusters/?docket__court=scotus&date_filed__gte=2024-06-01&page_size=2",
            "https://www.courtlistener.com/api/rest/v4/search/?type=o&court=scotus&filed_after=2024-06-01",
            "https://www.courtlistener.com/robots.txt"):
    s, ct, body = get(url)
    print(url, s, ct, body[:600].decode("utf8", "replace"))
