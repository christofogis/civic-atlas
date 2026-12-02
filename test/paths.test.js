import { test } from "node:test";
import assert from "node:assert/strict";
import { memberPath, memberVotesPath, billPath, billsPath, committeePath, parentCommitteePath, topicPath, areaPath, hearingPath, statePersonPath, mapPath, comparePath, storyPath, membersPath } from "../src/lib/paths.js";

test("member and bill paths", () => {
  assert.equal(memberPath("S000033"), "/member/S000033");
  assert.equal(memberPath("S000033", "votes"), "/member/S000033#votes");
  assert.equal(memberVotesPath("S000033", { issue: "health", bill_congress: 119 }), "/member/S000033/votes?issue=health&bill_congress=119");
  assert.equal(billPath({ congress: 119, bill_type: "hr", number: 1 }), "/bill/119/hr/1");
  assert.equal(billPath({ congress: 119, type: "sjres", number: 7 }), "/bill/119/sjres/7");
  assert.equal(billsPath({ congress: 119, sponsor: "S000033" }), "/bills?congress=119&sponsor=S000033");
  assert.equal(billsPath(), "/bills");
});

test("committee paths keep a subcommittee's own page, or go to the parent", () => {
  assert.equal(committeePath("HSAP"), "/committee/HSAP");
  assert.equal(committeePath("HSAP15"), "/committee/HSAP15");
  assert.equal(parentCommitteePath("HSAP15"), "/committee/HSAP");
  assert.equal(parentCommitteePath("HSAP"), "/committee/HSAP");
});

test("topic, hearing, map and compare paths", () => {
  assert.equal(topicPath("health", 119), "/topic/health?congress=119");
  assert.equal(topicPath("health"), "/topic/health");
  assert.equal(areaPath("Armed Forces and National Security", 119), "/topic/armed-forces-and-national-security?congress=119");
  assert.equal(hearingPath(118456), "/hearing/118456");
  assert.equal(mapPath("CA", 0), "/map?state=CA&district=0");
  assert.equal(mapPath("CA"), "/map?state=CA");
  assert.equal(membersPath({ state: "TX", chamber: "senate" }), "/members?state=TX&chamber=senate");
  assert.equal(comparePath("A000001"), "/compare?a=A000001");
  assert.equal(storyPath({ congress: 119, bill_type: "s", number: 5 }), "/bill-of-the-week/119/s/5");
});

test("state official paths drop the Open States prefix", () => {
  assert.equal(statePersonPath("ocd-person/abc-123"), "/state/person/abc-123");
  assert.equal(statePersonPath("abc-123"), "/state/person/abc-123");
});

import { matchMeetings } from "../src/lib/meetingMatch.js";

test("scheduled events match meeting records by House ID, or by committee and day when that is unambiguous", () => {
  const meetings = [
    { event_id: "118456", chamber: "house", meeting_at: "2026-12-02T15:00:00Z", committee_ids: ["HSAP"] },
    { event_id: "330001", chamber: "senate", meeting_at: "2026-12-02T15:00:00Z", committee_ids: ["SSFI"] },
    { event_id: "330002", chamber: "senate", meeting_at: "2026-12-03T15:00:00Z", committee_ids: ["SSEG"] },
    { event_id: "330003", chamber: "senate", meeting_at: "2026-12-03T19:00:00Z", committee_ids: ["SSEG01"] },
  ];
  const events = [
    { event_id: "house-meeting-118456", chamber: "house", committee_id: "HSAP", event_date: "2026-12-02" },
    { event_id: "house-meeting-999", chamber: "house", committee_id: "HSAP", event_date: "2026-12-02" },
    { event_id: "senate-meeting-5", chamber: "senate", committee_id: "SSFI", event_date: "2026-12-02" },
    { event_id: "senate-meeting-6", chamber: "senate", committee_id: "SSEG", event_date: "2026-12-03" },
  ];
  const m = matchMeetings(events, meetings);
  assert.equal(m.get("house-meeting-118456"), "118456");
  assert.equal(m.has("house-meeting-999"), false);
  assert.equal(m.get("senate-meeting-5"), "330001");
  assert.equal(m.has("senate-meeting-6"), false);
});

import { supervisorAnchor, councilAnchor } from "../src/lib/paths.js";
test("county page anchors", () => {
  assert.equal(supervisorAnchor(3), "supervisor-3");
  assert.equal(councilAnchor("irvine", 2), "council-irvine-2");
});
