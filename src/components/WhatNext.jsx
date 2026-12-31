import { Link } from "react-router-dom";
import { whatNext } from "../../lib/whatNext.js";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { votePath } from "../lib/votePaths.js";
import { voteUrl } from "../lib/voteUrl.js";
import { useLastChecked, checkedAt } from "../lib/lastChecked.js";
import { ifUnsigned, CRS_POCKET } from "../lib/deskText.js";

const CH = { house: { en: "House", es: "la Cámara", members: ["representatives", "representantes"] }, senate: { en: "Senate", es: "el Senado", members: ["senators", "senadores"] } };
const RULES = "https://constitution.congress.gov/constitution/article-1/";
const STATE = {
  done: ["Done", "Hecho"], failed: ["Fell short", "No alcanzó"], now: ["Next", "Siguiente"],
  later: ["Only if the step before succeeds", "Solo si el paso anterior se logra"], skipped: ["Won't happen", "No ocurrirá"],
  unknown: ["Not yet in the record", "Aún no está en el registro"],
};

// A recorded override vote, with the two-thirds count it needed.
function VoteLine({ v }) {
  if (!v) return null;
  const voting = (v.yea ?? 0) + (v.nay ?? 0);
  return (
    <p className="wn-vote">
      {tr(`Voted ${date(v.date)}: ${v.yea} yes, ${v.nay} no. Two-thirds of the ${voting} voting is ${v.needed}.`,
        `Votó el ${date(v.date)}: ${v.yea} sí, ${v.nay} no. Dos tercios de los ${voting} que votaron son ${v.needed}.`)}{" "}
      {v.vote_id && <Link to={votePath(v)}>{tr("How each member voted", "Cómo votó cada miembro")}</Link>}
      {v.source_url && <> · <a href={voteUrl(v.source_url)}>{tr("Roll call", "Votación")}</a></>}
    </p>
  );
}

// What can happen next for a bill sent to the President or vetoed, step by step, from the
// Constitution's rules (Art. I, § 7) and the recorded votes. lib/whatNext.js; /methods#what-next.
export default function WhatNext({ bill, votes }) {
  const checked = useLastChecked();
  const w = whatNext(bill, { votes });
  if (!w) return null;
  const o = CH[w.origin], x = CH[w.other];

  if (w.stage === "desk") {
    const waiting = w.steps[1].state === "now";
    return (
      <section className="what-next" id="what-next" aria-labelledby="what-next-h">
        <h2 id="what-next-h">{tr("What happens next", "Qué pasa ahora")}</h2>
        <p className="wn-lead">
          {waiting
            ? tr(`It was sent to the President on ${date(bill.presented_date)}. The President has until ${date(w.deadline)} to act: 10 days, not counting Sundays.`,
              `Se envió al Presidente el ${date(bill.presented_date)}. Tiene hasta el ${date(w.deadline)} para actuar: 10 días, sin contar los domingos.`)
            : tr(`It was sent to the President on ${date(bill.presented_date)}, and the 10-day deadline was ${date(w.deadline)}. What the President did isn't in our record yet.${checked?.bills ? ` We last checked Congress.gov on ${checkedAt(checked.bills)}.` : ""}`,
              `Se envió al Presidente el ${date(bill.presented_date)} y el plazo de 10 días venció el ${date(w.deadline)}. Lo que hizo aún no está en nuestro registro.${checked?.bills ? ` Revisamos Congress.gov por última vez el ${checkedAt(checked.bills)}.` : ""}`)}
        </p>
        <p className="wn-sub">{tr("The President can:", "El Presidente puede:")}</p>
        <ul className="wn-options">
          <li><strong>{tr("Sign it.", "Firmarlo.")}</strong> {tr("It becomes law.", "Se convierte en ley.")}</li>
          <li><strong>{tr("Veto it.", "Vetarlo.")}</strong> {tr(`It goes back to the ${o.en}, where it started. It becomes law only if two-thirds of the ${o.en} and then two-thirds of the ${x.en} vote to override the veto.`,
            `Vuelve a ${o.es}, donde empezó. Solo se convierte en ley si dos tercios de ${o.es} y luego dos tercios de ${x.es} votan para anular el veto.`)}</li>
          <li><strong>{tr("Do nothing.", "No hacer nada.")}</strong> {ifUnsigned(w.deadline, bill.congress)}</li>
        </ul>
        <p className="note">{tr("Rules: ", "Reglas: ")}<a href={RULES}>{tr("U.S. Constitution, Article I, Section 7", "Constitución de EE. UU., Artículo I, Sección 7")}</a> · <a href={CRS_POCKET}>{tr("CRS on the pocket veto", "El CRS sobre el veto de bolsillo (en inglés)")}</a> · <Link to="/methods#what-next">{tr("How the deadline is counted", "Cómo se cuenta el plazo")}</Link></p>
      </section>
    );
  }

  const lead = {
    open: w.steps[1].state === "done"
      ? tr(`The President vetoed it on ${date(bill.vetoed_date)}. On ${date(w.steps[1].date)} the ${o.en} voted ${w.steps[1].vote.yea}–${w.steps[1].vote.nay} to override the veto. It becomes law if two-thirds of the ${x.en} vote to override too, before this Congress ends on ${date(w.ends)}.`,
        `El Presidente lo vetó el ${date(bill.vetoed_date)}. El ${date(w.steps[1].date)} ${o.es} votó ${w.steps[1].vote.yea}–${w.steps[1].vote.nay} para anular el veto. Se convierte en ley si dos tercios ${w.other === "senate" ? "del Senado" : "de la Cámara"} también votan para anularlo, antes de que termine este Congreso, el ${date(w.ends)}.`)
      : tr(`The President vetoed it on ${date(bill.vetoed_date)}. It can still become law if two-thirds of the ${o.en}, then two-thirds of the ${x.en}, vote to override the veto before this Congress ends on ${date(w.ends)}.`,
      `El Presidente lo vetó el ${date(bill.vetoed_date)}. Aún puede convertirse en ley si dos tercios de ${o.es} y luego dos tercios de ${x.es} votan para anular el veto antes de que termine este Congreso, el ${date(w.ends)}.`),
    sustained: tr(`The President vetoed it on ${date(bill.vetoed_date)}, and the vote to override fell short of two-thirds. The veto stands and the bill won't become law.`,
      `El Presidente lo vetó el ${date(bill.vetoed_date)} y la votación para anular el veto no alcanzó los dos tercios. El veto se mantiene y el proyecto no se convertirá en ley.`),
    overridden: tr(`The President vetoed it on ${date(bill.vetoed_date)}. Both chambers overrode the veto, so it becomes law without the President's signature.`,
      `El Presidente lo vetó el ${date(bill.vetoed_date)}. Ambas cámaras anularon el veto, así que se convierte en ley sin su firma.`),
    ended: tr(`The President vetoed it on ${date(bill.vetoed_date)}. The Congress ended without the veto being overridden, so the bill won't become law.`,
      `El Presidente lo vetó el ${date(bill.vetoed_date)}. El Congreso terminó sin que se anulara el veto, así que el proyecto no se convertirá en ley.`),
  }[w.outcome];

  const text = {
    vetoed: [tr("President vetoed it", "El Presidente lo vetó"), tr("The President sent it back to Congress with the reasons (the veto message).", "Lo devolvió al Congreso con sus razones (el mensaje de veto).")],
    first: [tr(`${o.en} votes on overriding the veto`, `${o.es[0].toUpperCase()}${o.es.slice(1)} vota sobre anular el veto`),
      tr(`The bill started in the ${o.en}, so the ${o.en} votes first. Two-thirds of ${o.members[0]} voting must say yes. If they don't, the veto stands and the bill is dead.`,
        `El proyecto empezó en ${o.es}, así que ${o.es} vota primero. Dos tercios de los ${o.members[1]} que votan deben decir sí. Si no, el veto se mantiene y el proyecto muere.`)],
    second: [tr(`${x.en} votes on overriding the veto`, `${x.es[0].toUpperCase()}${x.es.slice(1)} vota sobre anular el veto`),
      w.steps[1].state === "done"
        ? tr(`The ${o.en} overrode the veto, so the ${x.en} votes next. Two-thirds of ${x.members[0]} voting must say yes. If they don't, the veto stands and the bill is dead.`,
          `${o.es[0].toUpperCase()}${o.es.slice(1)} anuló el veto, así que ahora vota ${x.es}. Dos tercios de los ${x.members[1]} que votan deben decir sí. Si no, el veto se mantiene y el proyecto muere.`)
        : tr(`Only if the ${o.en} overrides. Two-thirds of ${x.members[0]} voting must say yes.`, `Solo si ${o.es} lo anula. Dos tercios de los ${x.members[1]} que votan deben decir sí.`)],
    law: [tr("Becomes law without the President's signature", "Se convierte en ley sin la firma del Presidente"),
      w.steps[3].state === "done" ? (bill.law_number
        ? tr(`Both chambers overrode the veto. It is ${bill.law_number}.`, `Ambas cámaras anularon el veto. Es la ${bill.law_number.replace(/^Public Law/i, "Ley Pública")}.`)
        : tr("Both chambers overrode the veto. The public law number is added to the record once it's assigned.", "Ambas cámaras anularon el veto. El número de ley pública se agrega al registro cuando se asigna.")) : tr(`Only if both chambers override, before this Congress ends on ${date(w.ends)}.`, `Solo si ambas cámaras lo anulan, antes de que termine este Congreso, el ${date(w.ends)}.`)],
  };

  return (
    <section className="what-next" id="what-next" aria-labelledby="what-next-h">
      <h2 id="what-next-h">{tr("What happens next", "Qué pasa ahora")}</h2>
      <p className="wn-lead">{lead}</p>
      <ol className="wn-steps">
        {w.steps.map((s) => (
          <li key={s.key} className={`wn-step ${s.state}`} aria-current={s.state === "now" ? "step" : undefined}>
            <span className="wn-state">{tr(...STATE[s.state])}{s.date && s.state !== "now" ? ` · ${date(s.date)}` : ""}</span>
            <strong className="wn-title">{text[s.key][0]}</strong>
            {s.vote ? <VoteLine v={s.vote} /> : <span className="wn-text">{text[s.key][1]}</span>}
          </li>
        ))}
      </ol>
      <p className="note">{tr("Rules: ", "Reglas: ")}<a href={RULES}>{tr("U.S. Constitution, Article I, Section 7", "Constitución de EE. UU., Artículo I, Sección 7")}</a> · <a href={`${bill.source_url}/all-actions`}>{tr("All actions at Congress.gov", "Todas las acciones en Congress.gov")}</a> · <Link to="/methods#what-next">{tr("How this is worked out", "Cómo se determina")}</Link></p>
    </section>
  );
}
