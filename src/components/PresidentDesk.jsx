import { ifUnsigned, outlastsCongress, vetoOutcome } from "../lib/deskText.js";
import BillGroup from "./BillGroup.jsx";
import { useLastChecked, checkedAt } from "../lib/lastChecked.js";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { date, billLabel } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { billName } from "../../lib/billTitles.js";
import { signDeadline, congressEnds, overrideVotes } from "../../lib/whatNext.js";
import { billPath } from "../lib/paths.js";
import BranchTag from "./BranchTag.jsx";
import { Explain } from "./Explain.jsx";
import { billStatus, overrideState } from "../../lib/billStatus.js";
import BillStatusPill from "./BillStatusPill.jsx";

const DAY = 86_400_000;
const ymd = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(d);
const COLS = "congress,bill_type,number,title,short_title,name,presented_date,vetoed_date,became_law_date,law_number,latest_action_date,latest_action_text,summary_text_replaced";

// Top of /week: bills at the President's desk (with the sign-by date), recent vetoes and what comes
// next, and new laws. Same rules as a bill's "What happens next" (lib/whatNext.js). Newest first.
export default function PresidentDesk({ title, limit = 4 }) {
  const [rows, setRows] = useState(null);
  const checked = useLastChecked();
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
      // White House notices (#90): a bill still on the desk in Congress.gov's record but already signed or
      // vetoed per the White House moves to its own group, labeled as the White House's notice.
      const deskBills = desk.data ?? [];
      const wh = deskBills.length ? (await db.from("white_house_notices").select("congress,bill_type,number,action,action_date,url")
        .gte("action_date", ymd(new Date(Date.now() - 30 * DAY)))).data ?? [] : [];
      const whFor = (b) => wh.find((n) => n.congress === b.congress && n.bill_type === b.bill_type && n.number === b.number);
      for (const b of deskBills) b.wh = whFor(b);
      for (const b of vetoed.data ?? []) b.override = overrideVotes(ov.filter((v) => v.bill_type === b.bill_type && v.bill_number === b.number && v.bill_congress === b.congress));
      const items = [
        ...(vetoed.data ?? []).map((b) => ({ b, kind: b.became_law_date ? "overridden" : "vetoed", day: b.vetoed_date })),
        ...deskBills.filter((b) => b.wh).map((b) => ({ b, kind: "wh", day: b.wh.action_date })),
        ...deskBills.filter((b) => !b.wh).map((b) => ({ b, kind: "desk", day: b.presented_date, due: signDeadline(b.presented_date) }))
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
        const ended = vetoOutcome(b, done, rows.today);
        if (ended) return `${tr(`Vetoed ${date(b.vetoed_date)}.`, `Vetado el ${date(b.vetoed_date)}.`)} ${ended}`;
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
        <span className="bs-top"><BranchTag body={body(x)} /><BillStatusPill status={st} /></span>
        <span className="desk-body">
          <span className="desk-bill">{billLabel(x.b)} · <span lang="en">{billName(x.b)}</span></span>
          <span className="desk-line">{line(x)}</span>
          <span className="desk-go">{x.kind === "law" || x.kind === "overridden" ? tr("See the bill", "Ver el proyecto") : tr("What happens next", "Qué pasa ahora")} ›</span>
        </span>
      </Link>
    </li>
  ); };
  // Bills waiting on the President, by the day they were sent: the shared facts (how many, the deadline)
  // once, then one short line per bill, alphabetical, with a find box for long days (#57). Vetoes and
  // new laws keep a card each.
  const cards = rows.items.filter((x) => !["desk", "wh", "law"].includes(x.kind));
  // New laws, one block per day (81 were signed on Dec 30, 2026), grouped like every other list of bills.
  const lawDays = [...rows.items.filter((x) => x.kind === "law").reduce((m, x) => m.set(x.day, [...(m.get(x.day) ?? []), x]), new Map())];
  const whDays = [...rows.items.filter((x) => x.kind === "wh").reduce((m, x) => { const k = `${x.b.wh.action}|${x.day}`; return m.set(k, [...(m.get(k) ?? []), x]); }, new Map())];
  const byDay = [...rows.items.filter((x) => x.kind === "desk").reduce((m, x) => m.set(x.day, [...(m.get(x.day) ?? []), x]), new Map())];
  const first = cards.slice(0, limit), more = cards.slice(limit);
  return (
    <section className="president-desk" aria-labelledby="desk-h">
      <h2 id="desk-h">{title ?? tr("The President's desk", "El escritorio del Presidente")}</h2>
      <p className="note">{tr("Vetoes, bills waiting for a signature, and new laws, from Congress.gov. White House notices fill in until Congress.gov posts them.", "Vetos, proyectos que esperan firma y leyes nuevas, según Congress.gov. Los avisos de la Casa Blanca completan lo que Congress.gov aún no publica.")}{checked?.bills && tr(` Last checked ${checkedAt(checked.bills)}.`, ` Última revisión: ${checkedAt(checked.bills)}.`)}</p>
      <p className="bill-types-note"><Explain id="bill-types">{tr("What do H.R., S. and H.J.Res. mean?", "¿Qué significan H.R., S. y H.J.Res.?")}</Explain></p>
      {rows.failed ? <p className="notice">{tr("Couldn't load this right now.", "No se pudo cargar en este momento.")}</p>
        : <>
          {whDays.map(([k, xs]) => <WhDay key={k} items={xs} />)}
          {lawDays.map(([day, xs]) => <LawDay key={day} day={day} items={xs} />)}
          {first.length > 0 && <ul className="desk-list">{first.map(item)}</ul>}
          {byDay.map(([day, xs], i) => <DeskDay key={day} day={day} items={xs} today={rows.today} rule={i === 0} />)}
        </>}
      {more.length > 0 && (
        <details className="fold fold-inline">
          <summary><span className="fold-title">{tr(`More (${more.length})`, `Más (${more.length})`)}</span></summary>
          <ul className="desk-list">{more.map(item)}</ul>
        </details>
      )}
    </section>
  );
}

const SHOW = 4;
function LawDay({ day, items }) {
  const n = items.length;
  return (
    <div className="desk-day bs-law">
      <span className="bs-top"><BranchTag body="president" /><BillStatusPill status="law" /></span>
      <p className="desk-day-lead">{tr(`${n} ${n === 1 ? "bill" : "bills"} became law on ${date(day)}.`, n === 1 ? `1 proyecto se convirtió en ley el ${date(day)}.` : `${n} proyectos se convirtieron en ley el ${date(day)}.`)}</p>
      <BillGroup bills={items.map((x) => x.b)} shown={SHOW} />
    </div>
  );
}
// Bills the White House says it signed or vetoed on one day, before Congress.gov has posted it (#90).
function WhDay({ items }) {
  const { action, action_date: day } = items[0].b.wh, n = items.length;
  const urls = [...new Set(items.map((x) => x.b.wh.url))];
  const signed = action === "signed";
  return (
    <div className={`desk-day ${signed ? "bs-law" : "bs-stopped"}`}>
      <span className="bs-top"><BranchTag body="president" /></span>
      <p className="desk-day-lead">{signed
        ? tr(`${n} ${n === 1 ? "bill" : "bills"} signed into law on ${date(day)}, according to the White House.`, `${n} ${n === 1 ? "proyecto firmado" : "proyectos firmados"} como ley el ${date(day)}, según la Casa Blanca.`)
        : tr(`${n} ${n === 1 ? "bill" : "bills"} vetoed on ${date(day)}, according to the White House.`, `${n} ${n === 1 ? "proyecto vetado" : "proyectos vetados"} el ${date(day)}, según la Casa Blanca.`)}</p>
      <p className="fine">{tr("Congress.gov hasn't posted this yet; it usually follows within days. ", "Congress.gov aún no lo ha publicado; suele hacerlo en pocos días. ")}
        {urls.map((u, i) => <span key={u}>{i > 0 && " · "}<a href={u} rel="noopener">{tr("White House notice", "Aviso de la Casa Blanca")}{urls.length > 1 ? ` ${i + 1}` : ""}</a></span>)}</p>
      <BillGroup bills={items.map((x) => x.b)} shown={SHOW} to={(b) => `${billPath(b)}#what-next`} />
    </div>
  );
}
function DeskDay({ day, items, today, rule }) {
  const [q, setQ] = useState("");
  const due = items[0].due, n = items.length;
  const sorted = [...items].sort((a, z) => billName(a.b).localeCompare(billName(z.b)));
  const needle = q.trim().toLowerCase();
  const hits = needle ? sorted.filter((x) => `${billLabel(x.b)} ${billName(x.b)}`.toLowerCase().includes(needle)) : sorted;
  const row = (x) => <li key={`${x.b.bill_type}${x.b.number}`}><Link to={`${billPath(x.b)}#what-next`}>{billLabel(x.b)}</Link> · <span lang="en">{billName(x.b)}</span></li>;
  return (
    <div className="desk-day bs-moving">
      <span className="bs-top"><BranchTag body="president" />{due >= today && <BillStatusPill status="moving" />}</span>
      <p className="desk-day-lead">{due >= today
        ? tr(`${n} ${n === 1 ? "bill" : "bills"} sent to the President on ${date(day)}. Sign or veto by ${date(due)}.`, `${n} ${n === 1 ? "proyecto enviado" : "proyectos enviados"} al Presidente el ${date(day)}. Firmar o vetar antes del ${date(due)}.`)
        : tr(`${n} ${n === 1 ? "bill" : "bills"} sent to the President on ${date(day)}; the deadline was ${date(due)}. Outcomes not in our record yet.`, `${n} ${n === 1 ? "proyecto enviado" : "proyectos enviados"} al Presidente el ${date(day)}; el plazo venció el ${date(due)}. Los resultados aún no están en nuestro registro.`)}</p>
      {(rule || outlastsCongress(due, items[0].b.congress)) && due >= today && <p className="fine">{tr("10 days, not counting Sundays. ", "10 días, sin contar los domingos. ")}{ifUnsigned(due, items[0].b.congress)}{" "}<Link to={`${billPath(items[0].b)}#what-next`}>{tr("What happens next", "Qué pasa ahora")} ›</Link></p>}
      {n > SHOW && (
        <label className="desk-find">{tr("Find a bill on the desk", "Buscar un proyecto en el escritorio")}
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Number or words in the title", "Número o palabras del título")} />
        </label>
      )}
      {needle ? (hits.length ? <ul className="desk-lines">{hits.map(row)}</ul> : <p className="fine">{tr("No bill on this list matches.", "Ningún proyecto de esta lista coincide.")}</p>)
        : <BillGroup bills={items.map((x) => x.b)} shown={2} to={(b) => `${billPath(b)}#what-next`} />}
    </div>
  );
}
