import { Link } from "react-router-dom";
import { textChanged } from "../../lib/textChanged.js";
import { congressBillUrl } from "../../lib/billExtras.js";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { votePath } from "../lib/votePaths.js";
import { useAmended, changedAfter } from "../lib/earlierText.js";

// One line when the other chamber changed a bill's text (#53), so a title from the earlier version isn't
// read as what was voted on. Says only that the text changed, with the vote that shows it and the
// official text versions; never what the new text does.
export default function TextChangedNote({ bill, votes, compact = false }) {
  const c = textChanged(bill, votes);
  if (!c) return null;
  const v = (votes ?? []).find((x) => x.vote_id === c.vote_id);
  const ch = c.chamber === "house" ? tr("The House", "La Cámara") : tr("The Senate", "El Senado");
  const texts = `${congressBillUrl(bill.congress, bill.bill_type, bill.number)}/text`;
  return (
    <p className="notice text-changed">
      {c.date ? tr(`${ch} changed this bill's text on ${date(c.date)}.`, `${ch} cambió el texto de este proyecto el ${date(c.date)}.`)
        : tr(`${ch} changed this bill's text before the final vote.`, `${ch} cambió el texto de este proyecto antes de la votación final.`)}
      {" "}{tr("The title shown may be from an earlier version.", "El título que se muestra puede ser de una versión anterior.")}
      {!compact && <>{" "}{v && <><Link to={votePath(v)}>{tr("The vote", "La votación")}</Link> · </>}<a href={texts}>{tr("All text versions (Congress.gov)", "Todas las versiones del texto (Congress.gov, en inglés)")}</a></>}
    </p>
  );
}

// The same fact on a single vote row (VoteList, a member's Record by date, Votes search), read from that
// row's own clerk wording, as the home timeline does: a concurrence vote or the other chamber passing the
// bill "as amended". Same words as the home timeline; nothing about what the new text does.
export function TextChangedLine({ v, as: Tag = "div", className = "vote-extra fine" }) {
  const later = changedAfter(v, useAmended());
  if (later) return (
    <Tag className={`${className} text-changed-line`}>
      {later.chamber === "senate" ? tr(`This vote was on an earlier text. The Senate changed the bill on ${date(later.date)}.`, `Esta votación fue sobre un texto anterior. El Senado cambió el proyecto el ${date(later.date)}.`)
        : tr(`This vote was on an earlier text. The House changed the bill on ${date(later.date)}.`, `Esta votación fue sobre un texto anterior. La Cámara cambió el proyecto el ${date(later.date)}.`)}
    </Tag>
  );
  const c = v?.bill_type ? textChanged({ bill_type: v.bill_type }, [v]) : null;
  if (!c) return null;
  return (
    <Tag className={`${className} text-changed-line`}>
      {c.chamber === "house"
        ? tr("The House changed this bill's text; the title may be from an earlier version.", "La Cámara cambió el texto de este proyecto; el título puede ser de una versión anterior.")
        : tr("The Senate changed this bill's text; the title may be from an earlier version.", "El Senado cambió el texto de este proyecto; el título puede ser de una versión anterior.")}
    </Tag>
  );
}
