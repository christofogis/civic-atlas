"""Congressional Record floor debates, second look: for known passage votes, list the chamber's
granules (on the vote day and up to 6 earlier Record days) whose MODS names the bill as HEADERLINE,
their SPEAKING members as the MODS gives them, House "each will control" sentences, and every
speaker turn in the text with its word count. Prints only; no key (www.govinfo.gov paths)."""
import datetime as dt
import re
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

UA = {"User-Agent": "civic-atlas probe (public records research)"}
M = "{http://www.loc.gov/mods/v3}"
cache = {}


def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def mods(day):
    if day not in cache:
        try:
            cache[day] = ET.fromstring(get(f"https://www.govinfo.gov/metadata/pkg/CREC-{day}/mods.xml"))
        except (urllib.error.HTTPError, ET.ParseError):
            cache[day] = None
    return cache[day]


CASES = [
    ("house", "HR", "1", "2025-05-22"),
    ("house", "HR", "22", "2025-04-10"),
    ("house", "S", "5", "2025-01-22"),
    ("house", "HJRES", "35", "2025-02-26"),
    ("house", "HR", "3633", "2025-07-17"),
    ("senate", "S", "1582", "2025-06-17"),
    ("senate", "SJRES", "13", "2025-05-07"),
    ("senate", "HR", "4", "2025-07-17"),
]
TURN = re.compile(r"^  (?:(Mr|Ms|Mrs|Miss)\. ([A-Z][A-Z'\-]+(?: [A-Z][A-Z'\-]+)*(?: of [A-Z][a-z]+(?: [A-Z][a-z]+)?)?)|(The [A-Z][A-Z ]+?(?:pro tempore)?(?: \([^)]*\))?))\. ", re.M)

for chamber, btype, num, vday in CASES:
    print("=" * 110)
    print(chamber, btype, num, "vote", vday)
    d0 = dt.date.fromisoformat(vday)
    found_days = 0
    for k in range(0, 10):
        day = (d0 - dt.timedelta(days=k)).isoformat()
        root = mods(day)
        if root is None:
            continue
        found_days += 1
        if found_days > 7:
            break
        for it in root.findall(f"{M}relatedItem"):
            ext = it.find(f"{M}extension")
            if ext is None:
                continue
            if (ext.findtext(f"{M}granuleClass") or "") != chamber.upper():
                continue
            ctx = [b.get("context") for b in ext.iter(f"{M}bill") if b.get("type") == btype and b.get("number") == num and b.get("congress") == "119"]
            if not ctx:
                continue
            gid = ext.findtext(f"{M}accessId")
            title = it.findtext(f"{M}titleInfo/{M}title")
            speakers = []
            roles = {}
            for cm in ext.iter(f"{M}congMember"):
                roles[cm.get("role")] = roles.get(cm.get("role"), 0) + 1
                if cm.get("role") == "SPEAKING":
                    names = {n.get("type"): n.text for n in cm.findall(f"{M}name")}
                    speakers.append((cm.get("bioGuideId"), cm.get("party"), cm.get("state"), names))
            print("-" * 90)
            print(day, gid, "|", title, "| contexts", sorted(set(ctx)), "| roles", roles)
            if not ({"HEADERLINE", "FIRSTPARAGRAPH", "TITLE"} & set(ctx)) or re.match(r"(REPORT ON RESOLUTION|PROVIDING FOR|REPORTS OF COMMITTEES|ADDITIONAL COSPONSORS|TEXT OF AMENDMENTS|AMENDMENTS SUBMITTED)", title or ""):
                continue
            for s in speakers[:6]:
                print("   SPK", s)
            try:
                html = get(f"https://www.govinfo.gov/content/pkg/CREC-{day}/html/{gid}.htm").decode("utf-8", "replace")
            except Exception as e:
                print("   html error", e)
                continue
            text = re.sub(r"<[^>]+>", "", html)
            text = text.replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&")
            for m in re.finditer(r"[^.]*each will control[^.]*\.", text):
                print("   CONTROL:", " ".join(m.group(0).split()))
            for m in re.finditer(r"[^.]*(?:is recognized for|will control)[^.]*\.", text):
                s = " ".join(m.group(0).split())
                if "each will control" not in s:
                    print("   RECOG:", s[:200])
            # Centered headings (lines with lots of leading space)
            heads = [" ".join(h.split()) for h in re.findall(r"^ {12,}(\S[^\n]{0,80})$", text, re.M)]
            print("   HEADINGS:", heads[:30])
            ms = list(TURN.finditer(text))
            for i, m in enumerate(ms[:45]):
                end = ms[i + 1].start() if i + 1 < len(ms) else len(text)
                body = text[m.end():end]
                w = len(body.split())
                who = (m.group(1) + ". " + m.group(2)) if m.group(2) else m.group(3)
                print(f"   TURN {who!r:40} {w:6} words | {' '.join(body.split())[:140]}")
            print("   turns total:", len(ms))
