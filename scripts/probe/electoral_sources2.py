"""Electoral College page, second check: the footnote behind "538*" on the Archives allocation
page, where the Electoral Count Reform Act sits in Public Law 117-328, and working links to
3 U.S.C. sections 1, 7, 15 and 2 U.S.C. 2a. Prints only; writes nothing."""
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



s, _, b = get("https://www.archives.gov/electoral-college/allocation")
t = text(b)
for m in re.finditer(r"\*", t):
    print("ASTERISK:", t[max(0, m.start() - 200):m.start() + 400].replace("\n", " / "))
    print("--")

# ECRA inside Public Law 117-328 (Division P). The plain-text download is large; find the heading.
for url in ("https://www.govinfo.gov/content/pkg/PLAW-117publ328/html/PLAW-117publ328.htm",):
    s, final, b = get(url, 40000000)
    print("\n=====", url, s, len(b))
    if s == 200:
        t = b.decode("utf8", "replace")
        for pat in (r"DIVISION P", r"Electoral Count Reform", r"SEC\. 109\. COUNTING ELECTORAL VOTES", r"one-fifth"):
            for m in list(re.finditer(pat, t))[:3]:
                print(f"[{pat}]", re.sub(r"\s+", " ", t[max(0, m.start() - 300):m.start() + 900]))
                print("--")
        stat = re.findall(r"\[\[Page 136 STAT\. (\d+)\]\]", t[t.find("Electoral Count Reform") - 20000:t.find("Electoral Count Reform") + 2000])
        print("pages near ECRA:", stat[-3:] if stat else None)

for title, url in [
    ("uscode 3/15 a", "https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title3-section15&num=0&edition=prelim"),
    ("uscode 3/15 b", "https://uscode.house.gov/view.xhtml?req=(title:3%20section:15%20edition:prelim)"),
    ("uscode 3/1 b", "https://uscode.house.gov/view.xhtml?req=(title:3%20section:1%20edition:prelim)"),
    ("uscode 3/7 b", "https://uscode.house.gov/view.xhtml?req=(title:3%20section:7%20edition:prelim)"),
    ("uscode 2/2a b", "https://uscode.house.gov/view.xhtml?req=(title:2%20section:2a%20edition:prelim)"),
    ("govinfo uscode 3/15", "https://www.govinfo.gov/content/pkg/USCODE-2023-title3/html/USCODE-2023-title3-chap1-sec15.htm"),
    ("govinfo uscode 3/1", "https://www.govinfo.gov/content/pkg/USCODE-2023-title3/html/USCODE-2023-title3-chap1-sec1.htm"),
    ("govinfo uscode 3/7", "https://www.govinfo.gov/content/pkg/USCODE-2023-title3/html/USCODE-2023-title3-chap1-sec7.htm"),
    ("govinfo uscode 2/2a", "https://www.govinfo.gov/content/pkg/USCODE-2023-title2/html/USCODE-2023-title2-chap1-sec2a.htm"),
    ("archives provisions", "https://www.archives.gov/electoral-college/provisions"),
]:
    show(title, url, 1800)
