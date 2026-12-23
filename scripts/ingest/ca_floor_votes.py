"""California Assembly and Senate floor votes, every one, with each member's position (#50).

Reads the vote, motion, bill-version and legislator tables out of the Legislative Counsel's bulk export
(pubinfo_<year>.zip, HTTP range requests; not the whole 1.2 GB file) and upserts state_floor_votes and
state_floor_positions. Tallies, motions and the names printed on roll calls are stored as recorded. Party
comes from the session's legislator table; a name not in it gets no party, never a guess.

Incremental: votes from the last --days days (default 21) are re-written each run; --all rewrites the
session. Idempotent.

Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.  Run: python3 scripts/ingest/ca_floor_votes.py [--all] [--session 2025]
"""
import json, os, sys, urllib.request
from datetime import datetime, timedelta, timezone
from remotezip import RemoteZip

args = sys.argv[1:]
ALL = "--all" in args
DAYS = int(args[args.index("--days") + 1]) if "--days" in args else 21
START = int(args[args.index("--session") + 1]) if "--session" in args else (lambda y: y if y % 2 else y - 1)(datetime.now().year)
SESS = f"{START}{START + 1}"
ZIP = f"https://downloads.leginfo.legislature.ca.gov/pubinfo_{START}.zip"
PARTY = {"DEM": "Democratic", "REP": "Republican", "IND": "Independent"}
URL, KEY = os.environ["SUPABASE_URL"].rstrip("/"), os.environ["SUPABASE_SERVICE_ROLE_KEY"]

def rest(method, path, body=None, prefer=None):
    req = urllib.request.Request(f"{URL}/rest/v1/{path}", method=method, data=None if body is None else json.dumps(body).encode(),
        headers={"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json", **({"Prefer": prefer} if prefer else {})})
    with urllib.request.urlopen(req, timeout=120) as r:
        t = r.read()
        return json.loads(t) if t else None

def rows(z, name):
    for line in z.read(name).decode("utf-8", "replace").splitlines():
        yield [None if c == "NULL" else c.strip("`") for c in line.split("\t")]

def label(bill_id):
    rest_ = bill_id[len(SESS) + 1:]                      # after session and the special-session digit
    i = next(k for k, ch in enumerate(rest_) if ch.isdigit())
    return f"{rest_[:i]} {int(rest_[i:])}"

def main():
    run = rest("POST", "ingest_runs", {"job": "ca-floor-votes"}, "return=representation")[0]
    try:
        z = RemoteZip(ZIP)
        motions = {r[0]: r[1] for r in rows(z, "BILL_MOTION_TBL.dat")}
        leg = {}
        for r in rows(z, "LEGISLATOR_TBL.dat"):
            if r[1] == SESS and r[4]: leg[(r[3], r[4])] = (r[0], PARTY.get(r[11], r[11]))
        subject = {}
        for r in rows(z, "BILL_VERSION_TBL.dat"):
            if r[1] and r[1].startswith(SESS) and (r[1] not in subject or int(r[2]) > subject[r[1]][0]): subject[r[1]] = (int(r[2]), r[6])
        since = (datetime.now() - timedelta(days=DAYS)).strftime("%Y-%m-%d")
        votes = {}
        for r in rows(z, "BILL_SUMMARY_VOTE_TBL.dat"):
            if r[1] not in ("AFLOOR", "SFLOOR") or not r[0].startswith(SESS): continue
            if not ALL and r[2][:10] < since: continue
            key = f"{r[0]}|{r[1]}|{r[2]}|{r[3]}"
            votes[key] = {"vote_key": key, "state": "CA", "session": SESS, "bill_id": r[0], "bill_label": label(r[0]),
                "house": "assembly" if r[1] == "AFLOOR" else "senate", "voted_at": r[2], "motion": motions.get(r[4]),
                "ayes": int(r[5]), "noes": int(r[6]), "not_voting": int(r[7]), "result": r[8], "subject": subject.get(r[0], (0, None))[1]}
        pos = []
        for r in rows(z, "BILL_DETAIL_VOTE_TBL.dat"):
            if r[1] not in ("AFLOOR", "SFLOOR"): continue
            key = f"{r[0]}|{r[1]}|{r[3]}|{r[4]}"
            if key not in votes: continue
            d, party = leg.get(("A" if r[1] == "AFLOOR" else "S", r[2]), (None, None))
            pos.append({"vote_key": key, "printed_name": r[2], "district": d, "party": party, "vote": r[5], "voted_at": votes[key]["voted_at"], "session": SESS})
        pos = list({(p["vote_key"], p["printed_name"]): p for p in pos}.values())
        vs = list(votes.values())
        for i in range(0, len(vs), 500): rest("POST", "state_floor_votes", vs[i:i + 500], "resolution=merge-duplicates,return=minimal")
        for i in range(0, len(pos), 2000): rest("POST", "state_floor_positions", pos[i:i + 2000], "resolution=merge-duplicates,return=minimal")
        rest("POST", "rpc/refresh_state_floor_counts", {})
        note = f"{len(vs)} floor votes, {len(pos)} positions ({'whole session' if ALL else f'last {DAYS} days'}, session {SESS})"
        print(note)
        rest("PATCH", f"ingest_runs?id=eq.{run['id']}", {"status": "succeeded", "finished_at": datetime.now(timezone.utc).isoformat(), "rows_updated": len(vs) + len(pos), "note": note})
    except Exception as e:
        rest("PATCH", f"ingest_runs?id=eq.{run['id']}", {"status": "failed", "finished_at": datetime.now(timezone.utc).isoformat(), "error": str(e)[:500]})
        raise

if __name__ == "__main__":
    main()
