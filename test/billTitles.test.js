import { test } from "node:test";
import assert from "node:assert/strict";
import { titleAcronyms, titleRows, otherNames, acronymQuery, matchedName, billName, headingInitials } from "../lib/billTitles.js";
import { parseBillStatus } from "../scripts/ingest/bills.mjs";
import { rankBills } from "../src/lib/suggest.js";

test("acronyms: initials with and without Act, small words skipped, year dropped", () => {
  assert.deepEqual(titleAcronyms("Bipartisan American Affordability and Jobs Act of 2026"), ["BAAJA", "BAAJ"]);
  assert.deepEqual(titleAcronyms("One Big Beautiful Bill Act"), ["OBBBA", "OBBB"]);
  assert.deepEqual(titleAcronyms("Farm, Food, and National Security Act of 2024"), ["FFNSA", "FFNS"]);
  assert.deepEqual(titleAcronyms("Securing the Border for America Act"), ["SBAA", "SBA"]);
  // Fewer than three letters: no acronym.
  assert.deepEqual(titleAcronyms("To the Act"), []);
  assert.deepEqual(titleAcronyms("Lakén Riley Act"), ["LRA"]);
});

test("titleRows: every title kept as published; acronyms only from short, popular and name-like display titles", () => {
  const items = [
    { titleType: "Display Title", title: "Bipartisan American Affordability and Jobs Act of 2026" },
    { titleType: "Official Title as Introduced", title: "To amend the Internal Revenue Code of 1986 to exclude certain payments." },
    { titleType: "Short Titles as Introduced", title: "Survivor Justice Tax Prevention Act", chamberName: "House", billTextVersionName: "Introduced in House" },
    { titleType: "Short Title(s) as Passed Senate for portions of this bill", title: "Some Portion Act", chamberName: "Senate" },
    { titleType: "Popular Title", title: "Jobs Bill" },
  ];
  const rows = titleRows(items, { congress: 119, bill_type: "hr", number: 2347 });
  assert.equal(rows.length, 5);
  assert.deepEqual(rows.map((r) => r.acronyms), ["BAAJA BAAJ", null, "SJTPA SJTP", null, null]);
  assert.equal(rows[2].chamber, "House");
  assert.equal(rows[2].version, "Introduced in House");
  assert.equal(rows[3].title_type, "Short Title(s) as Passed Senate for portions of this bill");
  // A display title that is the official title is not a name: no acronym.
  const off = titleRows([{ titleType: "Display Title", title: "To provide for a thing." }, { titleType: "Official Title as Introduced", title: "To provide for a thing." }], { congress: 119, bill_type: "hr", number: 1 });
  assert.equal(off[0].acronyms, null);
  assert.deepEqual(otherNames(rows, "Survivor Justice Tax Prevention Act"), ["Bipartisan American Affordability and Jobs Act of 2026", "Jobs Bill"]);
});

test("the ingest reads titles from Bill Status XML", () => {
  const xml = `<billStatus><bill><number>2347</number><type>HR</type><congress>119</congress><title>Bipartisan American Affordability and Jobs Act of 2026</title>
    <titles><item><titleType>Display Title</titleType><title>Bipartisan American Affordability and Jobs Act of 2026</title></item>
    <item><titleType>Short Titles as Introduced</titleType><title>Survivor Justice Tax Prevention Act</title><chamberCode>H</chamberCode><chamberName>House</chamberName></item></titles></bill></billStatus>`;
  const p = parseBillStatus(xml);
  assert.equal(p.titles.length, 2);
  assert.equal(p.titles[0].acronyms, "BAAJA BAAJ");
  assert.equal(p.titles[1].chamber, "House");
});

test("search: BAAJA puts H.R. 2347 first, above newer bills matching the word", () => {
  assert.equal(acronymQuery(" baaja "), "BAAJA");
  assert.equal(acronymQuery("farm bill"), null);
  // Rows as search_bill_titles returns them (newest action first, except the exact acronym match).
  const rows = [
    { congress: 119, bill_type: "s", number: 9, short_title: "Baajab Lands Act", latest_action_date: "2026-11-30", matched_type: "Short Titles as Introduced", matched_title: "Baajab Lands Act" },
    { congress: 119, bill_type: "hr", number: 2347, short_title: "Survivor Justice Tax Prevention Act", latest_action_date: "2026-11-24",
      matched_type: "Display Title", matched_title: "Bipartisan American Affordability and Jobs Act of 2026", acronym: "BAAJA" },
  ];
  const ranked = rankBills(rows, "BAAJA", 5);
  assert.equal(`${ranked[0].bill_type}${ranked[0].number}`, "hr2347");
  assert.deepEqual(matchedName(ranked[0]), { title: "Bipartisan American Affordability and Jobs Act of 2026", acronym: "BAAJA" });
});

test("billName: current name, else short title, else official title", () => {
  assert.equal(billName({ name: "Bipartisan American Affordability and Jobs Act of 2026", short_title: "Survivor Justice Tax Prevention Act", title: "To amend" }), "Bipartisan American Affordability and Jobs Act of 2026");
  // Display title that is only the official title is stored as null, so the short title stays.
  assert.equal(billName({ name: null, short_title: "Survivor Justice Tax Prevention Act", title: "To amend" }), "Survivor Justice Tax Prevention Act");
  assert.equal(billName({ name: null, short_title: null, title: "To amend" }), "To amend");
  assert.equal(billName(null), null);
});

test("headingInitials: shown for a long name with its own acronym row; not for short or acronym names", () => {
  const baaja = "Bipartisan American Affordability and Jobs Act of 2026";
  const rows = titleRows([
    { titleType: "Display Title", title: baaja },
    { titleType: "Official Title as Introduced", title: "To amend the Internal Revenue Code of 1986." },
    { titleType: "Short Titles as Introduced", title: "Survivor Justice Tax Prevention Act" },
  ], { congress: 119, bill_type: "hr", number: 2347 });
  assert.equal(headingInitials(baaja, rows), "BAAJA");
  // The introduced short title has its own row too, so it gets initials when it is the heading.
  assert.equal(headingInitials("Survivor Justice Tax Prevention Act", rows), "SJTPA");
  // Already short / acronym-like: no initials added.
  const share = "SHARE Act of 2026";
  const shareRows = titleRows([{ titleType: "Display Title", title: share }, { titleType: "Official Title as Introduced", title: "To amend X." }], { congress: 119, bill_type: "hr", number: 2332 });
  assert.equal(headingInitials(share, shareRows), null);
  assert.equal(headingInitials("FAIR Leave Act", [{ title: "FAIR Leave Act", acronyms: "FLA FL" }]), null);
  assert.equal(headingInitials("Farm Relief Act", [{ title: "Farm Relief Act", acronyms: "FRA FR" }]), null);
  // Display title equal to the official title is not a name: no acronym row, so no initials; heading falls back.
  const off = "To amend the Internal Revenue Code of 1986 to exclude certain payments.";
  const offRows = titleRows([{ titleType: "Display Title", title: off }, { titleType: "Official Title as Introduced", title: off }, { titleType: "Short Titles as Introduced", title: "Payment Exclusion Reform Act" }], { congress: 119, bill_type: "hr", number: 3872 });
  assert.equal(headingInitials(off, offRows), null);
  assert.equal(billName({ name: null, short_title: "Payment Exclusion Reform Act", title: off }), "Payment Exclusion Reform Act");
  // No acronym row for the heading: nothing shown.
  assert.equal(headingInitials(baaja, []), null);
});
