import { Link } from "react-router-dom";
import { textChanged } from "../../lib/textChanged.js";
import { congressBillUrl } from "../../lib/billExtras.js";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { votePath } from "../lib/votePaths.js";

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
