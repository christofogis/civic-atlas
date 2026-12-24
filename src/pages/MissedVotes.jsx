import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { stateName } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { memberPath } from "../lib/paths.js";
import { PartyBadge } from "../components/PartyTag.jsx";

// Missed votes, every member of a chamber (Chris, Dec 23, 2026; the format of a chart he saw, without the
// top-N). Each row: the count, the share of roll calls held while the member served, and a bar, with the
// chamber median for comparison. Alphabetical by default (principle 11); the reader may sort. The record
// doesn't say why a member missed a vote, and the page says so. Congress: member_vote_stats; California:
// state_floor_member_counts (names as printed on the roll call).
const CHAMBERS = {
  senate: { en: "U.S. Senate", es: "Senado de EE. UU." },
  house: { en: "U.S. House", es: "Cámara de EE. UU." },
  "ca-senate": { en: "California Senate", es: "Senado de California" },
  "ca-assembly": { en: "California Assembly", es: "Asamblea de California" },
};
const median = (xs) => { const s = [...xs].sort((a, z) => a - z); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
const pct = (x) => `${(Math.round(x * 1000) / 10).toLocaleString()}%`;

export default function MissedVotes() {
  const [params, setParams] = useSearchParams();
  const chamber = CHAMBERS[params.get("chamber")] ? params.get("chamber") : "senate";
  const sort = ["name", "missed", "share"].includes(params.get("sort")) ? params.get("sort") : "name";
  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState({});
  useEffect(() => { document.title = tr("Missed votes · Civic Atlas", "Votaciones no emitidas · Civic Atlas"); }, []);
  useEffect(() => {
    let live = true;
    setRows(null);
    (async () => {
      if (chamber.startsWith("ca-")) {
        const house = chamber === "ca-senate" ? "senate" : "assembly";
        const { data } = await db.from("state_floor_member_counts").select("printed_name,district,votes,not_voting,session").eq("state", "CA").eq("house", house);
        const { data: m } = await db.from("state_floor_medians").select("roll_calls,session").eq("state", "CA").eq("house", house);
        if (!live) return;
        setMeta({ total: m?.[0]?.roll_calls, period: tr("2025–26 session", "sesión 2025–26"), source: tr("Legislative Counsel's bulk data", "datos masivos de la Oficina del Consejo Legislativo") });
        setRows((data ?? []).filter((r) => r.district).map((r) => ({ key: `${r.district}${r.printed_name}`, name: r.printed_name, sortName: r.printed_name, sub: `${house === "senate" ? tr("District", "Distrito") : tr("District", "Distrito")} ${Number(r.district.slice(2))}`, missed: r.not_voting, held: r.votes })));
        return;
      }
      const { data: s } = await db.from("member_vote_stats").select("bioguide_id,congress,scoring_party,roll_calls,missed").eq("chamber", chamber).order("congress", { ascending: false }).limit(1200);
      const congress = s?.[0]?.congress;
      const mine = (s ?? []).filter((r) => r.congress === congress && r.roll_calls > 0);
      const ids = mine.map((r) => r.bioguide_id);
      const people = [];
      for (let i = 0; i < ids.length; i += 200) {
        const { data } = await db.from("member_directory").select("bioguide_id,name,last_name,state,district").in("bioguide_id", ids.slice(i, i + 200));
        people.push(...(data ?? []));
      }
      if (!live) return;
      const by = new Map(people.map((p) => [p.bioguide_id, p]));
      setMeta({ total: Math.max(0, ...mine.map((r) => r.roll_calls)), period: tr(`${congress}th Congress, since Jan 3, ${2 * congress + 1787}`, `${congress}.º Congreso, desde el 3 de enero de ${2 * congress + 1787}`), source: tr("House Clerk and Senate roll calls", "votaciones nominales de la Secretaría de la Cámara y del Senado"), congress });
      setRows(mine.map((r) => {
        const p = by.get(r.bioguide_id) ?? {};
        return { key: r.bioguide_id, to: memberPath(r.bioguide_id), votesTo: `/member/${r.bioguide_id}/votes?congress=${congress}`, name: p.name ?? r.bioguide_id, sortName: `${p.last_name ?? ""} ${p.name ?? ""}`,
          party: r.scoring_party, sub: chamber === "house" && p.district != null ? `${p.state}-${p.district === 0 ? tr("At large", "En general") : p.district}` : stateName(p.state), missed: r.missed, held: r.roll_calls };
      }));
    })().catch(() => live && setRows(false));
    return () => { live = false; };
  }, [chamber]);
  const sorted = useMemo(() => {
    if (!rows) return rows;
    const r = [...rows];
    if (sort === "missed") r.sort((a, z) => z.missed - a.missed || a.sortName.localeCompare(z.sortName));
    else if (sort === "share") r.sort((a, z) => z.missed / z.held - a.missed / a.held || a.sortName.localeCompare(z.sortName));
    else r.sort((a, z) => a.sortName.localeCompare(z.sortName));
    return r;
  }, [rows, sort]);
  const set = (k, v) => { const p = new URLSearchParams(params); p.set(k, v); setParams(p, { replace: true }); };
  const med = rows ? median(rows.map((r) => r.missed)) : 0;
  const medShare = rows ? median(rows.map((r) => r.missed / r.held)) : 0;
  const max = rows ? Math.max(0.0001, ...rows.map((r) => r.missed / r.held)) : 1;
  const c = CHAMBERS[chamber];
  return (
    <main className="page wide missed-votes">
      <h1>{tr("Missed votes", "Votaciones no emitidas")}</h1>
      <p className="lead">{tr(`Every member of the ${c.en}: how many roll-call votes they didn't vote on, out of those held while they served. The record doesn't say why; some absences are for illness or family.`, `Cada miembro del ${c.es}: en cuántas votaciones nominales no votó, de las celebradas mientras ocupaba el cargo. El registro no dice por qué; algunas ausencias son por enfermedad o familia.`)}</p>
      <div className="filters">
        <label>{tr("Chamber", "Cámara")}{" "}
          <select value={chamber} onChange={(e) => set("chamber", e.target.value)}>
            {Object.entries(CHAMBERS).map(([k, v]) => <option key={k} value={k}>{tr(v.en, v.es)}</option>)}
          </select>
        </label>
        <label>{tr("Order", "Orden")}{" "}
          <select value={sort} onChange={(e) => set("sort", e.target.value)}>
            <option value="name">{tr("Alphabetical", "Alfabético")}</option>
            <option value="missed">{tr("Most missed first", "Más no emitidas primero")}</option>
            <option value="share">{tr("Highest share first", "Mayor proporción primero")}</option>
          </select>
        </label>
      </div>
      {rows === null && <p>{tr("Loading…", "Cargando…")}</p>}
      {rows === false && <p className="notice">{tr("Couldn't load this right now.", "No se pudo cargar en este momento.")}</p>}
      {rows && <>
        <p className="mv-median"><strong>{tr(`The typical member missed ${med.toLocaleString()} (${pct(medShare)})`, `El miembro típico no votó en ${med.toLocaleString()} (${pct(medShare)})`)}</strong>
          <span className="fine"> · {tr(`median of ${rows.length} members; ${meta.total?.toLocaleString() ?? "?"} roll calls in the ${meta.period}`, `mediana de ${rows.length} miembros; ${meta.total?.toLocaleString() ?? "?"} votaciones nominales en el ${meta.period}`)}</span></p>
        <ol className="plain mv-list">
          {sorted.map((r) => (
            <li key={r.key} className="mv-row">
              <div className="mv-who">
                {r.to ? <Link to={r.to} className="mv-name">{r.name}</Link> : <span className="mv-name" lang="en">{r.name}</span>}
                <span className="fine">{r.party && <><PartyBadge party={r.party} /> </>}{r.sub}</span>
              </div>
              <div className="mv-bar" aria-hidden="true"><span style={{ width: `${(r.missed / r.held / max) * 100}%` }} /><i style={{ left: `${(medShare / max) * 100}%` }} /></div>
              <div className="mv-num">
                {r.votesTo ? <Link to={r.votesTo}><strong>{r.missed.toLocaleString()}</strong></Link> : <strong>{r.missed.toLocaleString()}</strong>}
                <span className="fine">{tr(`${pct(r.missed / r.held)} of ${r.held.toLocaleString()}`, `${pct(r.missed / r.held)} de ${r.held.toLocaleString()}`)}</span>
              </div>
            </li>
          ))}
        </ol>
        <p className="fine">{tr(`Bars to the same scale; the longest is ${pct(max)}. The thin line marks the median (${pct(medShare)}).`, `Barras a la misma escala; la más larga es ${pct(max)}. La línea fina marca la mediana (${pct(medShare)}).`)}</p>
        <p className="fine sources">{tr("Source: ", "Fuente: ")}{meta.source}. {tr("A member who joined or left mid-term is counted only for roll calls held while they served. ", "A un miembro que llegó o se fue a mitad de mandato solo se le cuentan las votaciones celebradas mientras ocupaba el cargo. ")}<Link to="/methods#missed-votes">{tr("How this is counted", "Cómo se cuenta")}</Link></p>
      </>}
    </main>
  );
}
