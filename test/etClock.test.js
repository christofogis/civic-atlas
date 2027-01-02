import test from "node:test";
import assert from "node:assert/strict";
import { setCurrentLang } from "../src/lib/lang.js";
import { clockText, esClock, etClockOf } from "../src/lib/etClock.js";

const plain = (s) => s.replace(/[\u00a0\u202f]/g, " ");
test("clock times: one Spanish form from every source, English as printed", () => {
  setCurrentLang("es");
  assert.equal(etClockOf("2027-01-03T16:00:00Z"), "11:00\u00a0a.\u00a0m.");
  assert.equal(clockText("11:45 AM"), "11:45\u00a0a.\u00a0m.");
  assert.equal(esClock("7:48 p.m. EST"), "7:48\u00a0p.\u00a0m. EST");
  assert.equal(clockText("TBA"), "TBA");
  assert.equal(clockText("14:00"), "2:00\u00a0p.\u00a0m.");
  setCurrentLang("en");
  assert.equal(plain(etClockOf("2027-01-03T16:00:00Z")), "11:00 AM");
  assert.equal(clockText("02:30 PM ET"), "2:30 PM");
  assert.equal(clockText("09:30"), "9:30 AM");
  assert.equal(clockText("00:15"), "12:15 AM");
  assert.equal(esClock("6:30 p.m."), "6:30 p.m.");
});
