"""Electoral College results shading and county dot map: what the FEC's Federal Elections workbooks
(2016, 2020, 2024) hold for President by state, including Maine's and Nebraska's district electors;
which files the MIT Election Data and Science Lab's county presidential returns dataset has on Harvard
Dataverse (version, DOI, license, columns); and the Census Gazetteer county file's columns.
Prints only; writes nothing."""
import csv, io, json, os, re, sys, urllib.request, zipfile
sys.path.insert(0, "scripts/data")
from xlsx_rows import sheets  # noqa: E402
from election_results import fec_publication, get  # noqa: E402

for year in (2024, 2020, 2016):
    pub = fec_publication(year)
    print(f"\n===== FEC {year}", pub)
    if not pub:
        continue
    wb = sheets(io.BytesIO(get(pub[1])))
    print("sheets:", list(wb))
    for name, rows in wb.items():
        if re.search(r"pres|electoral", name, re.I):
            print(f"\n--- sheet {name!r}: {len(rows)} rows")
            for r in rows[:12]:
                print("  ", r)
            hits = [r for r in rows if any(isinstance(c, str) and re.search(r"Nebraska|Maine|\bNE\b|\bME\b", c) for c in r)]
            for r in hits[:30]:
                print("  NE/ME:", r)
            for r in rows[-6:]:
                print("  tail:", r)

print("\n===== MIT county presidential returns (Dataverse)")
api = "https://dataverse.harvard.edu/api/datasets/:persistentId/?persistentId=doi:10.7910/DVN/VOQCHQ"
try:
    meta = json.loads(get(api))["data"]
    lv = meta["latestVersion"]
    print("version", lv.get("versionNumber"), lv.get("versionMinorNumber"), lv.get("releaseTime"), "license", json.dumps(lv.get("license")), lv.get("termsOfUse", "")[:300])
    for f in lv["files"]:
        df = f["dataFile"]
        print("  file", df["id"], df.get("filename"), df.get("filesize"), df.get("contentType"), df.get("originalFileFormat"))
    cit = [x for x in lv["metadataBlocks"]["citation"]["fields"] if x["typeName"] in ("title", "distributionDate", "productionDate")]
    print("  citation:", json.dumps(cit)[:600])
    tab = [f["dataFile"] for f in lv["files"] if re.search(r"countypres", f["dataFile"].get("filename", ""), re.I)]
    if tab:
        fid = tab[0]["id"]
        raw = get(f"https://dataverse.harvard.edu/api/access/datafile/{fid}?format=original")
        text = raw.decode("utf-8", "replace")
        rdr = list(csv.reader(io.StringIO(text)))
        print("  rows", len(rdr), "header", rdr[0])
        for r in rdr[1:4]: print("  ", r)
        y24 = [r for r in rdr[1:] if r[0] == "2024"]
        print("  2024 rows", len(y24), "modes", sorted(set(r[rdr[0].index("mode")] for r in y24))[:20] if "mode" in rdr[0] else None)
        st = rdr[0].index("state_po")
        print("  2024 AK sample", [r for r in y24 if r[st] == "AK"][:3])
        print("  2024 CT sample", [r for r in y24 if r[st] == "CT"][:2])
        print("  2024 ME sample", [r for r in y24 if r[st] == "ME"][:2])
        print("  2024 DC sample", [r for r in y24 if r[st] == "DC"][:2])
        print("  2024 VA city sample", [r for r in y24 if r[st] == "VA" and "CITY" in r[rdr[0].index('county_name')]][:2])
except Exception as e:  # noqa: BLE001
    print("ERR", repr(e))

print("\n===== Census Gazetteer counties")
for y in (2024, 2023, 2020):
    url = f"https://www2.census.gov/geo/docs/maps-data/data/gazetteer/{y}_Gazetteer/{y}_Gaz_counties_national.zip"
    try:
        z = zipfile.ZipFile(io.BytesIO(get(url)))
        name = z.namelist()[0]
        lines = z.read(name).decode("latin-1").splitlines()
        print(url, name, len(lines)); print("  ", lines[0]); print("  ", lines[1]); print("  AK:", [l for l in lines if l.startswith("AK")][:3]); print("  CT:", [l for l in lines if l.startswith("CT")][:2])
        break
    except Exception as e:  # noqa: BLE001
        print(url, "ERR", repr(e))
