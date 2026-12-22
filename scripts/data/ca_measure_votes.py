"""Floor votes on the bills behind California's legislative ballot measures (#15).

Reads the Legislative Counsel's bulk export (pubinfo_<session>.zip at downloads.leginfo.legislature.ca.gov),
fetching only the vote, motion and legislator tables from inside the zip (HTTP range requests), and
writes public/data/measures/ca-measure-votes.json: for each measure the Legislature placed on the ballot
(SB 895, ACA 7, ...), every Assembly and Senate floor vote on its bill, newest first, with the tally as
the Legislature recorded it, the two-thirds-of-membership threshold, and each member's position.

A fixed, party-blind rule: every floor vote on a bill that became a ballot measure. Motions and member
names are as printed in the export. Party comes from the export's legislator table for that session;
where a name isn't in it (a member who has since left), party is left empty, never guessed.

Run: python3 scripts/data/ca_measure_votes.py   (needs: pip install remotezip)
"""
import csv, io, json, re, sys
from datetime import date
from remotezip import RemoteZip

BASE = "https://downloads.leginfo.legislature.ca.gov"
MEASURES = "public/data/measures/ca-2028.json"
OUT = "public/data/measures/ca-measure-votes.json"
SEATS = {"A": 80, "S": 40}
PARTY = {"DEM": "Democratic", "REP": "Republican", "IND": "Independent"}
csv.field_size_limit(sys.maxsize)

def rows(z, name):
    text = z.read(name).decode("utf-8", "replace")
    for line in text.splitlines():
        yield [None if c == "NULL" else c.strip("`") for c in line.split("\t")]

def bill_ids(measures):
    out = {}
    for m in measures:
        lab = m.get("label") or ""
        mm = re.match(r"^(SB|AB|SCA|ACA|SJR|AJR)\s*(\d+)\b.*Statutes of (\d{4})", lab)
        if not mm: continue
        typ, num, year = mm.group(1), mm.group(2), int(mm.group(3))
        start = year if year % 2 == 1 else year - 1      # sessions start in odd years
        out[m["id"]] = (f"{start}{start+1}", f"{start}{start+1}0{typ}{num}", f"{typ} {num}")
    return out

def main():
    measures = json.load(open(MEASURES))["measures"]
    want = bill_ids(measures)
    by_session = {}
    for mid, (sess, bid, lab) in want.items(): by_session.setdefault(sess, {})[bid] = (mid, lab)
    result = {"built": date.today().isoformat(), "source": f"{BASE}/", "rule": "Every Assembly and Senate floor vote on the bill behind each legislative ballot measure; tallies, motions and names as recorded in the Legislative Counsel's bulk export.", "measures": {}}
    for sess, bills in by_session.items():
        url = f"{BASE}/pubinfo_{sess[:4]}.zip"
        z = RemoteZip(url)
        motions = {r[0]: r[1] for r in rows(z, "BILL_MOTION_TBL.dat")}
        # Legislator table: district, session, full name, house (A/S), author name (as printed on votes), ..., party.
        leg = {}
        for r in rows(z, "LEGISLATOR_TBL.dat"):
            if r[1] == sess and r[4]: leg[(r[3], r[4])] = {"party": PARTY.get(r[11], r[11]), "district": r[0], "full": r[2]}
        summ = [r for r in rows(z, "BILL_SUMMARY_VOTE_TBL.dat") if r[0] in bills and r[1] in ("AFLOOR", "SFLOOR")]
        det = {}
        for r in rows(z, "BILL_DETAIL_VOTE_TBL.dat"):
            if r[0] in bills and r[1] in ("AFLOOR", "SFLOOR"):
                det.setdefault((r[0], r[1], r[3], r[4]), []).append(r)
        for bid, (mid, lab) in bills.items():
            votes = []
            for r in sorted((s for s in summ if s[0] == bid), key=lambda s: (s[2], int(s[3])), reverse=True):
                house = "A" if r[1] == "AFLOOR" else "S"
                ms = []
                for d in sorted(det.get((bid, r[1], r[2], r[3]), []), key=lambda d: d[2]):
                    who = leg.get((house, d[2]), {})
                    ms.append({"name": d[2], "vote": d[5], "party": who.get("party"), "district": who.get("district")})
                votes.append({
                    "house": "assembly" if house == "A" else "senate", "date": r[2][:10], "motion": motions.get(r[4]),
                    "ayes": int(r[5]), "noes": int(r[6]), "not_voting": int(r[7]), "result": r[8],
                    "seats": SEATS[house], "needed": -(-2 * SEATS[house] // 3), "members": ms,
                })
            result["measures"][mid] = {"bill": lab, "session": sess, "bill_id": bid,
                "votes_url": f"https://leginfo.legislature.ca.gov/faces/billVotesClient.xhtml?bill_id={bid}", "floor_votes": votes}
            print(mid, lab, len(votes), "floor votes", file=sys.stderr)
    json.dump(result, open(OUT, "w"), indent=1, ensure_ascii=False)
    open(OUT, "a").write("\n")

if __name__ == "__main__":
    main()
