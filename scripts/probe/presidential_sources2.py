"""Second check for presidential results and county returns (the first run's output stopped early):
the House Clerk's 2024 election statistics (presidential electors by state, the electoral vote table,
Maine and Nebraska); the FEC's 2016 workbook sheets; the MIT Election Data and Science Lab county
presidential returns on Harvard Dataverse; the Census Gazetteer county file. Prints only; writes nothing."""
import csv, io, json, re, sys, traceback, urllib.request, zipfile
sys.stdout.reconfigure(line_buffering=True)
sys.path.insert(0, "scripts/data")
from xlsx_rows import sheets  # noqa: E402
from election_results import fec_publication, get, clerk_text, CLERK_PDF  # noqa: E402


def section(title, fn):
    print(f"\n===== {title}", flush=True)
    try:
        fn()
    except Exception:  # noqa: BLE001
        traceback.print_exc(file=sys.stdout)


def clerk():
    pdf = get(CLERK_PDF.format(year=2024))
    t = clerk_text(pdf)
    print("chars", len(t))
    for pat in (r"PRESIDENTIAL ELECTORS", r"Electoral Votes for President", r"NEBRASKA", r"MAINE"):
        ms = list(re.finditer(pat, t))
        print(f"[{pat}] {len(ms)} hits")
        for m in ms[:2]:
            print(t[max(0, m.start() - 200):m.start() + 1800])
            print("--")
    m = re.search(r"ALABAMA", t)
    print("[first state]", t[m.start():m.start() + 1500] if m else None)


def fec2016():
    pub = fec_publication(2016)
    print(pub)
    if pub:
        wb = sheets(io.BytesIO(get(pub[1])))
        print("sheets:", list(wb))
        for name, rows in wb.items():
            if re.search(r"Electoral", name):
                for r in rows[:6] + [r for r in rows if r and isinstance(r[0], str) and r[0].startswith(("ME", "NE"))]:
                    print("  ", r)


def mit():
    api = "https://dataverse.harvard.edu/api/datasets/:persistentId/?persistentId=doi:10.7910/DVN/VOQCHQ"
    meta = json.loads(get(api))["data"]
    lv = meta["latestVersion"]
    print("version", lv.get("versionNumber"), lv.get("versionMinorNumber"), lv.get("releaseTime"))
    print("license", json.dumps(lv.get("license")), (lv.get("termsOfUse") or "")[:300])
    for f in lv["files"]:
        df = f["dataFile"]
        print("  file", df["id"], df.get("filename"), df.get("filesize"), df.get("originalFileFormat"))
    for x in lv["metadataBlocks"]["citation"]["fields"]:
        if x["typeName"] in ("title", "distributionDate", "productionDate", "author"):
            print("  ", x["typeName"], json.dumps(x["value"])[:300])
    tab = [f["dataFile"] for f in lv["files"] if re.search(r"countypres", f["dataFile"].get("filename", ""), re.I)]
    raw = get(f"https://dataverse.harvard.edu/api/access/datafile/{tab[0]['id']}?format=original")
    rdr = list(csv.reader(io.StringIO(raw.decode("utf-8", "replace"))))
    h = rdr[0]
    print("rows", len(rdr), "header", h)
    for r in rdr[1:3]:
        print("  ", r)
    ix = {k: h.index(k) for k in h}
    for y in ("2016", "2020", "2024"):
        yr = [r for r in rdr[1:] if r[ix["year"]] == y]
        print(y, "rows", len(yr), "counties", len(set(r[ix["county_fips"]] for r in yr)), "modes", sorted(set(r[ix["mode"]] for r in yr))[:12])
    y24 = [r for r in rdr[1:] if r[ix["year"]] == "2024"]
    for st in ("AK", "CT", "ME", "DC", "VA"):
        s = [r for r in y24 if r[ix["state_po"]] == st]
        print(st, len(set(r[ix["county_fips"]] for r in s)), s[:3])
    bad = [r for r in y24 if not r[ix["county_fips"]] or r[ix["county_fips"]] in ("NA", "")]
    print("2024 rows without fips", len(bad), bad[:5])
    multi = {}
    for r in y24:
        multi.setdefault(r[ix["county_fips"]], set()).add(r[ix["mode"]])
    print("2024 counties with several modes", sum(len(v) > 1 for v in multi.values()), [ (k, sorted(v)) for k, v in multi.items() if len(v) > 1][:5])


def gaz():
    for y in (2024, 2023, 2020):
        url = f"https://www2.census.gov/geo/docs/maps-data/data/gazetteer/{y}_Gazetteer/{y}_Gaz_counties_national.zip"
        try:
            z = zipfile.ZipFile(io.BytesIO(get(url)))
        except Exception as e:  # noqa: BLE001
            print(url, repr(e)); continue
        name = z.namelist()[0]
        lines = z.read(name).decode("latin-1").splitlines()
        print(url, name, len(lines)); print("  ", lines[0]); print("  ", lines[1])
        print("  AK:", [l for l in lines if l.startswith("AK")][:3]); print("  CT:", [l for l in lines if l.startswith("CT")][:3])
        return


section("Clerk 2024", clerk)
section("FEC 2016", fec2016)
section("MIT county returns", mit)
section("Census Gazetteer", gaz)
print("\nDONE")
