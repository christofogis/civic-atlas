import { test } from "node:test";
import assert from "node:assert/strict";
import { memberPath, memberVotesPath, billPath, billsPath, committeePath, topicPath, areaPath, hearingPath, statePersonPath, mapPath, comparePath, storyPath, membersPath } from "../src/lib/paths.js";

test("member and bill paths", () => {
  assert.equal(memberPath("S000033"), "/member/S000033");
  assert.equal(memberPath("S000033", "votes"), "/member/S000033#votes");
  assert.equal(memberVotesPath("S000033", { issue: "health", bill_congress: 119 }), "/member/S000033/votes?issue=health&bill_congress=119");
  assert.equal(billPath({ congress: 119, bill_type: "hr", number: 1 }), "/bill/119/hr/1");
  assert.equal(billPath({ congress: 119, type: "sjres", number: 7 }), "/bill/119/sjres/7");
  assert.equal(billsPath({ congress: 119, sponsor: "S000033" }), "/bills?congress=119&sponsor=S000033");
  assert.equal(billsPath(), "/bills");
});

test("committee paths send a subcommittee to its parent", () => {
  assert.equal(committeePath("HSAP"), "/committee/HSAP");
  assert.equal(committeePath("HSAP15"), "/committee/HSAP");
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
