"""Every California statute of a year, with when it takes effect (#24).

Sources, both official:
- California Secretary of State, Index to Chapters (admin.cdn.sos.ca.gov/bill-chapters/<year>/Chapter-Number.pdf):
  chapter number, bill, date chaptered, and the action code (A appropriation, E election, I immediate, T tax
  levy, U urgency) that marks laws that usually take effect immediately.
- Legislative Counsel's bulk export (pubinfo_<session>.zip at downloads.leginfo.legislature.ca.gov, read
  table by table with HTTP range requests): the chaptered version's subject line, vote required, and lead
  authors, and party from the session's legislator table.

The effective-date rule is the one the Secretary of State prints with the list (Gov. Code 9600): a regular-
session statute takes effect January 1 of the next year unless the statute sets a later date; coded laws
usually take effect when signed. Every chapter is listed, none picked. Writes
public/data/state/ca-new-laws-<year>.json.

Run: python3 scripts/data/ca_new_laws.py 2026   (needs pdftotext and: pip install remotezip)
"""
import json, re, subprocess, sys, urllib.request
from datetime import date
from remotezip import RemoteZip

YEAR = int(sys.argv[1]) if len(sys.argv) > 1 else 2026
SESSION_START = YEAR if YEAR % 2 == 1 else YEAR - 1
SESS = f"{SESSION_START}{SESSION_START + 1}"
SOS = f"https://admin.cdn.sos.ca.gov/bill-chapters/{YEAR}/Chapter-Number.pdf"
PUB = f"https://downloads.leginfo.legislature.ca.gov/pubinfo_{SESSION_START}.zip"
CODES = {"A": "appropriation", "E": "election", "I": "immediate", "T": "tax levy", "U": "urgency"}
PARTY = {"DEM": "Democratic", "REP": "Republican", "IND": "Independent"}
ROW = re.compile(r"^\s*(\d{4})\s+(AB|SB|ACA|SCA|AJR|SJR|ACR|SCR|ABX\d|SBX\d)\s+0*(\d+)\s+(\d{4})\s+(\d\d/\d\d/\d{4})\s+(\d\d/\d\d/\d{4})\s+([AEITU]?)\s*(\d{1,2}:\d\d [AP]M)?\s*(.*)$")

def iso(mdy): m, d, y = mdy.split("/"); return f"{y}-{m}-{d}"

def rows(z, name):
    for line in z.read(name).decode("utf-8", "replace").splitlines():
        yield [None if c == "NULL" else c.strip("`") for c in line.split("\t")]

def main():
    pdf = urllib.request.urlopen(urllib.request.Request(SOS, headers={"User-Agent": "civic-atlas (christofogis on GitHub)"}), timeout=60).read()
    text = subprocess.run(["pdftotext", "-layout", "-", "-"], input=pdf, capture_output=True, check=True).stdout.decode("utf-8", "replace")
    generated = re.search(r"Date Generated:\s*([0-9/]+)", text)
    chapters = []
    for line in text.splitlines():
        m = ROW.match(line)
        if not m: continue
        ch, typ, num, stat, gov, chd, code, _t, comments = m.groups()
        if int(stat) != YEAR: continue
        chapters.append({"chapter": int(ch), "bill": f"{typ} {int(num)}", "bill_id": f"{SESS}0{typ}{int(num)}", "signed": iso(gov), "chaptered": iso(chd),
                         "code": code or None, "comments": comments.strip() or None})
    z = RemoteZip(PUB)
    want = {c["bill_id"] for c in chapters}
    ver = {}
    for r in rows(z, "BILL_VERSION_TBL.dat"):
        # bill_version_id, bill_id, version_num, action_date, action, request_num, subject, vote_required, appropriation, fiscal, local, substantive, urgency, taxlevy
        if r[1] in want and r[4] == "Chaptered":
            if r[1] not in ver or int(r[2]) > int(ver[r[1]][2]): ver[r[1]] = r
    vids = {v[0]: b for b, v in ver.items()}
    leg = {}
    for r in rows(z, "LEGISLATOR_TBL.dat"):
        if r[1] == SESS and r[4]: leg[("ASSEMBLY" if r[3] == "A" else "SENATE", r[4])] = PARTY.get(r[11], r[11])
    authors = {}
    for r in rows(z, "BILL_VERSION_AUTHORS_TBL.dat"):
        # bill_version_id, type, house, name, contribution, committee_members, active, trans_uid, trans_update, primary_author_flg
        if r[0] in vids and r[1] in ("Legislator", "Committee") and r[4] == "LEAD_AUTHOR":
            committee = r[1] == "Committee"
            authors.setdefault(vids[r[0]], []).append({"name": r[3], "house": r[2].lower(), "committee": committee,
                "party": None if committee else leg.get((r[2], r[3])), "primary": r[9] == "Y"})
    for c in chapters:
        v = ver.get(c["bill_id"])
        c["subject"] = v[6] if v else None
        c["vote_required"] = v[7] if v else None
        a = sorted(authors.get(c["bill_id"], []), key=lambda x: (not x["primary"], x["name"]))
        c["authors"] = a
        c["takes_effect"] = "when_signed" if c["code"] else f"{YEAR + 1}-01-01"
        c["text_url"] = f"https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id={c['bill_id']}"
    out = {"year": YEAR, "session": SESS, "built": date.today().isoformat(),
           "sos_list": SOS, "sos_generated": generated.group(1) if generated else None, "pubinfo": PUB,
           "rule": "Gov. Code sec. 9600 as the Secretary of State prints it: a regular-session statute takes effect January 1 of the following year unless it sets a later date; laws marked A, E, I, T or U usually take effect immediately.",
           "codes": CODES, "chapters": sorted(chapters, key=lambda c: c["chapter"])}
    path = f"public/data/state/ca-new-laws-{YEAR}.json"
    json.dump(out, open(path, "w"), indent=1, ensure_ascii=False); open(path, "a").write("\n")
    missing = sum(1 for c in chapters if not c["subject"])
    print(f"{len(chapters)} chapters; {sum(1 for c in chapters if c['code'])} coded; {missing} without a subject", file=sys.stderr)

if __name__ == "__main__":
    main()
