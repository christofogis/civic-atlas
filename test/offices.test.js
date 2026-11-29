import { test } from "node:test";
import assert from "node:assert/strict";
import { OFFICES, LEGISLATURES, LEVEL_ROWS, legislatureSite, officeFor, officeInfo, officeKey, officialsByOffice } from "../src/lib/offices.js";

const bilingual = (pair) => Array.isArray(pair) && pair.length === 2 && pair.every((s) => typeof s === "string" && s.trim().length > 0);
const FIELDS = ["title", "line", "count", "term", "chosen", "decides"];

test("cards' office data maps to the right entry", () => {
  const cases = [
    [{ chamber: "senate", state: "CA" }, "us_senator"],
    [{ chamber: "house", state: "CA", district: 45 }, "us_representative"],
    [{ chamber: "house", state: "WY", district: 0 }, "us_representative"],
    [{ chamber: "house", state: "DC", district: 0 }, "delegate"],
    [{ chamber: "house", state: "GU", district: 0 }, "delegate"],
    [{ chamber: "house", state: "PR", district: 0 }, "resident_commissioner"],
    [{ type: "prez" }, "president"], [{ type: "viceprez" }, "vice_president"],
    [{ type: "upper", district: "36" }, "state_senator"], [{ type: "lower", district: "72" }, "state_rep"],
    [{ type: "legislature", district: "5" }, "state_legislator"],
    [{ type: "governor" }, "governor"], [{ type: "lt_governor" }, "lt_governor"],
    [{ type: "attorney general" }, "attorney_general"], [{ type: "secretary of state" }, "secretary_of_state"],
    [{ type: "treasurer" }, "treasurer"],
    // California statewide offices from ca-statewide.json, the BOE seat, and Orange County offices.
    [{ office: "treasurer" }, "treasurer"], [{ office: "controller" }, "controller"],
    [{ office: "insurance_commissioner" }, "insurance_commissioner"], [{ office: "superintendent" }, "superintendent"],
    [{ boe: true }, "boe_member"], [{ supervisor: true }, "supervisor"], [{ council: true }, "council"],
    [{ office: "sheriff_coroner" }, "sheriff_coroner"], [{ office: "district_attorney" }, "district_attorney"],
    [{ office: "assessor" }, "assessor"], [{ office: "auditor_controller" }, "auditor_controller"],
    [{ office: "clerk_recorder" }, "clerk_recorder"], [{ office: "treasurer_tax_collector" }, "treasurer_tax_collector"],
  ];
  for (const [o, key] of cases) assert.equal(officeKey(o), key, JSON.stringify(o));
  // Offices with no entry get no line, rather than a wrong one.
  for (const o of [{ type: "mayor" }, { type: "chief election officer" }, { type: "auditor" }, { office: "unknown" }, {}, null]) assert.equal(officeKey(o), null);
});

test("every entry has a source URL and bilingual labels, generic and specific", () => {
  for (const [key, e] of Object.entries(OFFICES)) {
    const variants = [e, e.ca, ...Object.values(e.cities ?? {})].filter(Boolean);
    for (const v of variants) {
      for (const f of FIELDS) if (v[f] != null) assert.ok(bilingual(v[f]), `${key}.${f}`);
      for (const s of v.sources ?? []) {
        assert.match(s.url, /^https:\/\/[^\s]+$/, `${key} source url`);
        assert.ok(bilingual(s.label), `${key} source label`);
      }
    }
    assert.ok(bilingual(e.title) && bilingual(e.line), key);
    // As resolved for California, for another state, and for a city: at least one source.
    for (const place of [{ state: "CA" }, { state: "TX" }, { state: "CA", city: "los-alamitos" }, { state: "NY" }]) {
      const r = officeInfo(key, place);
      assert.ok(r.sources.length > 0, `${key} in ${JSON.stringify(place)} has no source`);
      for (const s of r.sources) assert.ok(s.url.startsWith("https://") && bilingual(s.label), key);
    }
  }
});

test("California specifics only for California; other states get generic wording and their legislature", () => {
  const ca = officeInfo("state_senator", { state: "CA" });
  assert.equal(ca.count[0], "40");
  assert.match(ca.term[0], /12 years.*Proposition 28, 2012/);
  const tx = officeInfo("state_senator", { state: "TX" });
  assert.equal(tx.generic, true);
  assert.doesNotMatch(tx.line[0] + tx.term[0] + tx.count[0], /\d/);
  assert.equal(tx.sources[0].url, LEGISLATURES.TX);
  assert.equal(officeInfo("state_rep", { state: "CA" }).title[0], "Assembly member");
  assert.equal(officeInfo("state_rep", { state: "OH" }).title[0], "State representative");
  // Federal entries don't change by state.
  assert.deepEqual(officeInfo("us_senator", { state: "CA" }), officeInfo("us_senator", { state: "TX" }));
  // Los Alamitos specifics only for Los Alamitos.
  assert.match(officeInfo("council", { city: "los-alamitos" }).term[0], /4 years/);
  assert.equal(officeInfo("council", { city: "anaheim" }).term, undefined);
  assert.equal(officeFor({ chamber: "senate", state: "CA" }).key, "us_senator");
  assert.equal(officeFor({ type: "mayor" }), null);
  for (const st of Object.keys(LEGISLATURES)) assert.ok(legislatureSite(st)?.url.startsWith("https://"), st);
  for (const keys of Object.values(LEVEL_ROWS)) for (const k of keys) assert.ok(OFFICES[k], k);
});

test("no judging words in the office texts", () => {
  const words = /\b(important|powerful|most|key|crucial|extreme|best|worst|only one who matters)\b/i;
  for (const [key, e] of Object.entries(OFFICES)) {
    for (const v of [e, e.ca, ...Object.values(e.cities ?? {})].filter(Boolean)) {
      for (const f of FIELDS) if (v[f]) assert.doesNotMatch(v[f][0], words, `${key}.${f}`);
    }
  }
});

test("a remembered lookup's officials go to their rows; updating seats are left out", () => {
  const result = {
    state: "CA",
    officials: [
      { chamber: "senate", state: "CA", bioguide_id: "A1", name: "Senator A", party: "Democrat" },
      { chamber: "house", state: "CA", district: 45, bioguide_id: "B1", name: "Rep B", party: "Republican" },
      { chamber: "house", state: "CA", district: 46, bioguide_id: "C1", name: "Old", seat_status: "pending_update" },
    ],
    state_officials: [{ type: "upper", district: "36", id: "p1", name: "State Sen", party: "Republican" }, { type: "lower", district: "72", updating: true }],
    local: { covered: true, id: "ca-orange", supervisor_district: 2, city: { id: "los-alamitos", council_district: 1 } },
  };
  const local = {
    supervisors: [{ district: 2, name: "Sup Two", term_end: "2029-01-01" }],
    officers: [{ office: "assessor", name: "Assessor X" }],
    cities: [{ id: "los-alamitos", members: [{ district: 1, name: "Council One" }] }],
  };
  const m = officialsByOffice(result, local, "2026-11-28");
  assert.deepEqual(m.us_senator.map((p) => p.name), ["Senator A"]);
  assert.deepEqual(m.us_representative.map((p) => p.name), ["Rep B"]);
  assert.deepEqual(m.state_senator.map((p) => p.name), ["State Sen"]);
  assert.equal(m.state_rep, undefined);
  assert.equal(m.supervisor[0].name, "Sup Two");
  assert.equal(m.assessor[0].name, "Assessor X");
  assert.equal(m.council[0].name, "Council One");
  // After the supervisor's term ends with no newer record, the row doesn't name the old holder.
  assert.equal(officialsByOffice(result, local, "2029-02-01").supervisor, undefined);
});
