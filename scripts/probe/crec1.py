"""How does the Congressional Record (GovInfo CREC) describe a floor debate? For a few known
debate days, read the package MODS, list the House/Senate granules that reference a given bill,
their speaking members (bioguide IDs, party, chamber) and print the start of the granule text.
Prints only; no key needed (www.govinfo.gov content paths)."""
import re
import urllib.request
import xml.etree.ElementTree as ET

UA = {"User-Agent": "civic-atlas probe (public records research)"}
NS = {"m": "http://www.loc.gov/mods/v3"}


def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


CASES = [
    ("2025-05-22", "HR", "1"),     # One Big Beautiful Bill Act, House passage
    ("2025-01-20", "S", "5"),      # Laken Riley Act, Senate passage
]

for date, btype, num in CASES:
    pkg = f"CREC-{date}"
    try:
        raw = get(f"https://www.govinfo.gov/metadata/pkg/{pkg}/mods.xml")
    except Exception as e:
        print(pkg, "mods error", e)
        continue
    print("=" * 100)
    print(pkg, "mods bytes", len(raw))
    root = ET.fromstring(raw)
    items = root.findall("m:relatedItem", NS)
    print("relatedItems:", len(items))
    # Print the full XML of the first relatedItem that references the bill, once.
    shown = False
    hits = []
    for it in items:
        ext = it.find("m:extension", NS)
        if ext is None:
            continue
        bills = [(b.get("type"), b.get("number"), b.get("congress"), b.get("context")) for b in ext.iter("{http://www.loc.gov/mods/v3}bill")]
        if not any(t == btype and n == num for t, n, _, _ in bills):
            continue
        gid = it.get("ID")
        gclass = (ext.findtext("m:granuleClass", namespaces=NS) or "")
        title = it.findtext("m:titleInfo/m:title", namespaces=NS)
        members = []
        for cm in ext.iter("{http://www.loc.gov/mods/v3}congMember"):
            members.append((cm.get("role"), cm.get("bioGuideId"), cm.get("party"), cm.get("chamber"), cm.get("state"), cm.findtext("m:name[@type='parsed']", namespaces=NS)))
        pages = (it.find("m:part/m:extent", NS))
        hits.append(gid)
        print("-" * 80)
        print(gid, gclass, "|", title)
        print("  bills:", bills[:6], "..." if len(bills) > 6 else "")
        print("  members:", members)
        if pages is not None:
            print("  pages:", pages.findtext("m:start", namespaces=NS), pages.findtext("m:end", namespaces=NS))
        if not shown:
            print(ET.tostring(it, encoding="unicode")[:5000])
            shown = True
    print("granules referencing bill:", len(hits))
    # Granule text for the first few
    for gid in hits[:3]:
        gid_clean = gid.replace("id-", "")
        try:
            html = get(f"https://www.govinfo.gov/content/pkg/{pkg}/html/{gid_clean}.htm").decode("utf-8", "replace")
        except Exception as e:
            print(gid_clean, "html error", e)
            continue
        text = re.sub(r"<[^>]+>", "", html)
        print("#" * 30, gid_clean, len(text), "chars")
        print(text[:4000])
        # Speaker turn markers
        turns = re.findall(r"\n\s{2,}((?:Mr|Ms|Mrs|Miss)\. [A-Z][A-Za-z' -]+(?: of [A-Z][a-z]+(?: [A-Z][a-z]+)?)?|The (?:SPEAKER|PRESIDING OFFICER|ACTING PRESIDENT|CHAIR)[A-Za-z ]*)\.", text)
        print("turns:", turns[:60])
