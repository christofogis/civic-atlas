"""Raw look at the fields the bill-extras work will parse (prints only, writes nothing):
Bill Status XML (CBO estimates, committee reports, related bills), House and Senate roll-call XML
for amendment votes, and the Congress.gov amendment endpoint (who the sponsor is, per chamber)."""
import json, os, re, time, urllib.request, urllib.parse

UA = {"User-Agent": "civic-atlas (github.com/christofogis/civic-atlas)"}
DB = "https://fkbzxaoeyrtzviyfzulq.supabase.co/rest/v1/"
KEY = "sb_publishable_M_uX1gyqB4R-7cqapPLdTQ_D4lbhVdT"


def get(url, headers=None):
    req = urllib.request.Request(url, headers={**UA, **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.read().decode("utf-8", "replace")
    except Exception as e:
        return f"ERROR {e}"


def db(path):
    return json.loads(get(DB + path, {"apikey": KEY, "Authorization": f"Bearer {KEY}"}))


def block(xml, tag, limit=2500):
    m = re.search(rf"<{tag}>.*?</{tag}>|<{tag}\s*/>", xml, re.S)
    return (m.group(0)[:limit] if m else f"(no <{tag}>)")


print("=== BILL STATUS ===")
for c, t, n in [(119, "hr", 1), (118, "hr", 2882), (119, "s", 1582), (118, "s", 4638), (119, "hr", 5371)]:
    u = f"https://www.govinfo.gov/bulkdata/BILLSTATUS/{c}/{t}/BILLSTATUS-{c}{t}{n}.xml"
    xml = get(u)
    print("\n#####", u, len(xml))
    if xml.startswith("ERROR"):
        print(xml); continue
    print("top-level bill children:", re.findall(r"^  <(\w+)", xml, re.M)[:60])
    for tag in ["cboCostEstimates", "committeeReports", "relatedBills"]:
        print(f"--- {tag}"); print(block(xml, tag))
    time.sleep(1)

print("\n=== HOUSE ROLL CALLS on amendments ===")
rows = db("votes?select=source_url,question,amendment_ref&chamber=eq.house&amendment_ref=not.is.null&order=voted_at.desc&limit=400")
print(len(rows), "stored house votes with amendment_ref")
seen = 0; withauthor = 0; shown = 0
for r in rows[::10][:30]:
    xml = get(r["source_url"]); time.sleep(0.4)
    meta = block(xml, "vote-metadata", 3000)
    a = re.search(r"<amendment-author>(.*?)</amendment-author>", meta, re.S)
    seen += 1; withauthor += 1 if a and a.group(1).strip() else 0
    if shown < 4:
        shown += 1; print("\n", r["source_url"], "\n", re.sub(r"<vote-totals>.*?</vote-totals>", "<vote-totals…/>", meta, flags=re.S))
print("house sampled", seen, "with non-empty amendment-author", withauthor)
# also votes with no amendment_ref whose question mentions amendment, to check author is empty there
rows2 = db("votes?select=source_url,question&chamber=eq.house&question=ilike.*amendment*&amendment_ref=is.null&limit=5")
for r in rows2[:3]:
    xml = get(r["source_url"]); time.sleep(0.4)
    print("\nNO amendment_ref:", r["source_url"], r["question"]); print(re.findall(r"<amendment-\w+>.*?</amendment-\w+>", xml, re.S))

print("\n=== SENATE ROLL CALLS on amendments ===")
rows = db("votes?select=source_url,question,amendment_ref&chamber=eq.senate&amendment_ref=not.is.null&order=voted_at.desc&limit=400")
print(len(rows), "stored senate votes with amendment_ref")
seen = 0; withp = 0; withs = 0; shown = 0
for r in rows[::10][:30]:
    xml = get(r["source_url"]); time.sleep(0.4)
    am = block(xml, "amendment", 3000)
    p = re.search(r"<amendment_purpose>(.*?)</amendment_purpose>", am, re.S)
    seen += 1; withp += 1 if p and p.group(1).strip() else 0
    if shown < 5:
        shown += 1; print("\n", r["source_url"], r["question"], "\n", am)
print("senate sampled", seen, "with non-empty amendment_purpose", withp)
# does a Senate roll XML carry any sponsor? print distinct top-level tags
xml = get(rows[0]["source_url"]); print("senate top-level tags:", sorted(set(re.findall(r"^  <(\w+)", xml, re.M))))

print("\n=== CONGRESS.GOV AMENDMENT ENDPOINT ===")
k = os.environ.get("DATA_GOV_API_KEY", "DEMO_KEY")
for path in ["amendment/119/samdt/1", "amendment/119/samdt/100", "amendment/119/hamdt/1", "amendment/119/hamdt/100", "amendment/119/hamdt/300"]:
    u = f"https://api.congress.gov/v3/{path}?format=json&api_key={k}"
    txt = get(u); time.sleep(1)
    try:
        j = json.loads(txt)["amendment"]
        print(path, "keys:", sorted(j.keys()))
        print("   sponsors:", json.dumps(j.get("sponsors")), "| purpose:", str(j.get("purpose"))[:120], "| chamber:", j.get("chamber"))
        print("   amendedBill:", json.dumps(j.get("amendedBill"))[:200])
    except Exception:
        print(path, txt[:300])
