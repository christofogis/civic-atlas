import { useState } from "react";
import { Link } from "react-router-dom";
import { date } from "../lib/format.js";
import { votePath } from "../lib/votePaths.js";
import { tr } from "../lib/lang.js";
import { useLang } from "../lib/i18n.jsx";
import { voteBill, usePlainSummaries } from "../lib/plainSummaries.js";
import { clerkWordNote } from "../lib/votePlain.js";
import { VoteMeaning, KindLabel } from "./Explain.jsx";
import { VoteQuestion } from "./Terms.jsx";
import VoteResult from "./VoteResult.jsx";
import VoteBreakdown from "./VoteBreakdown.jsx";
import { amendmentParts, useAmendmentDetails } from "../lib/amendments.js";
import BillLink from "./BillLink.jsx";
import { TextChangedLine } from "./TextChangedNote.jsx";
import { PositionChip, Topic, WhatVoted, ClerkQuestion, Outcome } from "./VoteLine.jsx";

// A list of roll-call votes. Each row leads with the answer (Chris, Dec 10, 2026): line 1 is the member's
// position in plain words ("Voted No"; left out where no member is named), a plain topic (the bill's AI
// plain-language lead when published, else its name) and the outcome with its tally ("Passed 51–43").
// Line 2, smaller: date, chamber, the clerk's question wording as printed, the bill number, the clerk's
// position word (Spanish pages: "en inglés: Nay"), anything the page adds (`extra`), and the vote's own page.
// Tapping line 1 opens: what a Yes vote was for (a fixed template, src/lib/voteMeaning.js), the clerk's
// wording and result with the official link, anything the page adds (`detail`), and how every member voted.
// Same layout for every vote, party and chamber.
//   below(v) -> a block under line 1 that stays in view (e.g. how the reader's own members voted).
//   positionOf(v) -> the member's recorded position word; position(v) -> a node, for lists that show something else.
export default function VoteList({ votes, positionOf, position, positionLabel, extra, detail, showMine = true, topicFrom, below }) {
  const [open, setOpen] = useState(null);
  const amendment = useAmendmentDetails(votes);
  const { lang } = useLang();
  const plain = usePlainSummaries(votes.map(voteBill).filter(Boolean));
  const chamber = (v) => (v.chamber === "house" ? tr("House", "Cámara") : tr("Senate", "Senado"));
  const hasPos = !!(positionOf || position);
  return (
    <>
    <ul className="vote-list">
      {votes.map((v) => {
        const isOpen = open === v.vote_id;
        const mine = positionOf?.(v);
        const ex = extra?.(v);
        return (
          <li key={v.vote_id} className={isOpen ? "open" : ""}>
            <button type="button" className={`vote-row${hasPos ? " has-pos" : ""}`} aria-expanded={isOpen} aria-controls={`vd-${v.vote_id}`} onClick={() => setOpen(isOpen ? null : v.vote_id)}>
              {hasPos && <span className="vr-pos">{positionOf ? <PositionChip position={mine} /> : <><span className="vr-label">{positionLabel ?? tr("Vote", "Voto")}: </span>{position(v)}</>}</span>}
              <span className="vr-topic"><Topic v={v} plain={plain} topicFrom={topicFrom} /><WhatVoted v={v} topicFrom={topicFrom} /></span>
              <Outcome v={v} />
              <span className="vr-caret" aria-hidden="true" />
            </button>
            {below?.(v)}
            {!topicFrom && <TextChangedLine v={v} />}
            {amendmentParts(amendment(v.vote_id)) && (
              <div className="vote-extra fine">{tr("Amendment details as printed by the clerk: ", "Detalles de la enmienda tal como los imprime el secretario: ")}<span lang="en">{amendmentParts(amendment(v.vote_id)).join(" · ")}</span></div>
            )}
            <div className="vote-extra fine">
              {date(v.voted_at)} · {chamber(v)} · <ClerkQuestion v={v} />
              {v.bill_type && <> · <BillLink b={{ congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number }} /></>}
              {mine && <> · {clerkWordNote(mine, lang)}</>}
              {ex && <> · {ex}</>}
              {" · "}<Link to={votePath(v)}>{tr("Vote page", "Página de la votación")}</Link>
            </div>
            {isOpen && (
              <div className="vote-detail" id={`vd-${v.vote_id}`}>
                <VoteMeaning v={v} />
                <p className="vote-clerk"><KindLabel v={v} /> <VoteQuestion v={v} /> · <VoteResult v={v} /></p>
                {detail && detail(v)}
                <VoteBreakdown voteId={v.vote_id} showMine={showMine} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
    {plain.size > 0 && !topicFrom && (
      <p className="fine">{tr("Lines marked AI are a plain-language summary of the bill, written by an AI from the official summary. ", "Las líneas marcadas IA son un resumen en lenguaje sencillo del proyecto, escrito por una IA a partir del resumen oficial. ")}<Link to="/methods#bill-summaries">{tr("How it's made", "Cómo se hace")}</Link></p>
    )}
    </>
  );
}
