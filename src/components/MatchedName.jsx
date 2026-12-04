import { tr } from "../lib/lang.js";
import { matchedName } from "../../lib/billTitles.js";

// The other name or acronym a search matched, under the bill's usual title.
export default function MatchedName({ b }) {
  const m = matchedName(b);
  if (!m) return null;
  return (
    <div className="fine">{tr("Matched: ", "Coincide con: ")}{m.title && <span lang="en">&ldquo;{m.title}&rdquo;</span>}
      {m.acronym && <>{m.title ? " " : ""}<span title={tr("Initials of an official short or popular title", "Iniciales de un título oficial corto o popular")}>{m.title ? `(${m.acronym})` : m.acronym}</span></>}</div>
  );
}
