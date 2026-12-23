import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { date } from "../../lib/format.js";
import { tr } from "../../lib/lang.js";

// Key dates (Chris, Dec 23, 2026; web design review): the next four federal dates fixed by the
// Constitution, a statute or an enacted law, in date order, from public/data/key-dates.json. A fixed rule,
// no picks; absolute dates with the year, no countdowns or urgency color. Each row opens its record and
// cites its source.
const SHOWN = 4;
export default function KeyDates() {
  const [d, setD] = useState(null);
  useEffect(() => { fetch("/data/key-dates.json").then((r) => (r.ok ? r.json() : null)).then(setD, () => setD(null)); }, []);
  if (!d) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
  const next = d.dates.filter((x) => x.date >= today).sort((a, z) => a.date.localeCompare(z.date)).slice(0, SHOWN);
  if (!next.length) return null;
  return (
    <section className="key-dates" aria-labelledby="key-dates-h">
      <h2 id="key-dates-h">{tr("Key dates", "Fechas clave")}</h2>
      <ul className="plain">
        {next.map((x) => (
          <li key={x.date + x.en}>
            <span className="kd-date">{date(x.date)}{x.time_en ? `, ${tr(x.time_en, x.time_es)}` : ""}</span>
            <Link to={x.to} className="kd-what">{tr(x.en, x.es)}</Link>
            <a className="kd-src" href={x.url} rel="noopener">{tr(x.source_en, x.source_es)}</a>
          </li>
        ))}
      </ul>
      <p className="kd-rule">{tr("Dates set by the Constitution or by law. Floor schedules are in the timeline below.", "Fechas fijadas por la Constitución o por ley. Los calendarios del pleno están en la cronología de abajo.")}</p>
    </section>
  );
}
