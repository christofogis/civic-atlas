"""Electoral College page: read the National Archives' allocation and key-dates pages, the Census
Bureau's 2020 apportionment tables (apportionment population and resident population by state), and
the Maine, Nebraska and federal statutes the page cites. Prints only; writes nothing."""
import html
import io
import re
import urllib.request
import zipfile

UA = {"User-Agent": "civic-atlas data check (github.com/christofogis/civic-atlas)"}


def get(url, limit=20000000):
    req = urllib.request.Request(url, headers=UA)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, r.geturl(), r.read(limit)
    except urllib.error.HTTPError as e:
        return e.code, url, e.read(2000)
    except Exception as e:  # noqa: BLE001
        return None, url, str(e).encode()


def text(body):
    s = body.decode("utf8", "replace")
    s = re.sub(r"(?is)<(script|style|nav|header|footer)\b.*?</\1>", " ", s)
    s = re.sub(r"(?i)<br\s*/?>|</(p|li|tr|h\d|div|td|th)>", "\n", s)
    s = html.unescape(re.sub(r"<[^>]+>", " ", s))
    return "\n".join(x.strip() for x in s.splitlines() if x.strip())


def links(body, pat):
    return sorted(set(m for m in re.findall(r'href="([^"]+)"', body.decode("utf8", "replace")) if re.search(pat, m, re.I)))


def xlsx_rows(data):
    z = zipfile.ZipFile(io.BytesIO(data))
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        x = z.read("xl/sharedStrings.xml").decode("utf8")
        for si in re.findall(r"<si>(.*?)</si>", x, re.S):
            shared.append(html.unescape("".join(re.findall(r"<t[^>]*>(.*?)</t>", si, re.S))))
    sheet = sorted(n for n in z.namelist() if n.startswith("xl/worksheets/sheet"))[0]
    x = z.read(sheet).decode("utf8")
    out = []
    for row in re.findall(r"<row[^>]*>(.*?)</row>", x, re.S):
        cells = []
        for attrs, body in re.findall(r"<c([^>]*?)(?:/>|>(.*?)</c>)", row, re.S):
            v = re.search(r"<v>(.*?)</v>", body or "")
            t = re.search(r't="(\w+)"', attrs)
            if not v:
                isv = re.search(r"<t[^>]*>(.*?)</t>", body or "", re.S)
                cells.append(html.unescape(isv.group(1)) if isv else "")
            elif t and t.group(1) == "s":
                cells.append(shared[int(v.group(1))])
            else:
                cells.append(v.group(1))
        out.append(cells)
    return out


def show(title, url, n=6000, pat=None):
    print(f"\n===== {title}\n{url}")
    s, final, body = get(url)
    print("status", s, "final", final, "bytes", len(body))
    if s != 200:
        print(body[:500])
        return body
    t = text(body)
    if pat:
        for m in re.finditer(pat, t, re.I | re.S):
            a = max(0, m.start() - 600)
            print("...", t[a:m.end() + 1500], "...")
            break
        else:
            print(t[:n])
    else:
        print(t[:n])
    return body


show("Archives allocation", "https://www.archives.gov/electoral-college/allocation", 9000)
show("Archives about", "https://www.archives.gov/electoral-college/about", 7000)
b = show("Archives key dates", "https://www.archives.gov/electoral-college/key-dates", 7000)
show("Archives FAQ (Maine/Nebraska)", "https://www.archives.gov/electoral-college/faq", 3000, r"Maine")
show("Archives 2028", "https://www.archives.gov/electoral-college/2028", 4000)
show("Archives 2024", "https://www.archives.gov/electoral-college/2024", 2500)

print("\n===== Census apportionment data page")
s, final, body = get("https://www.census.gov/data/tables/2020/dec/2020-apportionment-data.html")
print(s, final)
for l in links(body, r"apportionment.*\.(xlsx|csv|pdf)"):
    print(" ", l)

for name in ("apportionment-2020-table01.xlsx", "apportionment-2020-table02.xlsx", "apportionment-2020-table03.xlsx"):
    url = "https://www2.census.gov/programs-surveys/decennial/2020/data/apportionment/" + name
    print(f"\n===== {url}")
    s, final, data = get(url)
    print("status", s, "bytes", len(data))
    if s == 200:
        try:
            for r in xlsx_rows(data):
                print(" | ".join(r))
        except Exception as e:  # noqa: BLE001
            print("parse error", e)

show("Maine 21-A §802", "https://legislature.maine.gov/statutes/21-A/title21-Asec802.html", 3000)
show("Maine 21-A §805", "https://legislature.maine.gov/statutes/21-A/title21-Asec805.html", 3000)
show("Nebraska 32-1038", "https://nebraskalegislature.gov/laws/statutes.php?statute=32-1038", 3000)
show("Nebraska 32-710", "https://nebraskalegislature.gov/laws/statutes.php?statute=32-710", 2000)
show("3 U.S.C. 15 (ECRA)", "https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title3-section15&num=0&edition=prelim", 2500)
show("3 U.S.C. 7", "https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title3-section7&num=0&edition=prelim", 2000)
show("3 U.S.C. 1", "https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title3-section1&num=0&edition=prelim", 2000)
show("PL 117-328 on govinfo", "https://www.govinfo.gov/app/details/PLAW-117publ328", 1500)
show("H.R.2617 congress.gov", "https://www.congress.gov/bill/117th-congress/house-bill/2617", 1500)
