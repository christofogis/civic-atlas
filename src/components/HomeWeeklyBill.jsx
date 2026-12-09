import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loadCurrentPick, storyPath, weekSpan, tierText } from "../lib/weeklyBill.js";
import { fetchPlainSummaries, plainKey } from "../lib/plainSummaries.js";
import { billTrack, trackShort } from "../../lib/billTrack.js";
import { billLabel, date } from "../lib/format.js";
import { getLang, tr } from "../lib/lang.js";
import { billName } from "../../lib/billTitles.js";

// "This week's bill" on the home page: the current pick (lib/weeklyBill.js), its one-line AI
// summary if one is published (labeled), where it stands, and the way into the story.
export default function HomeWeeklyBill() {
  const [s, setS] = useState(null);
  useEffect(() => {
    let live = true;
    loadCurrentPick()
      .then(async (r) => {
        const pick = r.current?.pick ?? null;
        const plain = pick ? await fetchPlainSummaries([pick.bill]).catch(() => new Map()) : new Map();
        if (live) setS({ week: r.current?.week, pick, plain: pick ? plain.get(plainKey(pick.bill.congress, pick.bill.bill_type, pick.bill.number)) : null });
      })
      .catch(() => live && setS({ error: true }));
    return () => { live = false; };
  }, []);

  if (s?.error || (s && !s.pick)) return null;   // nothing to show: the rest of the page stands alone
  if (!s) return <section className="weekly-card" aria-busy="true"><h2>{tr("This week's bill", "El proyecto de la semana")}</h2><p className="fine">{tr("Loading…", "Cargando…")}</p></section>;
  const b = s.pick.bill;
  const stands = trackShort(billTrack(b), date);
  const es = getLang() === "es";
  const lead = s.plain ? (es ? s.plain.lead_es : s.plain.lead_en) : null;
  return (
    <section className="weekly-card" aria-labelledby="weekly-card-h">
      <h2 id="weekly-card-h">{tr("This week's bill", "El proyecto de la semana")}</h2>
      <p className="fine">{tr(`From the week of ${weekSpan(s.week)}: it ${tierText(s.pick)}.`, `De la semana del ${weekSpan(s.week)}: ${tierText(s.pick)}.`)}</p>
      <p className="weekly-title"><span lang="en">{billName(b)}</span> <span className="fine">{billLabel(b)}</span></p>
      {lead && (
        <p className="weekly-lead">
          <Link to="/methods#bill-summaries" className="ai-tag" aria-label={tr("AI summary: how it's made", "Resumen por IA: cómo se hace")}>{tr("AI", "IA")}</Link>{" "}
          <span lang={es ? "es" : "en"}>{lead}</span>
        </p>
      )}
      <p className="fine">{tr("Where it stands", "En qué etapa está")}: {tr(stands.en, stands.es)}</p>
      <p className="weekly-actions">
        <Link to={storyPath(b)} className="weekly-read">{tr("Read the story", "Lea la historia")}</Link>
        <span className="fine">{tr("Then say how you would have voted, before you see the result.", "Luego diga cómo habría votado, antes de ver el resultado.")}</span>
      </p>
    </section>
  );
}
