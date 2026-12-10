"""Second look: relationship labels across many bills, committee report citation shapes, the
Congress.gov committee-report endpoint (issue date), and whether the Congress.gov report page exists.
Prints only."""
import json, os, re, time, urllib.request
from collections import Counter

UA = {"User-Agent": "civic-atlas (github.com/christofogis/civic-atlas)"}


def get(url, method="GET"):
    req = urllib.request.Request(url, headers=UA, method=method)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, ("" if method == "HEAD" else r.read().decode("utf-8", "replace"))
    except Exception as e:
        return getattr(e, "code", 0), f"ERROR {e}"


labels, idby, cites, other_report_children = Counter(), Counter(), [], Counter()
n_cbo = n_all = 0
for c in (118, 119):
    for t in ("hr", "s"):
        for n in list(range(20, 60, 3)) + [29, 5, 3935, 4366, 2670, 815]:
            st, xml = get(f"https://www.govinfo.gov/bulkdata/BILLSTATUS/{c}/{t}/BILLSTATUS-{c}{t}{n}.xml"); time.sleep(0.3)
            if st != 200: continue
            n_all += 1
            if "<cboCostEstimates>" in xml: n_cbo += 1
            for m in re.finditer(r"<relationshipDetails>(.*?)</relationshipDetails>", xml, re.S):
                for it in re.findall(r"<item>(.*?)</item>", m.group(1), re.S):
                    labels[re.search(r"<type>(.*?)</type>", it).group(1)] += 1
                    idby[re.search(r"<identifiedBy>(.*?)</identifiedBy>", it).group(1)] += 1
            for m in re.finditer(r"<committeeReport>(.*?)</committeeReport>", xml, re.S):
                cites.append(re.search(r"<citation>(.*?)</citation>", m.group(1), re.S).group(1))
                for tag in re.findall(r"<(\w+)>", m.group(1)): other_report_children[tag] += 1
print("bills read", n_all, "with CBO estimates", n_cbo)
print("relationship labels:", labels.most_common())
print("identifiedBy:", idby.most_common())
print("report children tags:", other_report_children)
print("citations:", cites[:40])

k = os.environ.get("DATA_GOV_API_KEY", "DEMO_KEY")
for path in ["committee-report/119/hrpt/106", "committee-report/118/srpt/188", "committee-report/118/hrpt/364"]:
    st, txt = get(f"https://api.congress.gov/v3/{path}?format=json&api_key={k}"); time.sleep(1)
    try:
        j = json.loads(txt)["committeeReports"]
        j = j[0] if isinstance(j, list) else j
        print(path, st, json.dumps(j)[:700])
    except Exception:
        print(path, st, txt[:300])
for u in ["https://www.congress.gov/congressional-report/119th-congress/house-report/106",
          "https://www.congress.gov/congressional-report/118th-congress/senate-report/188",
          "https://www.congress.gov/congressional-report/118th-congress/house-report/364"]:
    print(u, get(u, "HEAD")[0])
