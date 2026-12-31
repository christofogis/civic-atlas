"""Parsing tests for scripts/data/new_congress.py on short pieces of the real sources (no network).
Run by test/newCongress.test.js under `npm test`, or directly: python3 test/new_congress_test.py"""
import os, sys, unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts", "data"))
import new_congress as nc  # noqa: E402

XML = """<MemberData publish-date="December 17, 2026"><title-info><congress-num>120</congress-num></title-info><members>
<member><statedistrict>AQ00</statedistrict><member-info><bioguideID>R000600</bioguideID><official-name>A B</official-name><party>R</party></member-info></member>
<member><statedistrict>AL01</statedistrict><member-info><bioguideID/><official-name/><party/></member-info></member></members></MemberData>"""
NOMINEES = """
                                     ALABAMA
                          FOR UNITED STATES SENATOR1
         Barry Moore,† Republican ............................ Enterprise
         Everett Wess, Democrat .............................. Birmingham
                          FOR UNITED STATES REPRESENTATIVE
       1 Jerry Moore,‡ Democrat .............................. Mobile
                                     MINNESOTA—Continued
                          FOR UNITED STATES SENATOR1—Continued
     Peggy Flanagan, Democratic-Farmer-Labor ................. St. Louis Park
"""


class NewCongress(unittest.TestCase):
    def test_clerk_list(self):
        info, m = nc.house_members(XML)
        self.assertEqual(info, {"congress": 120, "published": "December 17, 2026"})
        self.assertEqual((m[0]["state"], m[0]["district"], m[0]["party"]), ("AS", 0, "Republican"))
        self.assertIsNone(m[1]["name"])

    def test_printed_totals_either_order(self):
        self.assertEqual(nc.printed_totals("Democrats in roman (260); Republicans in italic (175); vacancies (0); total 435."),
                         {"Democrats": 260, "Republicans": 175, "vacancies": 0, "total": 435})
        self.assertEqual(nc.printed_totals("Republicans in roman (220); Democrats in italic (215); vacancies (0); total 435.")["Democrats"], 215)

    def test_senators_elect(self):
        t = "x 2027 Senators Elect* Kurt Alme (Montana) Abdul El-Sayed (Michigan) Minnesota seat (Klobuchar is Governor elect) U.S. Senate Press Gallery"
        self.assertEqual(nc.senators_elect(t), ([("Kurt Alme", "MT"), ("Abdul El-Sayed", "MI")], [("MN", "Klobuchar is Governor elect")]))

    def test_nominees_senate_only(self):
        n = nc.senate_nominees(NOMINEES)
        self.assertEqual(n["AL"], [("Barry Moore", "Republican"), ("Everett Wess", "Democrat")])
        self.assertEqual(nc.nominee_party(n, "MN", "Peggy Flanagan"), "Democrat")
        with self.assertRaises(SystemExit):
            nc.nominee_party(n, "AL", "Someone Else")

    def test_leader_must_be_the_sitting_senator(self):
        holder = {"last": "Luján", "name": "Ben Ray Luján"}
        self.assertEqual(nc.leader("NM", [("X", 1), ("BEN R LUJAN", 5)], holder), 5)
        for rows in ([("X", 9), ("BEN R LUJAN", 5)], [("BEN R LUJAN", 5)], [("X", 5), ("BEN R LUJAN", 5)]):
            with self.assertRaises(SystemExit):
                nc.leader("NM", rows, holder)


if __name__ == "__main__":
    unittest.main()
