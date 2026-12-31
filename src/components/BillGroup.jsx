import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { billLabel } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { isFinal, voteKind } from "../lib/voteKind.js";
import { loadAmended, loadConcurrence, changedAfter, concurrenceBill } from "../lib/earlierText.js";
import { usePlainSummaries } from "../lib/plainSummaries.js";
import { billName } from "../../lib/billTitles.js";
import { LAW_GROUPS, lawGroup, byName } from "../../lib/lawKind.js";
import { PlainLead } from "./PlainSummary.jsx";
import TextReplaced from "./TextReplaced.jsx";

// Many bills that share one event (81 signed on one day), so a reader can find the ones that do
// something: grouped by a fixed rule (lib/lawKind.js; Methods #bill-groups), alphabetical inside each
// group, never ranked. Each row: the name, what it does (AI line, when there is one), then the number and
// the recorded tally. Used by the Home timeline, the President's desk and the Congress page.
const keyOf = (b) => `${b.congress}-${b.bill_type}-${b.number}`;
const HEADS = {
  recorded: ["Passed with a recorded vote", "Aprobados con votación registrada"],
  unrecorded: ["Passed without a recorded vote", "Aprobados sin votación registrada"],
  naming: ["Names, coins, medals and board seats", "Nombres, monedas, medallas y cargos en juntas"],
};
const CH = { house: ["House", "Cámara"], senate: ["Senate", "Senado"] };
const PASSED = /^(Passed|Agreed|Bill Passed|Joint Resolution Passed|Motion Agreed|Veto Overridden)/i;

// Latest successful passage vote in each chamber, for the bills given. null until loaded.
export function usePassageVotes(bills) {
  const sig = bills.map(keyOf).sort().join(",");
  const [map, setMap] = useState(null);
  useEffect(() => {
    if (!bills.length) { setMap(new Map()); return undefined; }
    let live = true;
    const wanted = new Set(bills.map(keyOf)), nums = [...new Set(bills.map((b) => b.number))];
    Promise.all([loadAmended(), db.from("votes").select("vote_id,chamber,voted_at,question,description,result,yea_total,nay_total,bill_congress,bill_type,bill_number")
      .in("bill_congress", [...new Set(bills.map((b) => b.congress))]).in("bill_number", nums).order("voted_at", { ascending: false }).limit(1000), loadConcurrence()])
      .then(([amended, { data, error }, concurred]) => {
        if (!live) return;
        if (error) { setMap(false); return; }
        const m = new Map();
        const all = [...(data ?? []), ...concurred].sort((a, z) => z.voted_at.localeCompare(a.voted_at));
        for (const v of all) {
          const c = concurrenceBill(v), k = c ? keyOf(c) : `${v.bill_congress}-${v.bill_type}-${v.bill_number}`;
          if (!wanted.has(k) || !isFinal(v) || voteKind(v).kind !== "passage" || !PASSED.test(v.result ?? "") || changedAfter(v, amended)) continue;
          const row = m.get(k) ?? {};
          row[v.chamber] ??= v;
          m.set(k, row);
        }
        setMap(m);
      }, () => live && setMap(false));
    return () => { live = false; };
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  return map;
}

// Official titles that start "To designate…", "Providing for…" say little at a glance; the AI line leads there,
// and the title goes under it (#79). Without an AI line the official title stays first.
export const wordy = (name) => /^(to |a bill to |a joint resolution |providing for )/i.test(name ?? "") && name.length > 60;

// `meta`: words put before the bill number on the last line (a date, a law number).
// `compact`: the name (or the plain line, when the title is legal text) and the number, nothing else.
export function BillRow({ b, votes, plain, to, compact = false, meta }) {
  const href = to ?? `/bill/${b.congress}/${b.bill_type}/${b.number}`;
  const name = billName(b), lead = plain?.get(`${b.congress}-${String(b.bill_type).toLowerCase()}-${b.number}`);
  const tally = ["house", "senate"].filter((c) => votes?.[c]).map((c) => `${tr(...CH[c])} ${votes[c].yea_total}–${votes[c].nay_total}`).join(" · ");
  return (
    <li className="bg-row">
      {lead && wordy(name)
        ? <><span className="bg-name"><PlainLead map={plain} bill={b} to={href} /></span>{!compact && <span className="bg-official" lang="en">{name}</span>}</>
        : <><Link to={href} className="bg-name" lang="en">{name}</Link>{lead && !compact && <span className="bg-lead"><PlainLead map={plain} bill={b} /></span>}</>}
      <TextReplaced bill={b} />
      <span className="bg-meta">{meta && <>{meta} · </>}{billLabel(b)}{tally ? ` · ${tally}` : ""}</span>
    </li>
  );
}

// `bar`: the split as a bar and three buttons, each opening its part of the full list (the home page's lead item).
const BAR = { recorded: ["with a recorded vote", "con votación registrada"], unrecorded: ["without one", "sin ella"], naming: ["names, coins, medals or board seats", "nombres, monedas, medallas o cargos en juntas"] };
export default function BillGroup({ bills, shown = 3, to, open = false, bar = false, compact = false }) {
  const more = useRef(null);
  const votes = usePassageVotes(bills);
  const plain = usePlainSummaries(bills);
  const groups = useMemo(() => {
    const g = { recorded: [], unrecorded: [], naming: [] };
    for (const b of bills) g[lawGroup(b, Boolean(votes && votes.get(keyOf(b))))].push(b);
    for (const k of LAW_GROUPS) g[k].sort(byName(billName));
    return g;
  }, [bills, votes]);
  if (votes === null) return <p className="fine">{tr("Loading…", "Cargando…")}</p>;
  const row = (b) => <BillRow key={keyOf(b)} b={b} votes={votes && votes.get(keyOf(b))} plain={plain} to={to?.(b)} compact={compact} />;
  const ordered = LAW_GROUPS.flatMap((k) => groups[k]);
  if (ordered.length <= shown) return <ul className="bg-list">{ordered.map(row)}</ul>;
  const n = (k) => groups[k].length;
  // If the votes couldn't be read, don't claim which bills had one.
  const parts = votes === false ? [] : [
    n("recorded") && tr(`${n("recorded")} passed with a recorded vote`, `${n("recorded")} con votación registrada`),
    n("unrecorded") && (n("recorded") ? tr(`${n("unrecorded")} without one`, `${n("unrecorded")} sin ella`) : tr(`${n("unrecorded")} passed without a recorded vote`, `${n("unrecorded")} sin votación registrada`)),
    n("naming") && tr(`${n("naming")} ${n("naming") === 1 ? "names" : "name"} a building, coin, medal or board member`, `${n("naming")} ${n("naming") === 1 ? "nombra" : "nombran"} un edificio, moneda, medalla o miembro de una junta`),
  ].filter(Boolean);
  const jump = (k) => {
    if (!more.current) return;
    more.current.open = true;
    const h = more.current.querySelector(`[data-group="${k}"]`);
    h?.focus({ preventScroll: true });
    h?.scrollIntoView({ block: "start" });
  };
  return (
    <div className="bill-group">
      {parts.length > 1 && !bar && <p className="bg-counts">{parts.join("; ")}.</p>}
      {parts.length > 1 && bar && (
        <div className="bg-split">
          <div className="bg-bar" aria-hidden="true">{LAW_GROUPS.filter((k) => n(k)).map((k) => <span key={k} className={`bg-seg ${k}`} style={{ flexGrow: n(k) }} onClick={() => jump(k)} />)}</div>
          <ul>{LAW_GROUPS.filter((k) => n(k)).map((k) => (
            <li key={k}><button type="button" onClick={() => jump(k)}><span className={`bg-dot ${k}`} aria-hidden="true" /><strong>{n(k)}</strong> {k === "unrecorded" && !n("recorded") ? tr("without a recorded vote", "sin votación registrada") : tr(...BAR[k])}</button></li>
          ))}</ul>
        </div>
      )}
      {shown > 0 && <ul className="bg-list">{ordered.slice(0, shown).map(row)}</ul>}
      <details className="tl-more" open={open || undefined} ref={more}>
        <summary>{tr(`See all ${ordered.length}`, `Ver los ${ordered.length}`)}</summary>
        {LAW_GROUPS.filter((k) => n(k)).map((k) => (
          <div key={k}>
            {votes !== false && <p className="bg-head" data-group={k} tabIndex={-1}>{tr(...HEADS[k])} <span className="fold-count">{n(k)}</span></p>}
            <ul className="bg-list">{groups[k].map(row)}</ul>
          </div>
        ))}
        <p className="fine"><Link to="/methods#bill-groups">{tr("How these are grouped", "Cómo se agrupan")}</Link></p>
      </details>
    </div>
  );
}
