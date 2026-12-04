"""Maine and Nebraska 2024 presidential results by congressional district, from each state's own certified
results: find the results pages and files on maine.gov and sos.nebraska.gov and print what they hold.
Prints only; writes nothing."""
import html, io, re, subprocess, sys, tempfile, traceback, urllib.request
sys.stdout.reconfigure(line_buffering=True)
sys.path.insert(0, "scripts/data")
from xlsx_rows import sheets  # noqa: E402
UA = {"User-Agent": "civic-atlas data check (github.com/christofogis/civic-atlas)"}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.geturl(), r.headers.get("Content-Type", ""), r.read()


def links(url, pat):
    final, ct, b = get(url)
    t = b.decode("utf-8", "replace")
    out = []
    for href, label in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', t, re.S):
        label = html.unescape(re.sub(r"<[^>]+>", " ", label)).strip()
        if re.search(pat, href + " " + label, re.I):
            out.append((urllib.request.urljoin(final, href), " ".join(label.split())[:120]))
    print(f"\n== {url} -> {final} ({len(b)} bytes)")
    for l in out[:60]:
        print("  ", l)
    return out


def show_file(url, pat=r"President|Trump|Harris|District|CD"):
    print(f"\n----- {url}")
    try:
        final, ct, b = get(url)
    except Exception as e:  # noqa: BLE001
        print("ERR", repr(e)); return
    print(ct, len(b))
    if url.lower().endswith(".pdf") or "pdf" in ct:
        with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
            f.write(b); f.flush()
            t = subprocess.run(["pdftotext", "-layout", f.name, "-"], capture_output=True, text=True).stdout
        for m in list(re.finditer(r"PRESIDENT", t, re.I))[:3]:
            print(t[max(0, m.start() - 300):m.start() + 2500]); print("--")
    elif url.lower().endswith((".xlsx", ".xls")) or "sheet" in ct:
        try:
            wb = sheets(io.BytesIO(b))
        except Exception as e:  # noqa: BLE001
            print("xlsx ERR", repr(e)); return
        for name, rows in wb.items():
            print("sheet", name, len(rows))
            for r in rows[:6]: print("   ", r)
            for r in rows:
                if any(isinstance(c, str) and re.search(r"total|district|CD ?\d", c, re.I) for c in r):
                    print("   *", r)
    else:
        t = html.unescape(re.sub(r"<[^>]+>", " ", b.decode("utf-8", "replace")))
        t = " ".join(t.split())
        for m in list(re.finditer(r"President", t))[:3]:
            print(t[max(0, m.start() - 200):m.start() + 1200]); print("--")


try:
    me = links("https://www.maine.gov/sos/cec/elec/results/index.html", r"2024|result")
    me2 = [u for u, l in me if re.search(r"2024", u + l) and re.search(r"general|november|results", u + l, re.I)]
    for u in me2[:4]:
        if u.endswith((".html", "/")):
            for x, l in links(u, r"president|presid|cong|\.xlsx|\.pdf")[:10]:
                if re.search(r"presid", x + l, re.I): show_file(x)
        elif re.search(r"presid", u, re.I):
            show_file(u)
except Exception:  # noqa: BLE001
    traceback.print_exc(file=sys.stdout)

try:
    ne = links("https://sos.nebraska.gov/elections/election-results", r"2024|official|result|canvass")
    for u, l in ne[:40]:
        if re.search(r"2024", u + l) and re.search(r"general", u + l, re.I):
            for x, l2 in links(u, r"official|canvass|\.pdf|\.xlsx|president")[:20]:
                if re.search(r"canvass|official|president", x + l2, re.I) and x.lower().endswith((".pdf", ".xlsx")):
                    show_file(x)
            break
except Exception:  # noqa: BLE001
    traceback.print_exc(file=sys.stdout)
print("DONE")
