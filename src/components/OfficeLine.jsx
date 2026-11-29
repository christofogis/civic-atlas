import { Link } from "react-router-dom";
import { usePop } from "./Explain.jsx";
import { useLang } from "../lib/i18n.jsx";
import { officeFor } from "../lib/offices.js";

// The longer version of an office's explanation: how many, term, how chosen, what it decides, and
// the sources it was checked against. Fields no checked source states are left out.
export function OfficeFacts({ entry, sources = true }) {
  const { t } = useLang();
  const rows = [
    ["count", t("How many", "Cuántos")], ["term", t("Term", "Período")],
    ["chosen", t("Chosen by", "Elegido por")], ["decides", t("What they decide", "Qué deciden")],
  ].filter(([k]) => entry[k]);
  return (
    <>
      {rows.length > 0 && (
        <dl className="office-facts">
          {rows.map(([k, label]) => <div key={k}><dt>{label}</dt><dd>{t(...entry[k])}</dd></div>)}
        </dl>
      )}
      {entry.generic && <span className="fine">{entry.level === "city"
        ? t("Details differ by city; the city's own website has its council's rules.", "Los detalles varían según la ciudad; el sitio web de la ciudad tiene las reglas de su concejo.")
        : t("Numbers and terms differ by state and aren't checked here for this state.", "Las cifras y los períodos varían según el estado y aquí no se han verificado para este estado.")}</span>}
      {sources && entry.sources.length > 0 && (
        <span className="office-sources">{t("Sources: ", "Fuentes: ")}
          {entry.sources.map((s, i) => <span key={s.url}>{i ? "; " : ""}<a href={s.url} rel="noopener">{t(...s.label)}</a></span>)}
        </span>
      )}
    </>
  );
}

// One plain line saying what the office does, with an (i) for the longer version.
// o: the official as the card has it (see officeKey); place: { state, city } for local specifics.
export default function OfficeLine({ o, place, entry: given, className = "office-what" }) {
  const { t } = useLang();
  const [open, setOpen, ref, trigger, close] = usePop();
  const entry = given ?? officeFor(o, place);
  if (!entry) return null;
  const title = t(...entry.title);
  return (
    <div className={className}>
      {t(...entry.line)}
      <span className="explain" ref={ref}>
        <button type="button" ref={trigger} className="explain-i" aria-expanded={open}
          aria-label={t(`More about the office of ${title}`, `Más sobre el cargo de ${title}`)} onClick={() => setOpen(!open)}>
          <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.3" /><circle cx="8" cy="4.9" r="0.95" fill="currentColor" /><rect x="7.25" y="6.9" width="1.5" height="4.8" rx="0.7" fill="currentColor" /></svg>
        </button>
        {open && (
          <div className="explain-pop office-pop">
            <strong>{title}</strong>
            <OfficeFacts entry={entry} />
            <Link to="/who-does-what" className="fine">{t("Who does what: all offices compared", "Quién hace qué: todos los cargos comparados")}</Link>
            <button type="button" className="explain-close" aria-label={t("Close", "Cerrar")} onClick={close}>×</button>
          </div>
        )}
      </span>
    </div>
  );
}
