import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFloorXml, floorMilestones, parseBillLabel } from "../lib/houseFloor.js";

// Shortened from clerk.house.gov/floor/20261216.xml and 20261217.xml, as printed.
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<legislative_activity>
<legislative_header>CURRENT HOUSE FLOOR PROCEEDINGS</legislative_header>
<legislative_day date="20261216">LEGISLATIVE DAY OF DECEMBER 16, 2026 </legislative_day>
<legislative_congress congress="119" session="2"> 119TH CONGRESS - SECOND SESSION </legislative_congress>
<floor_actions>
<legislative_day_finished next-legislative-day-convenes="20261217T09:00">Yes</legislative_day_finished>
<floor_action act-id="H8D000" update-date-time="20261217T08:00" unique-id="50047">
<action_time for-search="20261216T23:38:42">11:38:42 P.M. -</action_time>
<action_item>H.R. 185</action_item>
<action_description>
The Chair announced that the objections of the President to <a rel="bill" href="https://www.congress.gov/bill/119th-congress/house-bill/185"><a rel="bill" href="https://www.congress.gov/bill/119th-congress/house-bill/185">H.R. 185</a></a> would be spread at large upon the Journal and the veto message would be printed as a House Document (119-216).
</action_description>
</floor_action>
<floor_action act-id="H37100" update-date-time="20261216T23:38" unique-id="50041">
<action_time for-search="20261216T23:38:39">11:38:39 P.M. -</action_time>
<action_item>H.J. Res. 228</action_item>
<action_description>
On passage Passed without objection.
</action_description>
</floor_action>
<floor_action act-id="H30000" update-date-time="20261216T22:00" unique-id="50030">
<action_time for-search="20261216T21:10:00">9:10:00 P.M. -</action_time>
<action_description>
The House received a message from the Senate. The Senate passed S. 855, S. 2511, S. 6019, S.J. Res. 222, H.R. 6207, and H.R. 8195. Senate agreed to House amendment to S. 432.
</action_description>
</floor_action>
<floor_action act-id="H43410" update-date-time="20261217T11:02" unique-id="50303">
<action_time for-search="20261217T10:47:12">10:47:12 A.M. -</action_time>
<action_item>H.R. 185</action_item>
<action_description>
Two-thirds of the Members present having voted in the affirmative the bill is passed, the objections of the President to the contrary notwithstanding. Passed by the Yeas and Nays: (2/3 required): 415 - 5 <a rel="vote" href="http://clerk.house.gov/cgi-bin/vote.asp?year=2026&amp;rollnumber=379">(Roll no. 379)</a>.
</action_description>
</floor_action>
<floor_action act-id="H41610" update-date-time="20261217T11:02" unique-id="50306">
<action_time for-search="20261217T10:56:12">10:56:12 A.M. -</action_time>
<action_item>H.R. 8730</action_item>
<action_description>
On motion that the House suspend the rules and agree to the Senate amendments Agreed to by the Yeas and Nays: (2/3 required): 405 - 7, 1 Present <a rel="vote" href="http://clerk.house.gov/cgi-bin/vote.asp?year=2026&amp;rollnumber=380">(Roll no. 380)</a>.
</action_description>
</floor_action>
</floor_actions>
</legislative_activity>`;

test("parses the day, actions, bill items, times and roll numbers", () => {
  const { day, actions } = parseFloorXml(xml);
  assert.deepEqual(day, { legislative_day: "2026-12-16", congress: 119, session: 2, finished: true, next_convenes: "2026-12-17T14:00:00.000Z" });
  assert.equal(actions.length, 5);
  const veto = actions[0];
  assert.equal(veto.action_at, "2026-12-17T04:38:42.000Z");
  assert.deepEqual([veto.bill_type, veto.bill_number, veto.bill_congress], ["hr", 185, 119]);
  assert.match(veto.description, /^The Chair announced that the objections of the President to H\.R\. 185 would be spread/);
  assert.equal(actions[3].vote_roll, 379);
  assert.equal(actions[1].bill_type, "hjres");
});

test("milestones: veto, House passage, Senate passage from the message; not concurrence or the override", () => {
  const m = floorMilestones(parseFloorXml(xml).actions);
  const key = (x) => `${x.bill_type}${x.bill_number}:${x.field}:${x.date}`;
  assert.deepEqual(m.map(key).sort(), [
    "hjres228:passed_house_date:2026-12-16",
    "hr185:vetoed_date:2026-12-16",
    "hr6207:passed_senate_date:2026-12-16", "hr8195:passed_senate_date:2026-12-16",
    "s2511:passed_senate_date:2026-12-16", "s6019:passed_senate_date:2026-12-16", "s855:passed_senate_date:2026-12-16",
    "sjres222:passed_senate_date:2026-12-16",
  ].sort());
});

test("bill labels as the Clerk prints them", () => {
  assert.deepEqual(parseBillLabel("H. Res. 1704"), { bill_type: "hres", number: 1704 });
  assert.deepEqual(parseBillLabel("S. Con. Res. 5"), { bill_type: "sconres", number: 5 });
  assert.equal(parseBillLabel("Special order"), null);
});
