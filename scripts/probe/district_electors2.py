"""Maine and Nebraska district results, second check: status of candidate official pages (the first run got
403 from maine.gov's results index and 404 from a guessed Nebraska URL). Prints only; writes nothing."""
import html, re, sys, urllib.error, urllib.request
sys.stdout.reconfigure(line_buffering=True)
UA = {"User-Agent": "civic-atlas data check (github.com/christofogis/civic-atlas)"}
URLS = [
    "https://www.maine.gov/sos/cec/elec/results/index.html",
    "https://www.maine.gov/sos/elections-voting/election-results",
    "https://www.maine.gov/sos/cec/elec/results/results24.html",
    "https://sos.nebraska.gov/elections/election-results",
    "https://sos.nebraska.gov/elections/2024-general-election",
    "https://sos.nebraska.gov/elections/elections-results",
    "https://sos.nebraska.gov/",
    "https://electionresults.nebraska.gov/",
]
for u in URLS:
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60) as r:
            b = r.read(); print("\n==", u, r.status, r.geturl(), len(b))
            t = b.decode("utf-8", "replace")
            for href, label in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', t, re.S):
                label = " ".join(html.unescape(re.sub(r"<[^>]+>", " ", label)).split())
                if re.search(r"2024|result|canvass|official", href + label, re.I):
                    print("   ", urllib.request.urljoin(r.geturl(), href), "|", label[:100])
    except urllib.error.HTTPError as e:
        print("\n==", u, e.code, e.headers.get("Server"), e.read(300))
    except Exception as e:  # noqa: BLE001
        print("\n==", u, repr(e))
print("DONE")
