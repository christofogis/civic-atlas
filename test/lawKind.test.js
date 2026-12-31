import { test } from "node:test";
import assert from "node:assert/strict";
import { isNaming, lawGroup } from "../lib/lawKind.js";

test("titles that only name, mint or appoint", () => {
  for (const title of ["To designate the facility of the United States Postal Service located at 80 Prospect Street", "To name the Department of Veterans Affairs clinic in Newton",
    "A bill to redesignate a playground in the New River Gorge National Park", "25th Anniversary of 9/11 Commemorative Coin Act",
    "Providing for the appointment of Rachel Brand as a citizen regent of the Board of Regents of the Smithsonian Institution."]) assert.equal(isNaming({ title }), true, title);
  for (const title of ["Route 66 National Historic Trail Designation Act", "To amend the Aamodt Litigation Settlement Act", "Youth Poisoning Protection Act",
    "To designate the site as an affiliated area of the National Park System"]) assert.equal(isNaming({ title }), false, title);
});
test("groups", () => {
  assert.equal(lawGroup({ title: "GOOD Act" }, true), "recorded");
  assert.equal(lawGroup({ title: "GOOD Act" }, false), "unrecorded");
  assert.equal(lawGroup({ title: "To designate the facility" }, true), "naming");
});
