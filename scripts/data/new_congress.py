"""Who is in the next Congress, seat by seat, from official sources only. For /new-congress.

    python3 scripts/data/new_congress.py      # writes public/data/new-congress-120.json

House (435 seats, plus the 6 delegates and resident commissioner, who can't vote on final passage):
  the House Clerk's "Unofficial List of Members" for the 120th Congress (XML). The party totals the
  Clerk prints on the PDF of the same list must equal ours, or nothing is written.
Senate (100 seats). No single official list names all 100, so each seat says where its name comes from:
  1. Seats not on the 2026 ballot: the senator now serving (senate.gov's contact list, class I and III).
  2. New senators: the Senate Daily Press Gallery's "2027 Senators Elect" page (names and states only).
     Party comes from the House Clerk's list of 2026 nominees, matched on state and last name.
  3. The other class II seats, and Florida's special election: that state's own published results. The
     name with the most votes must be the senator now serving, or the script stops.
  A seat none of these covers stays null ("not confirmed") with a link to where the result is posted.
  West Virginia is one: its results site (results.enr.clarityelections.com) refused our request on
  Dec 31, 2026, so we don't read it.
Who serves now (to work out who arrives and leaves) is the Clerk's member list and senate.gov's, saved
in the file as `previous`. Once either source switches to the new Congress, the saved copy is kept.
Nothing here is filled in by hand or from news reports. Safe to re-run.
"""
import csv, html, io, json, os, re, subprocess, sys, tempfile, unicodedata, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from collections import Counter
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from xlsx_rows import sheets  # noqa: E402

CONGRESS = 120
OUT = "public/data/new-congress-120.json"
UA = {"User-Agent": "Mozilla/5.0 (compatible; civic-atlas data build)"}
CLERK_XML = "https://clerk.house.gov/xml/lists/unofficial-120-member-elect-data.xml"
CLERK_PDF = "https://clerk.house.gov/member_info/UOLM-120.pdf"
CLERK_NOW = "https://clerk.house.gov/xml/lists/MemberData.xml"
NOMINEES = "https://clerk.house.gov/member_info/electionInfo/2026/120-nominations.pdf"
SENATE_NOW = "https://www.senate.gov/general/contact_information/senators_cfm.xml"
SENATORS_ELECT = "https://www.dailypress.senate.gov/2027-senators-elect/"
PARTY = {"D": "Democrat", "R": "Republican", "I": "Independent"}
TERRITORIES = {"AS", "DC", "GU", "MP", "PR", "VI"}
STATES = {"Alabama": "AL", "Alaska": "AK", "Arizona": "AZ", "Arkansas": "AR", "California": "CA", "Colorado": "CO",
          "Connecticut": "CT", "Delaware": "DE", "Florida": "FL", "Georgia": "GA", "Hawaii": "HI", "Idaho": "ID",
          "Illinois": "IL", "Indiana": "IN", "Iowa": "IA", "Kansas": "KS", "Kentucky": "KY", "Louisiana": "LA",
          "Maine": "ME", "Maryland": "MD", "Massachusetts": "MA", "Michigan": "MI", "Minnesota": "MN",
          "Mississippi": "MS", "Missouri": "MO", "Montana": "MT", "Nebraska": "NE", "Nevada": "NV",
          "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY", "North Carolina": "NC",
          "North Dakota": "ND", "Ohio": "OH", "Oklahoma": "OK", "Oregon": "OR", "Pennsylvania": "PA",
          "Rhode Island": "RI", "South Carolina": "SC", "South Dakota": "SD", "Tennessee": "TN", "Texas": "TX",
          "Utah": "UT", "Vermont": "VT", "Virginia": "VA", "Washington": "WA", "West Virginia": "WV",
          "Wisconsin": "WI", "Wyoming": "WY"}
# Special elections on Nov 3, 2026 for a seat outside class II whose holder is still being decided here.
# (Ohio's was also held then; that senator was sworn in on Dec 15, 2026, so senate.gov already lists him.)
SPECIAL = {("FL", 3)}
UNREAD = {"WV": "https://results.enr.clarityelections.com/WV/127496/web.345435/#/summary"}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
        return r.read()


def pdf_text(data):
    with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
        f.write(data)
        f.flush()
        return subprocess.run(["pdftotext", "-layout", f.name, "-"], capture_output=True, text=True, check=True).stdout


def page_text(data):
    t = re.sub(r"<(script|style).*?</\1>", "", data.decode("utf-8", "replace"), flags=re.S)
    return re.sub(r"\s+", " ", html.unescape(re.sub("<[^>]+>", " ", t)))


def fold(s):
    return unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()


def num(s):
    return int(str(s).replace(",", ""))


# ---------- House ----------
def house_members(xml):
    """(title info, [{state, district, name, party, id}]) from a Clerk member list (current or -elect).
    A vacant seat is kept with a null name."""
    root = ET.fromstring(xml)
    out = []
    for m in root.iter("member"):
        sd = m.findtext("statedistrict")
        st = {"AQ": "AS"}.get(sd[:2], sd[:2])
        name, party = m.findtext(".//official-name") or "", m.findtext(".//party") or ""
        out.append({"state": st, "district": int(sd[2:]) if sd[2:].isdigit() else 0, "name": name.strip() or None,
                    "party": PARTY.get(party, party) or None, "id": (m.findtext(".//bioguideID") or "").strip() or None})
    info = root.find("title-info")
    return {"congress": int(info.findtext("congress-num")), "published": root.get("publish-date")}, out


def printed_totals(text):
    """The Clerk's own totals line: 'Democrats in roman (260); Republicans in italic (175); vacancies (0); total 435.'"""
    n = {w: int(m.group(1)) for w in ("Democrats", "Republicans", "vacancies") if (m := re.search(w + r"[^;(]*\((\d+)\)", text))}
    n["total"] = int(re.search(r"total (\d+)", text).group(1))
    return n


# ---------- Senate ----------
def senators_now(xml):
    """[{state, class, name, party, id}] from senate.gov's contact list, or None if it isn't 100 names."""
    rows = [{"state": m.findtext("state"), "class": {"Class I": 1, "Class II": 2, "Class III": 3}[m.findtext("class")],
             "name": f"{m.findtext('first_name').strip()} {m.findtext('last_name').strip()}",
             "last": m.findtext("last_name").strip(), "party": PARTY[m.findtext("party")], "id": m.findtext("bioguide_id")}
            for m in ET.fromstring(xml).iter("member")]
    return rows


def senators_elect(text):
    """[(name, state code)] and [(state code, note)] for seats the Press Gallery names without a person."""
    body = text[text.rindex("2027 Senators Elect*"):text.index("U.S. Senate Press Gallery")]
    names, notes = [], []
    state = "|".join(sorted(STATES, key=len, reverse=True))
    for m in re.finditer(r"([^()]+?) \((" + state + r")\)", body.replace("2027 Senators Elect*", "")):
        names.append((m.group(1).strip(" »"), STATES[m.group(2)]))
    for m in re.finditer(r"(" + state + r") seat \(([^)]*)\)", body):
        notes.append((STATES[m.group(1)], m.group(2)))
    return names, notes


def senate_nominees(text):
    """{state code: [(name, party)]} from the Clerk's list of nominees (pdftotext -layout)."""
    out, st, on = {}, None, False
    for line in text.splitlines():
        head = re.sub(r"—Continued$", "", line.strip())
        if head.title() in STATES and head.isupper():
            st, on = STATES[head.title()], False
        elif head.startswith("FOR UNITED STATES"):
            on = "SENATOR" in head
        elif on and st and (m := re.match(r"\s*(.+?),[*†‡]? ([^.,]+?) ?\.{3,}", line)):
            out.setdefault(st, []).append((m.group(1).strip(), m.group(2).strip()))
    return out


def nominee_party(nominees, st, name):
    hits = {p for n, p in nominees.get(st, []) if fold(n).split()[-1] == fold(name).split()[-1]}
    if len(hits) != 1:
        raise SystemExit(f"{st}: can't match senator-elect {name} to one nominee: {hits}")
    p = hits.pop()
    return "Democrat" if p.startswith("Democrat") else "Republican" if p.startswith("Republican") else p


# Results pages of the states whose senator was re-elected: how to read [(name, votes)] from each, and
# whether the state's own page or file calls them official. `url` is what the page links to.
def soe(base, juris, election):
    def read():
        d = json.loads(get(f"{base}/results/public/api/elections/{juris}/{election}/data"))
        info = json.loads(get(f"{base}/results/public/api/elections/{juris}/{election}"))
        for b in d["ballotItems"]:
            name = b["name"][0]["text"]
            if re.search(r"senat", name, re.I) and re.search(r"\bU\.?S\.?\b|united states|congress", name, re.I):
                return [(o["name"][0]["text"], o["voteCount"]) for o in b["summaryResults"]["ballotOptions"]], bool(info["isOfficialResults"])
        raise SystemExit(f"{juris}: no U.S. Senate race")
    return read


def arkansas():
    api, eid = "https://enr-results-api.totalresults.com/Contest", "11b07106-031e-4d7c-911a-d01fb473d6dd"
    lst = json.loads(get(f"{api}/GetContestSearchList?cid=arkansas&electionID={eid}"))
    res = json.loads(get(f"{api}/GetContestResults?cId=arkansas&electionID={eid}&contestType=Federal"))
    c = next(c for c in lst["response"]["contests"].values() if c["contestName"] == "U.S. Senate")
    votes = {x["choiceID"]: x["totalVotes"] for x in res["response"]["contests"][c["contestId"]]["choices"]}
    return [(x["name"], votes[k]) for k, x in c["choices"].items()], bool(res["isOfficial"])


def colorado():
    rows = next(iter(sheets(io.BytesIO(get(RESULTS["CO"][0]))).values()))
    n = Counter()
    for r in rows:
        if len(r) > 4 and r[0] == "United States Senator" and "total" not in f"{r[1]} {r[3]}".lower():  # counties, not the total row
            n[r[1]] += num(r[4] or 0)
    return list(n.items()), None


def delaware():
    rows = csv.DictReader(io.StringIO(get("https://data.delaware.gov/resource/4hbv-7brf.csv?electiondate=2026-11-03T00:00:00.000").decode()))
    return [(r["candidatename"], num(r["totalvotessum"])) for r in rows if r["office"] == "U.S. Senator"], None


def virginia():
    q = urllib.parse.quote(json.dumps({"global": {"years": {"from": 2026, "to": 2026}}, "contests": {"candidates": [], "offices": [], "divisions": []},
                                       "voterStats": False, "stages": [], "specialElectionsOnly": False}, separators=(",", ":")))
    rows = csv.DictReader(io.StringIO(get(f"https://va2.elstats.civera.com/api/download_search.csv?search={q}&division_type=grand_total").decode()))
    return [(r["candidate_name"], num(r["votes"])) for r in rows if r["office_name"] == "U.S. Senate" and r["election_type"] == "General"
            and r["candidate_name"] != "Total Votes Cast"], None


def text_page(url, start, row, official=None):
    """A web page: the race's text from `start` to its total, `row` finds (name, votes)."""
    def read():
        t = page_text(get(url))
        i = re.search(start, t).start()
        body = t[i:i + 1500]
        body = re.split(r"total votes|Total Votes|Total \d", body)[0]
        return [(m.group(1).strip(), num(m.group(2))) for m in re.finditer(row, body)], bool(re.search(official, t)) if official else None
    return read


TALLY = r"([A-Z][\w.,'’ -]+?) (?:Republican|Democrat|Independent|By Petition|Legal Marijuana Now|Nebraska Working People|America First) ([\d,]{4,})"


def tennessee():
    t = pdf_text(get(RESULTS["TN"][0]))
    body = t[t.index("United States Senate"):]
    return [(m.group(1), num(m.group(2))) for m in re.finditer(r"\d+ (.+?) - \w+ +([\d,]+)\n", body[:body.index("Total Votes")])], None


def oregon():
    t = pdf_text(get(RESULTS["OR"][0]))
    page = t[t.index("US Senator"):].split("\f")[0]
    # The abstract marks the person elected with ** (its key says "** Elected"), over that column.
    if not re.search(r"\*\*Jeff\s+", page) or "** Elected" not in page:
        raise SystemExit("OR: elected mark not found where expected")
    cols = [num(x) for x in re.search(r"TOTALS +(.+)", page).group(1).split()]
    return [("David Brock Smith", cols[0]), ("Jeff Merkley", cols[1])], True


def new_jersey():
    t = pdf_text(get(RESULTS["NJ"][0]))
    names = [re.split(r" \(w\)| {2,}", m.group(0).strip())[0] for m in re.finditer(r"(?m)^[A-Z][A-Z ]+(?:\(w\) \*)? {3,}\d+ .*$", t)]
    totals = [num(x) for x in re.findall(r"(?m)^ {30,}Total +([\d,]+)", t)]
    if len(names) != len(totals) or "CORY BOOKER (w)" not in t:
        raise SystemExit(f"NJ: names and totals don't line up: {names} {totals}")
    return list(zip(names, totals)), "Official List" in t


RESULTS = {
    "AR": ("https://arkansas.tally-enr.com/#election=11b07106-031e-4d7c-911a-d01fb473d6dd", arkansas),
    "CO": ("https://www.coloradosos.gov/pubs/elections/Results/2026/2026GeneralCandidateResults.xlsx", colorado),
    "DE": ("https://elections.delaware.gov/results/enr/GE2026.html", delaware),
    "FL": ("https://floridaelectionwatch.gov/FederalOffices/USSenator", text_page("https://floridaelectionwatch.gov/FederalOffices/USSenator",
           r"Candidate Party Votes Received", r"([A-Z][\w. ]+?) (?:REP|DEM|NPA) ([\d,]+)", r"Official Election Results")),
    "GA": ("https://results.sos.ga.gov/results/public/Georgia/elections/11032026GeneralAndSpecialElection",
           soe("https://results.sos.ga.gov", "Georgia", "11032026GeneralAndSpecialElection")),
    "ID": ("https://results.voteidaho.gov/results/public/id/elections/nov2026", soe("https://results.voteidaho.gov", "id", "nov2026")),
    "MA": ("https://electionstats.state.ma.us/elections/search/year_from:2026/year_to:2026",
           text_page("https://electionstats.state.ma.us/elections/search/year_from:2026/year_to:2026", r"2026 U\.S\. Senate Statewide General Election",
                     r"([A-Z][\w. ]+?) (?:Democratic|Republican|Independent|Socialism and Liberation) ([\d,]+) [\d.]+%")),
    "NE": ("https://electionresults.nebraska.gov/resultsSW.aspx?type=SW&map=CTY",
           text_page("https://electionresults.nebraska.gov/resultsSW.aspx?type=SW&map=CTY", r"For United States Senator", TALLY, r"State Official Results")),
    "NJ": ("https://www.nj.gov/state/elections/assets/pdf/election-results/2026/2026-official-general-results-us-senate.pdf", new_jersey),
    "NM": ("https://electionresults.sos.nm.gov/resultsSW.aspx?type=FED&map=CTY",
           text_page("https://electionresults.sos.nm.gov/resultsSW.aspx?type=FED&map=CTY", r"United States Senator", TALLY, r"State Official Results")),
    "OR": ("https://sos.oregon.gov/elections/Documents/statistics/2026-November-General-Election-Official-Results.pdf", oregon),
    "RI": ("https://electionresults.ri.gov/results/public/rhodeisland/elections/2026StatewideGeneralElection",
           soe("https://electionresults.ri.gov", "rhodeisland", "2026StatewideGeneralElection")),
    "SD": ("https://electionresults.sd.gov/resultsSW.aspx?type=SWR&map=CTY",
           text_page("https://electionresults.sd.gov/resultsSW.aspx?type=SWR&map=CTY", r"United States Senator", TALLY, r"State Official Results")),
    "TN": ("https://sos-prod.tnsosgovfiles.com/s3fs-public/document/20261103ResultsbyOffice.pdf", tennessee),
    "VA": ("https://historical.elections.virginia.gov/search?df=2026&dt=2026&bq=false", virginia),
}


# South Dakota's results site still says "Unofficial", but the state posts its signed canvass as a scan. Read by
# eye on Dec 31, 2026: Mike Rounds 184,590, Brian L Bengs 120,513. Linked only while the site shows the same count.
CERTIFIED = {"SD": (184590, "https://sdsos.gov/elections-voting/upcoming-elections/general-information/2026%20Election%20Assets/General/2026GeneralElectionStateCanvassandCertificate.pdf")}


def leader(st, rows, holder):
    """Votes for the candidate with the most, who must be the senator now serving."""
    rows = sorted(rows, key=lambda r: -r[1])
    if len(rows) < 2 or rows[0][1] <= rows[1][1]:
        raise SystemExit(f"{st}: unclear result {rows}")
    if fold(holder["last"]).split()[-1] not in fold(rows[0][0]):
        raise SystemExit(f"{st}: {rows[0][0]} leads, not the sitting senator {holder['name']}")
    return rows[0][1]


def senate_seats(now, elect, notes, nominees, results):
    """100 seats. `results` maps a state to (rows, official) from its results page."""
    elect_by = {st: name for name, st in elect}
    note_by = dict(notes)
    out = []
    for s in now:
        st, cls = s["state"], s["class"]
        seat = {"state": st, "class": cls, "name": s["name"], "party": s["party"], "id": s["id"]}
        if cls != 2 and (st, cls) not in SPECIAL:
            seat["how"] = "continuing"
            if st in note_by:
                seat["note"] = note_by[st]
        elif st in elect_by:
            new = elect_by[st]
            same = fold(new).split()[-1] == fold(s["last"]).split()[-1]
            seat.update(name=new, party=nominee_party(nominees, st, new), id=s["id"] if same else None, how="elected", source="gallery")
        elif st in results:
            rows, official = results[st]
            votes, url = leader(st, rows, s), RESULTS[st][0]
            if st in CERTIFIED and CERTIFIED[st][0] == votes:
                official, url = True, CERTIFIED[st][1]
            seat.update(how="elected", source="state", url=url, votes=votes, official=official)
        elif st in UNREAD:
            seat.update(name=None, party=None, id=None, how="unconfirmed", url=UNREAD[st])
        else:
            raise SystemExit(f"{st} class {cls}: no source for this seat")
        out.append(seat)
    used = {s["state"] for s in out if s["how"] == "elected" and s.get("source") == "gallery"} | {"OH"}
    if set(elect_by) - used:
        raise SystemExit(f"senators-elect not placed: {set(elect_by) - used}")
    return sorted(out, key=lambda s: (s["state"], s["class"]))


def add_house_ids(seats, house_now):
    """A senator-elect now in the House keeps their Bioguide ID (same state and last name, one match)."""
    for s in seats:
        if s["name"] and not s["id"]:
            hits = [h for h in house_now if h["state"] == s["state"] and h["name"] and fold(s["name"]).split()[-1] in fold(h["name"]).split()
                    and fold(s["name"]).split()[0][:3] == fold(h["name"]).split()[0][:3]]
            if len(hits) == 1:
                s["id"] = hits[0]["id"]


def tally(seats):
    return dict(sorted(Counter(s["party"] or "none" for s in seats).items()))


def check(doc):
    states = [s for s in doc["house"]["seats"] if s["state"] not in TERRITORIES]
    assert len(states) == 435, f"House seats: {len(states)}"
    assert len(doc["house"]["seats"]) == 441 and len({(s["state"], s["district"]) for s in doc["house"]["seats"]}) == 441
    p, t = doc["house"]["printed"], tally(states)
    assert (t.get("Democrat", 0), t.get("Republican", 0), t.get("none", 0), 435) == (p["Democrats"], p["Republicans"], p["vacancies"], p["total"]), f"{t} vs the Clerk's {p}"
    sen = doc["senate"]["seats"]
    assert len(sen) == 100 and len({(s["state"], s["class"]) for s in sen}) == 100
    assert set(Counter(s["state"] for s in sen).values()) == {2}
    assert Counter(s["class"] for s in sen) == {1: 33, 2: 33, 3: 34}


def main():
    old = json.load(open(OUT)) if os.path.exists(OUT) else {}
    info, house = house_members(get(CLERK_XML))
    if info["congress"] != CONGRESS:
        raise SystemExit(f"the Clerk's file is for Congress {info['congress']}")
    now_info, house_now = house_members(get(CLERK_NOW))
    sen_now = senators_now(get(SENATE_NOW))
    if now_info["congress"] == CONGRESS - 1 and date.today().isoformat() < "2027-01-03":
        previous = {"retrieved": date.today().isoformat(), "house_published": now_info["published"], "house": house_now, "senate": sen_now}
    elif old.get("previous"):
        previous = old["previous"]
    else:
        raise SystemExit("the current lists have switched to the new Congress and no earlier copy is saved")
    elect, notes = senators_elect(page_text(get(SENATORS_ELECT)))
    results = {st: read() for st, (_, read) in RESULTS.items()}
    seats = senate_seats(previous["senate"], elect, notes, senate_nominees(pdf_text(get(NOMINEES))), results)
    add_house_ids(seats, previous["house"])
    doc = {
        "congress": CONGRESS, "convenes": "2027-01-03", "retrieved": date.today().isoformat(),
        "house": {"published": info["published"], "url": CLERK_PDF, "data_url": CLERK_XML, "printed": printed_totals(pdf_text(get(CLERK_PDF))),
                  "seats": sorted(house, key=lambda s: (s["state"], s["district"]))},
        "senate": {"now_url": SENATE_NOW, "elect_url": SENATORS_ELECT, "nominees_url": NOMINEES, "seats": seats},
        "previous": previous,
    }
    check(doc)
    if {k: v for k, v in old.items() if k != "retrieved"} == {k: v for k, v in doc.items() if k != "retrieved"}:
        print("no change")
    with open(OUT, "w") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print("House", tally([s for s in house if s["state"] not in TERRITORIES]), "| delegates", tally([s for s in house if s["state"] in TERRITORIES]))
    print("Senate", tally(seats), "|", dict(Counter((s["how"], s.get("source")) for s in seats)))
    for s in seats:
        if s.get("source") == "state":
            print(f"  {s['state']} {s['name']}: {s['votes']:,} votes; official={s['official']}")
    print("House now", tally([s for s in previous["house"] if s["state"] not in TERRITORIES]), "| Senate now", tally(previous["senate"]))


if __name__ == "__main__":
    main()
