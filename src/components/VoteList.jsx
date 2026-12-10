import { useState } from "react";
import { Link } from "react-router-dom";
import { date } from "../lib/format.js";
import { votePath } from "../lib/votePaths.js";
import { tr } from "../lib/lang.js";
import { shortQuestion, resultWord, voteTally } from "../lib/voteMeaning.js";
import { VoteMeaning, KindLabel } from "./Explain.jsx";
import { VoteQuestion } from "./Terms.jsx";
import VoteResult from "./VoteResult.jsx";
import VoteBreakdown from "./VoteBreakdown.jsx";
import { amendmentParts, useAmendmentDetails } from "../lib/amendments.js";

// A list of roll-call votes, one line each: date, chamber, the question in a few words, and the
// result as recorded with its tally once ("Passed 354–66"). Tapping a line opens it in place: the plain
// sentence on what a Yes vote was for, the Clerk's (or Senate's) own wording with the link to the
// official record, anything the page adds (`detail`), and how every member voted (loaded only then).
// Same layout for every vote, party and chamber. `position(v)` adds a member's own recorded position
// to the line (member pages); `extra(v)` adds a second line under the question (a bill link). Every
// line ends with a link to that vote's own page (pages/Vote.jsx).
export default function VoteList({ votes, position, positionLabel, extra, detail, showMine = true }) {
  const [open, setOpen] = useState(null);
  const amendment = useAmendmentDetails(votes);
  const chamber = (v) => (v.chamber === "house" ? tr("House", "Cámara") : tr("Senate", "Senado"));
  return (
    <ul className="vote-list">
      {votes.map((v) => {
        const isOpen = open === v.vote_id;
        const tally = voteTally(v);
        return (
          <li key={v.vote_id} className={isOpen ? "open" : ""}>
            <button type="button" className={`vote-row${position ? " has-pos" : ""}`} aria-expanded={isOpen} aria-controls={`vd-${v.vote_id}`} onClick={() => setOpen(isOpen ? null : v.vote_id)}>
              <span className="vr-date">{date(v.voted_at)}</span>
              <span className="vr-chamber">{chamber(v)}</span>
              <span className="vr-q" lang="en">{shortQuestion(v)}</span>
              {position && <span className="vr-pos"><span className="vr-label">{positionLabel ?? tr("Vote", "Voto")}: </span>{position(v)}</span>}
              <span className="vr-result"><strong lang="en">{resultWord(v)}</strong>{tally && <> <span className="vr-tally">{tally}</span></>}</span>
              <span className="vr-caret" aria-hidden="true" />
            </button>
            {amendmentParts(amendment(v.vote_id)) && (
              <div className="vote-extra fine">{tr("Amendment details as printed by the clerk: ", "Detalles de la enmienda tal como los imprime el secretario: ")}<span lang="en">{amendmentParts(amendment(v.vote_id)).join(" · ")}</span></div>
            )}
            <div className="vote-extra fine">{extra && <>{extra(v)} · </>}<Link to={votePath(v)}>{tr("Vote page", "Página de la votación")}</Link></div>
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
  );
}
