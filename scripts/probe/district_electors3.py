"""Nebraska's 2024 general election official results (Previous Election Results page): find the canvass
and print the presidential vote by congressional district. Prints only; writes nothing."""
import html, re, subprocess, sys, tempfile, urllib.error, urllib.request
sys.stdout.reconfigure(line_buffering=True)
UA = {"User-Agent": "civic-atlas data check (github.com/christofogis/civic-atlas)"}


def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120) as r:
        return r.geturl(), r.read()


def links(u, pat):
    final, b = get(u)
    t = b.decode("utf-8", "replace")
    out = []
    for href, label in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', t, re.S):
        label = " ".join(html.unescape(re.sub(r"<[^>]+>", " ", label)).split())
        if re.search(pat, href + " " + label, re.I):
            out.append((urllib.request.urljoin(final, href), label[:120]))
    print("\n==", u, len(out))
    for x in out[:50]:
        print("   ", x)
    return out


top = links("https://sos.nebraska.gov/previous-elections", r"2024")
pages = [u for u, l in top if re.search(r"general", u + l, re.I)] or [u for u, _ in top]
seen = set()
for p in pages[:3]:
    if p.lower().endswith(".pdf"):
        cands = [(p, "")]
    else:
        cands = links(p, r"official|canvass|result|\.pdf")
    for u, l in cands:
        if u in seen or not u.lower().endswith(".pdf") or not re.search(r"general|official|canvass|result", u + l, re.I):
            continue
        seen.add(u)
        try:
            _, b = get(u)
        except Exception as e:  # noqa: BLE001
            print("ERR", u, repr(e)); continue
        with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
            f.write(b); f.flush()
            t = subprocess.run(["pdftotext", "-layout", f.name, "-"], capture_output=True, text=True).stdout
        hits = list(re.finditer(r"(?i)congressional district", t))
        print("\n-----", u, len(b), "chars", len(t), "CD hits", len(hits))
        for m in list(re.finditer(r"(?i)president", t))[:4]:
            print(t[max(0, m.start() - 200):m.start() + 2200]); print("--")
        if len(seen) > 6:
            break
print("DONE")
