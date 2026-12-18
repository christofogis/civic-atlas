import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { date, billLabel } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { billName } from "../../lib/billTitles.js";
import { signDeadline, congressEnds, overrideVotes } from "../../lib/whatNext.js";
import { billPath } from "../lib/paths.js";
import BranchTag from "./BranchTag.jsx";
import { billStatus, overrideState } from "../../lib/billStatus.js";
import BillStatusPill from "./BillStatusPill.jsx";

const DAY = 86_400_000;
const ymd = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(d);
const COLS = "congress,bill_type,number,title,short_title,name,presented_date,vetoed_date,became_law_date,law_number,latest_action_date,latest_action_text";

// Top of /week: bills at the President's desk (with the sign-by date), recent vetoes and what comes
// next, and new laws. Same rules as a bill's "What happens next" (lib/whatNext.js). Newest first.
export default function PresidentDesk({ title, limit = 4 }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    const today = ymd(new Date()), from = ymd(new Date(Date.now() - 21 * DAY)), lawFrom = ymd(new Date(Date.now() - 8 * DAY));
    Promise.all([
      db.from("bills").select(COLS).gte("presented_date", ymd(new Date(Date.now() - 30 * DAY))).is("vetoed_date", null).is("became_law_date", null),
      db.from("bills").select(COLS).gte("vetoed_date", from),
      db.from("bills").select(COLS).gte("became_law_date", lawFrom).is("vetoed_date", null),
    ]).then(async ([desk, vetoed, laws]) => {
      // Override votes on recent vetoes, so a card says which chamber has voted (lib/whatNext.js).
      const ids = (vetoed.data ?? []).map((b) => b.number);
      const ov = ids.length ? (await db.from("votes").select("vote_id,chamber,voted_at,question,result,yea_total,nay_total,bill_congress,bill_type,bill_number")
        .in("bill_number", ids).gte("voted_at", `${from}T00:00:00Z`)).data ?? [] : [];
      for (const b of vetoed.data ?? []) b.override = overrideVotes(ov.filter((v) => v.bill_type === b.bill_type && v.bill_number === b.number && v.bill_congress === b.congress));
      const items = [
        ...(vetoed.data ?? []).map((b) => ({ b, kind: b.became_law_date ? "overridden" : "vetoed", day: b.vetoed_date })),
        ...(desk.data ?? []).map((b) => ({ b, kind: "desk", day: b.presented_date, due: signDeadline(b.presented_date) }))
          .filter((x) => x.due >= ymd(new Date(Date.now() - 2 * DAY))),
        ...(laws.data ?? []).map((b) => ({ b, kind: "law", day: b.became_law_date })),
      ].sort((a, z) => z.day.localeCompare(a.day) || a.b.number - z.b.number);
      setRows({ items, today });
    }).catch(() => setRows({ items: [], failed: true }));
  }, []);
  if (!rows) return (
    <section className="president-desk" aria-busy="true">
      <h2>{title ?? tr("The President's desk", "El escritorio del Presidente")}</h2>
      <p className="fine">{tr("Loading…", "Cargando…")}</p>
    </section>
  );
  if (!rows.items.length && !rows.failed) return null;

  const line = ({ b, kind, due }) => {
    switch (kind) {
      case "vetoed": {
        const done = b.override ?? [], failed = done.find((v) => !v.passed), CH = { house: ["House", "la Cámara"], senate: ["Senate", "el Senado"] };
        if (failed) return tr(`Vetoed ${date(b.vetoed_date)}. The ${CH[failed.chamber][0]}'s override vote fell short of two-thirds (${failed.yea}–${failed.nay}); the veto stands.`,
          `Vetado el ${date(b.vetoed_date)}. La votación de ${CH[failed.chamber][1]} para anular el veto no alcanzó los dos tercios (${failed.yea}–${failed.nay}); el veto se mantiene.`);
        if (done.length >= 2 && done.every((v) => v.passed)) {
          const h = done.find((v) => v.chamber === "house"), sn = done.find((v) => v.chamber === "senate");
          return tr(`Vetoed ${date(b.vetoed_date)}. Both chambers overrode the veto (House ${h.yea}–${h.nay} on ${date(h.date)}, Senate ${sn.yea}–${sn.nay} on ${date(sn.date)}), so it becomes law without the President's signature.`,
            `Vetado el ${date(b.vetoed_date)}. Ambas cámaras anularon el veto (Cámara ${h.yea}–${h.nay} el ${date(h.date)}, Senado ${sn.yea}–${sn.nay} el ${date(sn.date)}), así que se convierte en ley sin la firma del Presidente.`);
        }
        if (done.length === 1) { const d = done[0], other = d.chamber === "house" ? "senate" : "house";
          return tr(`Vetoed ${date(b.vetoed_date)}. The ${CH[d.chamber][0]} voted ${d.yea}–${d.nay} to override on ${date(d.date)}; the ${CH[other][0]} votes next.`,
            `Vetado el ${date(b.vetoed_date)}. ${CH[d.chamber][1][0].toUpperCase()}${CH[d.chamber][1].slice(1)} votó ${d.yea}–${d.nay} para anular el veto el ${date(d.date)}; ahora vota ${CH[other][1]}.`); }
      }
      // falls through
      case "vetoed-open": return tr(`Vetoed ${date(b.vetoed_date)}. Becomes law only if two-thirds of both chambers override, by ${date(congressEnds(b.congress))}.`,
        `Vetado el ${date(b.vetoed_date)}. Solo se convierte en ley si dos tercios de ambas cámaras anulan el veto, antes del ${date(congressEnds(b.congress))}.`);
      case "overridden": return tr(`Vetoed ${date(b.vetoed_date)}; the veto was overridden and it became law ${date(b.became_law_date)}.`, `Vetado el ${date(b.vetoed_date)}; se anuló el veto y se convirtió en ley el ${date(b.became_law_date)}.`);
      case "desk": return due >= rows.today
        ? tr(`Sent to the President ${date(b.presented_date)}. Sign or veto by ${date(due)}.`, `Enviado al Presidente el ${date(b.presented_date)}. Firmar o vetar antes del ${date(due)}.`)
        : tr(`Sent to the President ${date(b.presented_date)}; the deadline was ${date(due)}. The outcome isn't in our record yet.`, `Enviado al Presidente el ${date(b.presented_date)}; el plazo venció el ${date(due)}. El resultado aún no está en nuestro registro.`);
      default: return tr(`Became law ${date(b.became_law_date)}${b.law_number ? ` (${b.law_number})` : ""}.`, `Se convirtió en ley el ${date(b.became_law_date)}${b.law_number ? ` (${b.law_number})` : ""}.`);
    }
  };
  // Who acted last: the President (signed, vetoed, or has it), a chamber that voted on overriding the
  // veto, or Congress when both chambers overrode it.
  const body = ({ b, kind }) => {
    if (kind === "overridden" || ((b.override ?? []).length >= 2 && b.override.every((v) => v.passed))) return "congress";
    const last = (b.override ?? []).at(-1);
    return kind === "vetoed" && last ? last.chamber : "president";
  };
  const item = (x) => { const st = x.kind === "desk" ? "moving" : billStatus(x.b, undefined, overrideState(x.b.override)); return (
    <li key={`${x.b.bill_type}${x.b.number}`} className={`desk-item ${x.kind}${st ? ` bs-${st}` : ""}`}>
      <Link to={x.kind === "law" ? billPath(x.b) : `${billPath(x.b)}#what-next`} className="desk-link">
        <BranchTag body={body(x)} />
        <span className="desk-body">
          <span className="bs-head"><span className="desk-bill">{billLabel(x.b)} · <span lang="en">{billName(x.b)}</span></span><BillStatusPill status={st} /></span>
          <span className="desk-line">{line(x)}</span>
          <span className="desk-go">{x.kind === "law" || x.kind === "overridden" ? tr("See the bill", "Ver el proyecto") : tr("What happens next", "Qué pasa ahora")} ›</span>
        </span>
      </Link>
    </li>
  ); };
  const first = rows.items.slice(0, limit), more = rows.items.slice(limit);
  return (
    <section className="president-desk" aria-labelledby="desk-h">
      <h2 id="desk-h">{title ?? tr("The President's desk", "El escritorio del Presidente")}</h2>
      <p className="note">{tr("Vetoes, bills waiting for a signature, and new laws. Updated every hour from Congress.gov.", "Vetos, proyectos que esperan firma y leyes nuevas. Se actualiza cada hora con Congress.gov.")}</p>
      {rows.failed ? <p className="notice">{tr("Couldn't load this right now.", "No se pudo cargar en este momento.")}</p>
        : <ul className="desk-list">{first.map(item)}</ul>}
      {more.length > 0 && (
        <details className="fold fold-inline">
          <summary><span className="fold-title">{tr(`More (${more.length})`, `Más (${more.length})`)}</span></summary>
          <ul className="desk-list">{more.map(item)}</ul>
        </details>
      )}
    </section>
  );
}
