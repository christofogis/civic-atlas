import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loadCurrentPick, storyPath, weekSpan, tierText } from "../lib/weeklyBill.js";
import { fetchPlainSummaries, plainKey } from "../lib/plainSummaries.js";
import { billTrack, trackShort } from "../../lib/billTrack.js";
import { billLabel, date } from "../lib/format.js";
import { getLang, tr } from "../lib/lang.js";
import { billName } from "../../lib/billTitles.js";
import HomeHookResult from "./HomeHookResult.jsx";
import { BillHead } from "./BillStatusPill.jsx";
import { useBillStatuses, statusKey } from "../lib/useBillStatuses.js";

// The home page's one hook: this week's bill, asked before told. The visitor says Yes or No (kept
// only on this page, never sent or saved); the answer then shows the recorded result, how the
// visitor's remembered members voted, and where the bill stands, each with its link. The bill is
// picked by the fixed rule in lib/weeklyBill.js, the same for every week and party. The quiz is
// the button under it.
export default function HomeWeeklyBill() {
  const [s, setS] = useState(null);
  const [answer, setAnswer] = useState(null);
  const stats = useBillStatuses(s?.pick?.bill ? [s.pick.bill] : []);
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

  const quiz = (
    <p className="hook-quiz">
      <Link to="/quiz" className="button-secondary big">{tr("Take the quiz: do you vote like your representatives?", "Haga el cuestionario: ¿vota como sus representantes?")}</Link>
    </p>
  );
  const title = tr("This week's bill: would you have voted Yes or No?", "El proyecto de la semana: ¿habría votado Sí o No?");
  if (s?.error || (s && !s.pick)) return <section className="weekly-card" aria-labelledby="weekly-card-h"><h2 id="weekly-card-h">{tr("Do you vote like your representatives?", "¿Vota usted como sus representantes?")}</h2>{quiz}</section>;
  if (!s) return <section className="weekly-card" aria-busy="true"><h2>{title}</h2><p className="note">{tr("Loading…", "Cargando…")}</p></section>;

  const b = s.pick.bill;
  const stands = trackShort(billTrack(b), date);
  const es = getLang() === "es";
  const lead = s.plain ? (es ? s.plain.lead_es : s.plain.lead_en) : null;
  const label = { yes: tr("Yes", "Sí"), no: tr("No", "No"), unsure: tr("Not sure", "No estoy seguro") };
  return (
    <section className="weekly-card" aria-labelledby="weekly-card-h">
      <h2 id="weekly-card-h">{title}</h2>
      <BillHead status={stats.get(statusKey(b))} className="weekly-title"><span lang="en">{billName(b)}</span> <span className="note">{billLabel(b)}</span></BillHead>
      {lead && (
        <p className="weekly-lead">
          <Link to="/methods#bill-summaries" className="ai-tag" aria-label={tr("AI summary: how it's made", "Resumen por IA: cómo se hace")}>{tr("AI", "IA")}</Link>{" "}
          <span lang={es ? "es" : "en"}>{lead}</span>
        </p>
      )}
      {!answer ? (
        <>
          <div className="quiz-buttons hook-buttons" role="group" aria-label={tr("Your vote", "Su voto")}>
            <button type="button" onClick={() => setAnswer("yes")}>{label.yes}</button>
            <button type="button" onClick={() => setAnswer("no")}>{label.no}</button>
            <button type="button" onClick={() => setAnswer("unsure")}>{label.unsure}</button>
          </div>
          <p className="note">
            {tr("Your answer stays on this page; it isn't sent or saved. ", "Su respuesta se queda en esta página; no se envía ni se guarda. ")}
            <button type="button" className="link" onClick={() => setAnswer("skip")}>{tr("Skip to the result", "Ir al resultado")}</button>
          </p>
        </>
      ) : (
        <div className="hook-result" aria-live="polite">
          {answer !== "skip" && <p>{tr("Your answer", "Su respuesta")}: <strong>{label[answer]}</strong> <button type="button" className="link" onClick={() => setAnswer(null)}>{tr("change", "cambiar")}</button></p>}
          <HomeHookResult voteId={s.pick.vote_id} />
          <p>{tr(`From the week of ${weekSpan(s.week)}: it ${tierText(s.pick)}.`, `De la semana del ${weekSpan(s.week)}: ${tierText(s.pick)}.`)} {tr("Where it stands", "En qué etapa está")}: {tr(stands.en, stands.es)}</p>
          <p><Link to={storyPath(b)} className="weekly-read tile-cover">{tr("Read the whole story of this bill", "Lea la historia completa de este proyecto")}</Link></p>
        </div>
      )}
      {quiz}
    </section>
  );
}
