import { test } from "node:test";
import assert from "node:assert/strict";
import { committeeAction, committeeActionText, reportedCount } from "../lib/committeeAction.js";

test("the furthest step the committee took wins, whatever the order or case", () => {
  assert.equal(committeeAction(["Reported By", "Markup By", "Referred To"]), "reported");
  assert.equal(committeeAction(["Referred to", "Reported by"]), "reported");
  assert.equal(committeeAction(["Reported Original Measure"]), "reported");
  assert.equal(committeeAction(["Discharged From", "Referred To"]), "discharged");
  assert.equal(committeeAction(["Discharged from", "Markup By", "Referred To"]), "discharged");
  assert.equal(committeeAction(["Hearings By (full committee)", "Referred To"]), "considered");
  assert.equal(committeeAction(["Markup by"]), "considered");
  assert.equal(committeeAction(["Bills of Interest - Exchange of Letters", "Referred To"]), "letters");
  assert.equal(committeeAction(["Referred To"]), "referred");
  assert.equal(committeeAction(["Re-Referred to"]), "referred");
});

test("nothing readable gives no line rather than a guess", () => {
  assert.equal(committeeAction(["Unknown"]), null);
  assert.equal(committeeAction([]), null);
  assert.equal(committeeAction(null), null);
  assert.equal(committeeActionText(["Unknown"]), null);
});

test("text in both languages, and the reported count over every row", () => {
  assert.equal(committeeActionText(["Reported By"]), "Reported by this committee");
  assert.equal(committeeActionText(["Reported By"], "es"), "Informado por este comité");
  assert.equal(reportedCount([{ activities: ["Reported By"] }, { activities: ["Referred To"] }, { activities: null }]), 1);
});

test("short form for the bill page", () => {
  assert.equal(committeeActionText(["Reported By"], "en", { short: true }), "reported it");
  assert.equal(committeeActionText(["Discharged from"], "es", { short: true }), "sacado del comité sin su informe");
});
