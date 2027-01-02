import { PlainLead } from "./PlainSummary.jsx";
import { useLang, tr } from "../lib/i18n.jsx";
import { useAmended, changedAfter } from "../lib/earlierText.js";
import { plainKey, voteBill } from "../lib/plainSummaries.js";
import { shortQuestion, questionLang } from "../lib/voteMeaning.js";
import { isFinal } from "../lib/voteKind.js";
import { groupQuestion } from "../../lib/groupQuestion.js";
import { positionPlain, positionKind, outcomeLine, clerkWordNote } from "../lib/votePlain.js";

// The pieces of a vote row's first line: the member's position in plain words, a plain topic, the outcome
// with its tally. Same pieces for every vote, member, party and chamber. The Clerk's own words stay on the
// second line (VoteList) and on the vote page.

// "Voted No" (bold). The Clerk's word is in the tooltip and on the second line.
export function PositionChip({ position }) {
  const { lang } = useLang();
  const text = positionPlain(position, lang);
  if (!text) return null;
  const k = positionKind(position);
  return <strong className={`vr-pos-word${k === "absent" ? " absent" : ""}`} title={clerkWordNote(position, lang)}>{text}</strong>;
}

// The topic: the bill's AI plain-language lead when one is published (with the AI marker), else the bill's
// name as published, else the plain wording of the question ("Confirm Jane Doe"). topicFrom="question"
// leads with the question instead (lists that are all about one bill).
// Vote rows are buttons or links, so the AI marker isn't a link here unless `linked` (rows that aren't).
export function Topic({ v, plain, topicFrom, linked = false }) {
  const bill = voteBill(v);
  // On an earlier text: the bill's current name and summary would be about something written later, so the
  // row shows the clerk's own words for what was voted on.
  const later = changedAfter(v, useAmended());
  const printed = v.chamber === "house" && v.description;
  if (later && !topicFrom) return <span lang={printed ? "en" : questionLang(v)}>{printed || shortQuestion(v) || v.question}</span>;
  const hasPlain = !topicFrom && bill && plain?.get(plainKey(bill.congress, bill.bill_type, bill.number));
  if (hasPlain) return <PlainLead map={plain} bill={bill} linked={linked} />;
  if (!topicFrom && v.bill_title) return <span lang="en">{v.bill_title}</span>;
  const q = shortQuestion(v);
  // Our wording is in the page's language; only the Clerk's own words are marked as English.
  return <span lang={questionLang(v)}>{q || v.question}</span>;
}

// What the question was, for votes that are not final passage: "End debate on whether to take up H.R. 2913".
// Left out where the topic already is the question: a vote with no bill, or a list led by the question.
export function WhatVoted({ v, topicFrom }) {
  if (isFinal(v) || topicFrom || !v.bill_type) return null;
  const q = shortQuestion(v);
  if (!q) return null;
  return <span className="vr-what">{tr("Question", "Pregunta")}: <span lang={questionLang(v)}>{q}</span></span>;
}

// The clerk's question as printed, for lists. A group nomination vote's long list of numbers is cut after the
// first and the rest counted (lib/groupQuestion.js); the vote page prints every one.
export function ClerkQuestion({ v }) {
  const g = groupQuestion(v.question);
  if (!g) return <span lang="en">{v.question}</span>;
  return <><span lang="en">{g.head}</span> {tr(`and ${g.more} more nominations`, `y ${g.more} nominaciones más`)}</>;
}

// "Passed 51–43" / "Failed 45–50"; Spanish "Aprobado 51–43".
export function Outcome({ v }) {
  const { lang } = useLang();
  const o = outcomeLine(v, lang);
  return <span className="vr-result"><strong lang={o.translated ? undefined : "en"}>{o.word}</strong>{o.tally && <> <span className="vr-tally">{o.tally}</span></>}{o.need && <span className="vr-need">{o.need}</span>}</span>;
}
