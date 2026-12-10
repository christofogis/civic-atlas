"""Whole header of one House and two Senate amendment roll calls (members cut), for test fixtures. Prints only."""
import re, urllib.request
UA = {"User-Agent": "civic-atlas (github.com/christofogis/civic-atlas)"}
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read().decode("utf-8")
for u in ["https://clerk.house.gov/evs/2026/roll263.xml",
          "https://www.senate.gov/legislative/LIS/roll_call_votes/vote1192/vote_119_2_00155.xml",
          "https://www.senate.gov/legislative/LIS/roll_call_votes/vote1192/vote_119_2_00267.xml"]:
    x = get(u)
    x = re.sub(r"(<recorded-vote>.*?</recorded-vote>\s*){3,}", "<!-- recorded votes cut -->", x, flags=re.S)
    x = re.sub(r"<members>.*?</members>", "<members><!-- cut --></members>", x, flags=re.S)
    print("=====FIXTURE", u); print(x); print("=====END")
