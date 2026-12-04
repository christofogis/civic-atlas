"""Presidential election results for the Electoral College page: by state (for shading the two maps) and by
county (for the county dot map).

    python3 scripts/data/presidential.py              # 2016, 2020 and 2024
    python3 scripts/data/presidential.py 2024         # only these years

Writes public/data/presidential/states.json and public/data/presidential/counties-{year}.json.

States: each state's electoral votes by candidate and its popular vote for the two leading candidates, other
candidates and the total, from the official compilations of certified results:
- The FEC's "Federal Elections {year}" workbook, sheet "Table 2 Electoral & Pop Vote" (2016, 2020).
- Until the FEC posts a year (2024 is not posted as of Dec 2026), the House Clerk's "Statistics of the
  Presidential and Congressional Election", table "Electoral Votes for President and Vice President, Popular
  Votes for Presidential and Vice Presidential Electors".
Maine and Nebraska split their electors by district; the tables give each candidate's electoral votes, which
is what the maps show for the district electors.

Counties: the MIT Election Data and Science Lab's "County Presidential Election Returns 2000-2024" (Harvard
Dataverse, doi:10.7910/DVN/VOQCHQ, CC0), one row per county (Alaska: the dataset's election districts) with
total votes, the winner's party letter and the margin in points, rounded. Each county's point is the Census
Bureau's Gazetteer internal point (2024 counties; 2020 counties for Connecticut's former counties; 2024 state
house districts for Alaska), so circles sit inside their county. Rows whose place has no point are counted and
listed in the output, never guessed.
"""
import csv, io, json, os, re, subprocess, sys, tempfile, urllib.error, urllib.request, zipfile
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from xlsx_rows import sheets  # noqa: E402
from election_results import fec_publication, clerk_text, CLERK_PDF  # noqa: E402

UA = {"User-Agent": "civic-atlas data build (github.com/christofogis/civic-atlas)"}
OUT = "public/data/presidential"
YEARS = [2016, 2020, 2024]
DOI = "doi:10.7910/DVN/VOQCHQ"
DATAVERSE = "https://dataverse.harvard.edu"
GAZ = "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/{y}_Gazetteer/{y}_Gaz_{kind}_national.zip"
ST = {"Alabama": "AL", "Alaska": "AK", "Arizona": "AZ", "Arkansas": "AR", "California": "CA", "Colorado": "CO", "Connecticut": "CT",
      "Delaware": "DE", "District of Columbia": "DC", "Florida": "FL", "Georgia": "GA", "Hawaii": "HI", "Idaho": "ID", "Illinois": "IL",
      "Indiana": "IN", "Iowa": "IA", "Kansas": "KS", "Kentucky": "KY", "Louisiana": "LA", "Maine": "ME", "Maryland": "MD",
      "Massachusetts": "MA", "Michigan": "MI", "Minnesota": "MN", "Mississippi": "MS", "Missouri": "MO", "Montana": "MT", "Nebraska": "NE",
      "Nevada": "NV", "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY", "North Carolina": "NC",
      "North Dakota": "ND", "Ohio": "OH", "Oklahoma": "OK", "Oregon": "OR", "Pennsylvania": "PA", "Rhode Island": "RI",
      "South Carolina": "SC", "South Dakota": "SD", "Tennessee": "TN", "Texas": "TX", "Utah": "UT", "Vermont": "VT", "Virginia": "VA",
      "Washington": "WA", "West Virginia": "WV", "Wisconsin": "WI", "Wyoming": "WY"}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r:
        return r.read()


def num(v):
    if v is None:
        return 0
    if isinstance(v, (int, float)):
        return int(v)
    v = str(v).strip().replace(",", "").rstrip("*")   # FEC footnote marks, e.g. "36*"
    return int(v) if v.isdigit() else 0


def state_row(st, ev, rep, dem, other, total):
    """Winner by popular vote, margin in points (one decimal), electoral votes by party letter."""
    lead = "R" if rep > dem else "D"
    return {"ev": {k: v for k, v in ev.items() if v}, "R": rep, "D": dem, "other": other, "total": total,
            "winner": lead, "margin": round(abs(rep - dem) / total * 100, 1)}


def from_fec(year):
    page, url = fec_publication(year)
    wb = sheets(io.BytesIO(get(url)))
    name = next(n for n in wb if re.search(r"Table 2.*Electoral", n))
    rows = wb[name]
    head = rows[2]
    # Which column is which party: headers like "Biden (D)", "Trump (R)".
    party = [re.search(r"\((\w)\)", str(h or "")) for h in head]
    ev_cols = [i for i in (1, 2)]
    pop_cols = [i for i in (3, 4)]
    states = {}
    for r in rows[3:]:
        if not r or not isinstance(r[0], str):
            continue
        st = r[0].strip().rstrip("*")
        if not re.fullmatch(r"[A-Z]{2}", st):
            continue
        ev = {party[i].group(1): num(r[i]) for i in ev_cols}
        pop = {party[i].group(1): num(r[i]) for i in pop_cols}
        states[st] = state_row(st, ev, pop["R"], pop["D"], num(r[5]), num(r[6]))
        if not sum(ev.values()):
            print(f"   {year} {st}: no electoral votes read from {r!r}")
    return {"publisher": "FEC", "title": f"Federal Elections {year}", "table": name, "page": page, "url": url}, states


def from_clerk(year):
    url = CLERK_PDF.format(year=year)
    text = clerk_text(get(url))
    start = text.index("Electoral Votes for President and Vice President, Popular Votes")
    block = text[start:start + 60000]
    end = block.find("Recapitulation of Votes Cast for United States Senators")
    block = block[:end]
    # Column order in the 2024 table: electoral votes (Republican candidate, Democratic candidate), then popular
    # votes: Republican, Democratic, Green, Libertarian, Independent, Constitution, Other parties, Write-in, Total.
    # Empty cells are printed as dot leaders.
    states = {}
    for line in block.splitlines():
        m = re.match(r"^\s*([A-Z][A-Za-z .]+?)\s*\.{3,}\s*(.*)$", line)
        if not m or m.group(1).strip() not in ST:
            continue
        cells = re.findall(r"[\d,]+|\.{5,}", m.group(2))
        vals = [num(c) if c[0].isdigit() else 0 for c in cells]
        if len(vals) == 12 and vals[11] < 1000:
            vals = vals[:11]   # a page number printed at the end of the line
        if len(vals) != 11:
            raise SystemExit(f"Clerk {year}: {m.group(1)}: expected 11 cells, got {len(vals)}: {line!r}")
        st = ST[m.group(1).strip()]
        rep, dem, total = vals[2], vals[3], vals[10]
        states[st] = state_row(st, {"R": vals[0], "D": vals[1]}, rep, dem, total - rep - dem, total)
    return {"publisher": "Clerk of the House", "title": f"Statistics of the Presidential and Congressional Election of {year}",
            "table": "Electoral Votes for President and Vice President, Popular Votes for Presidential and Vice Presidential Electors",
            "url": url}, states


# Maine and Nebraska give one elector to each congressional district's winner. District results come from each
# state's certified results. Nebraska: the Secretary of State's General Canvass Book ("President and Vice President
# of the United States by Congressional District"). Maine: maine.gov answers automated requests with 403, so its
# districts aren't loaded and the page shows Maine's statewide result with its split on the label.
DISTRICT_SOURCES = {
    2024: {"NE": {"title": "Nebraska Secretary of State, 2024 General Canvass Book (official results)",
                  "url": "https://sos.nebraska.gov/sites/default/files/doc/elections/2024/2024%20General%20Canvass%20Book.pdf",
                  "pages": "13-15"}},
}


def nebraska_districts(src):
    b = get(src["url"])
    with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
        f.write(b)
        f.flush()
        first, last = src["pages"].split("-")
        t = subprocess.run(["pdftotext", "-layout", "-f", first, "-l", last, f.name, "-"], capture_output=True, text=True, check=True).stdout
    out, cd = {}, None
    head = None
    for line in t.splitlines():
        m = re.search(r"Congressional District (\d)", line)
        if m:
            cd = int(m.group(1))
        if re.search(r"\(Republican\).*\(Democratic\)", line):
            head = "RD"
        if cd and line.strip().startswith("Total") and cd not in out:
            v = [num(x) for x in re.findall(r"[\d,]+", line)]
            if head != "RD" or len(v) < 3:
                raise SystemExit(f"Nebraska canvass: can't read district {cd}: {line!r}")
            rep, dem, total = v[0], v[1], sum(v)
            out[cd] = {"cd": cd, "R": rep, "D": dem, "other": total - rep - dem, "total": total,
                       "winner": "R" if rep > dem else "D", "margin": round(abs(rep - dem) / total * 100, 1)}
    return [out[k] for k in sorted(out)]


def gazetteer(y, kind):
    z = zipfile.ZipFile(io.BytesIO(get(GAZ.format(y=y, kind=kind))))
    lines = z.read(z.namelist()[0]).decode("latin-1").splitlines()
    head = [h.strip() for h in lines[0].split("\t")]
    out = {}
    for l in lines[1:]:
        c = [x.strip() for x in l.split("\t")]
        row = dict(zip(head, c))
        out[row["GEOID"]] = (round(float(row["INTPTLONG"]), 3), round(float(row["INTPTLAT"]), 3))
    return out


# The dataset sits behind Dataverse's guestbook, which refuses automated downloads, so a copy downloaded
# by hand (through the guestbook) is kept in the repo. Its own "version" column records the dataset version.
LOCAL_COUNTIES = os.path.join(os.path.dirname(__file__), "..", "..", "data", "sources", "mit-countypres_2000-2024.csv.gz")


NOT_CANDIDATES = {"TOTAL VOTES CAST", "TOTAL VOTES", "TOTAL", "OVERVOTES", "UNDERVOTES", "SPOILED", "BLANK", "BLANK VOTES", "OVER VOTES", "UNDER VOTES"}


def counties(years):
    try:
        meta = json.loads(get(f"{DATAVERSE}/api/datasets/:persistentId/?persistentId={DOI}"))["data"]["latestVersion"]
        version = f"{meta['versionNumber']}.{meta['versionMinorNumber']}"
        lic = (meta.get("license") or {}).get("name")
        title = next(x["value"] for x in meta["metadataBlocks"]["citation"]["fields"] if x["typeName"] == "title")
        f = next(x["dataFile"] for x in meta["files"] if re.match(r"countypres", x["dataFile"].get("filename", "")))
    except Exception as e:  # noqa: BLE001
        print(f"Dataverse metadata unavailable: {e!r}")
        meta, f = None, None
        version, lic, title = None, "CC0 1.0", "County Presidential Election Returns 2000-2024"
    raw = None
    if os.path.exists(LOCAL_COUNTIES):
        import gzip
        raw = gzip.open(LOCAL_COUNTIES, "rt", encoding="utf-8").read()
        print("read", LOCAL_COUNTIES)
    for q in (() if raw is not None or f is None else ("", "?format=original", "?gbrecs=true", "?format=original&gbrecs=true")):
        url = f"{DATAVERSE}/api/access/datafile/{f['id']}{q}"
        try:
            raw = get(url).decode("utf-8", "replace")
            print("downloaded", url)
            break
        except urllib.error.HTTPError as e:
            print("download failed", url, e.code, e.read(600))
    if raw is None:
        raise SystemExit("MIT county file: no download worked")
    if version is None:
        m = re.search(r'"(\d{8})","[A-Z]+"\s*$', raw.split("\n", 2)[1])
        version = m.group(1) if m else "unknown"
    delim = "\t" if raw.split("\n", 1)[0].count("\t") > raw.split("\n", 1)[0].count(",") else ","
    rows = list(csv.DictReader(io.StringIO(raw), delimiter=delim))
    print(f"MIT {title} v{version} ({lic}): {len(rows)} rows; columns {list(rows[0])}")
    points = {}
    for y, kind in ((2020, "counties"), (2024, "counties"), (2024, "sldl")):
        try:
            points.update(gazetteer(y, kind))
        except Exception as e:  # noqa: BLE001
            print(f"Gazetteer {y} {kind}: {e!r}")
    source = {"publisher": "MIT Election Data and Science Lab", "title": title, "version": version, "license": lic,
              "doi": DOI, "url": f"https://doi.org/{DOI[4:]}"}
    out = {}
    for year in years:
        yr = [r for r in rows if r["year"] == str(year)]
        by = {}
        for r in yr:
            fips = (r.get("county_fips") or "").strip()
            if not fips.isdigit():
                continue
            # Some states' rows include a running total or ballot counts that aren't votes for a candidate.
            if (r.get("candidate") or "").strip().upper() in NOT_CANDIDATES:
                continue
            fips = fips.zfill(5)
            c = by.setdefault(fips, {"st": r["state_po"], "name": r["county_name"].title(), "modes": {}})
            c["modes"].setdefault(r["mode"], {}).setdefault(r["party"] or "OTHER", 0)
            c["modes"][r["mode"]][r["party"] or "OTHER"] += num(r["candidatevotes"])
        dropped_nofips = sum(1 for r in yr if not (r.get("county_fips") or "").strip().isdigit())
        recs, missing = [], []
        national = 0
        for fips, c in sorted(by.items()):
            # A county that reports a TOTAL row uses it; otherwise its modes (election day, early, mail...) add up.
            modes = c["modes"]
            votes = dict(modes["TOTAL"]) if "TOTAL" in modes else {}
            if not votes:
                for m in modes.values():
                    for p, v in m.items():
                        votes[p] = votes.get(p, 0) + v
            total = sum(votes.values())
            if total <= 0:
                continue
            ranked = sorted(votes.items(), key=lambda kv: -kv[1])
            win = {"DEMOCRAT": "D", "REPUBLICAN": "R"}.get(ranked[0][0], "O")
            margin = round((ranked[0][1] - (ranked[1][1] if len(ranked) > 1 else 0)) / total * 100, 1)
            national += total
            pt = points.get(fips)
            if not pt:
                missing.append([fips, c["st"], c["name"], total])
                continue
            recs.append([fips, c["st"], c["name"], pt[0], pt[1], total, win, margin])
        print(f"{year}: {len(recs)} places with a point, {len(missing)} without ({sum(m[3] for m in missing):,} votes), "
              f"{dropped_nofips} rows without a FIPS code; national total {national:,}")
        for m in missing[:40]:
            print("   no point:", m)
        out[year] = {"source": source, "year": year, "national_total": national,
                     "fields": ["fips", "state", "name", "lon", "lat", "total", "winner", "margin"],
                     "missing": missing, "rows": recs}
    return out


def main(years):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, "states.json")
    doc = json.load(open(path)) if os.path.exists(path) else {"years": {}}
    for year in years:
        pub = fec_publication(year)
        src, states = from_fec(year) if pub else from_clerk(year)
        src["retrieved"] = date.today().isoformat()
        ev = sum(sum(s["ev"].values()) for s in states.values())
        print(f"{year}: {src['publisher']}, {len(states)} states, {ev} electoral votes")
        print("   electoral votes by state:", " ".join(f"{k}:{'/'.join(f'{p}{n}' for p, n in v['ev'].items())}" for k, v in sorted(states.items())))
        for st in ("ME", "NE"):
            print(f"   {st}: {states.get(st)}")
        if len(states) != 51:
            raise SystemExit(f"{year}: expected 51 states and DC, got {len(states)}")
        entry = {"source": src, "states": states}
        for st, dsrc in DISTRICT_SOURCES.get(year, {}).items():
            ds = nebraska_districts(dsrc) if st == "NE" else []
            # The districts must add up to the statewide count and give the electoral votes the tables report.
            if sum(d["R"] for d in ds) != states[st]["R"] or sum(d["D"] for d in ds) != states[st]["D"]:
                raise SystemExit(f"{year} {st}: district results don't add up to the statewide count")
            won = {}
            for d in ds:
                won[d["winner"]] = won.get(d["winner"], 0) + 1
            won[states[st]["winner"]] = won.get(states[st]["winner"], 0) + 2
            if won != states[st]["ev"]:
                raise SystemExit(f"{year} {st}: districts give {won}, the table says {states[st]['ev']}")
            entry.setdefault("districts", {})[st] = ds
            entry.setdefault("district_sources", []).append({"st": st, "title": dsrc["title"], "url": dsrc["url"], "retrieved": date.today().isoformat()})
            print(f"   {st} districts: {ds}")
        doc["years"][str(year)] = entry
    doc["note"] = "Built by scripts/data/presidential.py. Margin: points between the two leading candidates, statewide."
    with open(path, "w") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    # County returns are kept apart: if the dataset can't be read, the state results above are still written
    # and any county files already built are kept.
    try:
        built = counties(years)
    except SystemExit as e:
        print(f"County returns not built: {e}")
        return
    for year, data in built.items():
        with open(os.path.join(OUT, f"counties-{year}.json"), "w") as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    args = [int(a) for a in sys.argv[1:]]
    main(args or YEARS)
