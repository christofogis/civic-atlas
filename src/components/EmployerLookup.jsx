import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { tr } from "../lib/lang.js";
import { money } from "../lib/format.js";
import { PartyTag } from "./PartyTag.jsx";
import DownloadCsv from "./DownloadCsv.jsx";
import { classifySpellings, addByMember, addPacByMember, sortRows, fecEmployerUrl, fecPacGiftsUrl, FEC_COMMITTEE_TYPE, FEC_ORG_TYPE } from "../../lib/employers.js";

// /money: look up an employer, or a company's PAC, and see every member's campaign money that matches, for the
// latest cycle and the one before. Matching is shown, never silent: the spellings (or committees) found are
// listed with a checkbox each, whole-word matches start checked, and the table adds up only the checked ones.
// Sorting is offered, not imposed: the table opens alphabetical. This block shows money only.
// Nothing here names an individual donor, and nothing links the figures to votes or hearings.

const cycleLabel = (c) => `${c - 1}–${c}`;
export const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, (i + 1) * n));

// Every row of a query, past the API's 1,000-row page.
async function allRows(build) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build().range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

async function peopleFor(ids) {
  const out = new Map();
  for (const part of chunks([...ids], 100)) {
    const { data } = await db.from("member_directory").select("bioguide_id,name,last_name,first_name,party,chamber,state,district").in("bioguide_id", part);
    for (const p of data ?? []) out.set(p.bioguide_id, { ...p, sortName: `${p.last_name ?? p.name}, ${p.first_name ?? ""}` });
  }
  return out;
}

const pct = (x) => (x == null ? "—" : x < 0.005 && x > 0 ? tr("under 1%", "menos de 1%") : `${Math.round(x * 100)}%`);

// The table, shared by both lookups. cols per cycle: total, gifts, context, share.
function ResultTable({ rows, cycles, ctxLabel, totalLabel, giftsLabel, sortKey, desc, onSort, linkFor, label, csvName, csvSpellings }) {
  const ariaSort = (k) => (sortKey === k ? (desc ? "descending" : "ascending") : undefined);
  const arrow = (k) => (sortKey === k ? (desc ? " ↓" : " ↑") : "");
  const sum = (c, f) => rows.reduce((n, r) => n + (r.byCycle[c]?.[f] ?? 0), 0);
  const sumCtx = (c) => rows.reduce((n, r) => n + (r.byCycle[c]?.itemized ?? 0), 0);
  return (
    <>
      <div className="table-scroll money-scroll" tabIndex={0} role="region" aria-label={tr("Results table, scrolls sideways", "Tabla de resultados, se desplaza hacia los lados")}>
        <table className="money-table employer-table">
          <caption className="visually-hidden">{label}</caption>
          <thead>
            <tr>
              <th scope="col" rowSpan={2}><button type="button" className="sort" onClick={() => onSort("name")}>{tr("Member", "Miembro")}{sortKey === "name" || !sortKey ? (desc && sortKey === "name" ? " ↓" : " ↑") : ""}</button></th>
              {cycles.map((c) => <th key={c} scope="colgroup" colSpan={4} className="num">{tr(`${cycleLabel(c)} cycle`, `Ciclo ${cycleLabel(c)}`)}</th>)}
            </tr>
            <tr>
              {cycles.flatMap((c) => [
                ["total", totalLabel], ["gifts", giftsLabel], ["itemized", ctxLabel], ["share", tr("Share of that total", "Parte de ese total")],
              ].map(([k, text]) => {
                const key = `${c}:${k === "gifts" ? "contributions" : k}`;
                return (
                  <th key={key} scope="col" className="num" aria-sort={ariaSort(key)}>
                    {k === "gifts" ? text : <button type="button" className="sort" onClick={() => onSort(key)}>{text}{arrow(key)}</button>}
                  </th>
                );
              }))}
            </tr>
          </thead>
          <tbody>
            <tr className="median-row">
              <th scope="row">{tr(`Total of the ${rows.length} members listed`, `Total de los ${rows.length} miembros listados`)}</th>
              {cycles.flatMap((c) => [
                <td key={`${c}t`} className="num">{money(sum(c, "total"))}</td>,
                <td key={`${c}g`} className="num">{sum(c, "contributions").toLocaleString("en-US")}</td>,
                <td key={`${c}i`} className="num">{money(sumCtx(c))}</td>,
                <td key={`${c}s`} className="num muted">—</td>,
              ])}
            </tr>
            {rows.map((r) => (
              <tr key={r.id}>
                <th scope="row"><Link to={`/member/${r.id}#money`}>{r.name}</Link> <PartyTag p={r} /></th>
                {cycles.flatMap((c) => {
                  const v = r.byCycle[c];
                  if (!v) return [<td key={`${c}-none`} colSpan={4} className="num muted">{tr("None found in this cycle", "Nada hallado en este ciclo")}</td>];
                  return [
                    <td key={`${c}t`} className="num">{money(v.total)}</td>,
                    <td key={`${c}g`} className="num">{v.contributions.toLocaleString("en-US")}</td>,
                    <td key={`${c}i`} className="num">{v.itemized == null ? tr("Not collected", "No recopilado") : money(v.itemized)}</td>,
                    <td key={`${c}s`} className="num nowrap">{pct(v.itemized > 0 ? v.total / v.itemized : null)} {[].concat(linkFor(v, c)).map((u, i, all) => <a key={u} className="fine" href={u}> FEC.gov{all.length > 1 ? ` ${i + 1}` : ""}</a>)}</td>,
                  ];
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <DownloadCsv rows={rows.flatMap((r) => cycles.filter((c) => r.byCycle[c]).map((c) => ({ r, c, v: r.byCycle[c] })))} filename={csvName}
        columns={[["Member", (x) => x.r.name], ["Bioguide ID", (x) => x.r.id], ["Party", (x) => x.r.party], ["Chamber", (x) => x.r.chamber], ["State", (x) => x.r.state],
          ["Cycle", (x) => x.c], [totalLabel, (x) => x.v.total], ["Gifts", (x) => x.v.contributions], [ctxLabel, (x) => x.v.itemized ?? ""], [csvSpellings, (x) => (x.v.spellings ?? x.v.givers ?? []).join("; ")]]} />
    </>
  );
}

function useLookup(param) {
  const [params, setParams] = useSearchParams();
  const q = (params.get(param) ?? "").slice(0, 80);
  const sortKey = params.get(`${param}-sort`) ?? "";
  const desc = params.get(`${param}-dir`) === "desc";
  const setQ = (v) => { const n = new URLSearchParams(params); if (v) n.set(param, v); else n.delete(param); n.delete(`${param}-sort`); n.delete(`${param}-dir`); setParams(n, { replace: true, preventScrollReset: true }); };
  // Sorting is offered, not imposed: a column starts high-to-low, then low-to-high, then back to alphabetical.
  const onSort = (k) => {
    const n = new URLSearchParams(params);
    const clear = () => { n.delete(`${param}-sort`); n.delete(`${param}-dir`); };
    if (k === "name") clear();
    else if (sortKey !== k) { n.set(`${param}-sort`, k); n.set(`${param}-dir`, "desc"); }
    else if (desc) n.set(`${param}-dir`, "asc");
    else clear();
    setParams(n, { replace: true, preventScrollReset: true });
  };
  return { q, sortKey, desc, setQ, onSort };
}

export function SearchBox({ q, setQ, label, placeholder, hint }) {
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);
  return (
    <form role="search" className="filters" onSubmit={(e) => { e.preventDefault(); setQ(text.trim()); }}>
      <label>{label}{" "}<input type="search" value={text} maxLength={80} placeholder={placeholder} onChange={(e) => setText(e.target.value)} /></label>
      <button type="submit">{tr("Look up", "Buscar")}</button>
      {q && <button type="button" className="link" onClick={() => setQ("")}>{tr("Clear", "Borrar")}</button>}
      <span className="fine"> {hint}</span>
    </form>
  );
}

// Checkbox list of what matched: nothing is merged, and nothing is dropped.
export function MatchList({ items, include, setInclude, id, text, more, truncated, rule }) {
  const toggle = (k) => setInclude((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const whole = items.filter((i) => i.whole), other = items.filter((i) => !i.whole);
  const all = (on, list) => setInclude((s) => { const n = new Set(s); for (const i of list) (on ? n.add(i[id]) : n.delete(i[id])); return n; });
  const row = (i) => (
    <li key={i[id]}>
      <label><input type="checkbox" checked={include.has(i[id])} onChange={() => toggle(i[id])} /> <span lang="en">{text(i)}</span></label>
      <span className="fine"> · {more(i)}</span>
    </li>
  );
  return (
    <div className="match-list">
      <p className="fine">{rule}</p>
      {truncated && <p className="notice">{tr("More than 300 spellings contain this text; the first 300 in alphabetical order are listed. Type more of the name to narrow it.", "Más de 300 variantes contienen este texto; se muestran las primeras 300 en orden alfabético. Escriba más del nombre para acotar.")}</p>}
      {whole.length > 0 && (
        <>
          <h4>{tr(`Whole-word matches (${whole.length})`, `Coincidencias de palabra completa (${whole.length})`)} <button type="button" className="link fine" onClick={() => all(true, whole)}>{tr("check all", "marcar todas")}</button> <button type="button" className="link fine" onClick={() => all(false, whole)}>{tr("clear all", "quitar todas")}</button></h4>
          <ul className="plain">{whole.map(row)}</ul>
        </>
      )}
      {other.length > 0 && (
        <>
          <h4>{tr(`Other entries containing the text (${other.length}), not included unless you check them`, `Otras entradas que contienen el texto (${other.length}), no incluidas salvo que las marque`)} <button type="button" className="link fine" onClick={() => all(true, other)}>{tr("check all", "marcar todas")}</button> <button type="button" className="link fine" onClick={() => all(false, other)}>{tr("clear all", "quitar todas")}</button></h4>
          <ul className="plain">{other.map(row)}</ul>
        </>
      )}
    </div>
  );
}

// ---- Employers ---------------------------------------------------------------------------------------------

export function EmployerLookup() {
  const { q, sortKey, desc, setQ, onSort } = useLookup("employer");
  const [st, setSt] = useState({ status: "idle" });
  const [include, setInclude] = useState(new Set());
  const [facts, setFacts] = useState({ byId: new Map(), have: new Set() });
  const [people, setPeople] = useState(new Map());
  const [coverage, setCoverage] = useState(null);

  useEffect(() => {
    db.from("finance_employer_committees").select("cycle", { count: "exact", head: true }).not("employers_fetched_at", "is", null)
      .then(async ({ count }) => {
        const { data } = await db.from("finance_employer_committees").select("cycle").not("employers_fetched_at", "is", null).order("cycle", { ascending: false }).limit(1);
        setCoverage({ count: count ?? 0, latest: data?.[0]?.cycle ?? null });
      }, () => setCoverage({ count: 0, latest: null }));
  }, []);

  useEffect(() => {
    setInclude(new Set()); setFacts({ byId: new Map(), have: new Set() });
    if (q.length < 3) { setSt({ status: q ? "short" : "idle" }); return; }
    let live = true;
    setSt({ status: "loading" });
    (async () => {
      const { data, error } = await db.rpc("employer_spellings", { q, lim: 300 });
      if (error) throw error;
      const truncated = data.length > 300;
      const items = classifySpellings(q, data.slice(0, 300).map((r) => ({ id: r.employer_id, employer: r.employer, members: Number(r.members), total: Number(r.total) })));
      if (live) { setSt({ status: "done", items, truncated }); setInclude(new Set(items.filter((i) => i.whole).map((i) => i.id))); }
    })().catch(() => live && setSt({ status: "error" }));
    return () => { live = false; };
  }, [q]);

  // Load each checked spelling's rows once.
  useEffect(() => {
    if (st.status !== "done") return;
    const need = [...include].filter((id) => !facts.have.has(id));
    if (!need.length) return;
    let live = true;
    (async () => {
      const got = [];
      for (const part of chunks(need, 100)) {
        got.push(...await allRows(() => db.from("finance_employer_totals").select("employer_id,total,contributions,cc:finance_employer_committees(committee_id,cycle,bioguide_id,itemized_individual)")
          .in("employer_id", part).order("employer_id").order("committee_cycle_id")));
      }
      const ids = new Set(got.map((f) => f.cc?.bioguide_id).filter(Boolean));
      const p = await peopleFor([...ids].filter((i) => !people.has(i)));
      if (!live) return;
      setPeople((old) => new Map([...old, ...p]));
      setFacts((old) => {
        const have = new Set(old.have); need.forEach((id) => have.add(id));
        return { byId: new Map([...old.byId, ...need.map((id) => [id, got.filter((f) => f.employer_id === id)])]), have };
      });
    })().catch(() => live && setSt({ status: "error" }));
    return () => { live = false; };
  }, [include, st.status]);   // eslint-disable-line react-hooks/exhaustive-deps

  const names = useMemo(() => new Map((st.items ?? []).map((i) => [i.id, i.employer])), [st.items]);
  const { rows, cycles, loading } = useMemo(() => {
    const picked = [...include];
    const loading = picked.some((id) => !facts.have.has(id));
    const all = picked.flatMap((id) => facts.byId.get(id) ?? []);
    const by = addByMember(all, names, include);
    const cyc = [...new Set(all.map((f) => f.cc?.cycle).filter(Boolean))].sort((a, z) => z - a);
    const list = [...by].filter(([id]) => people.has(id)).map(([id, byCycle]) => ({ id, ...people.get(id), byCycle }));
    return { rows: sortRows(list, sortKey, desc), cycles: cyc, loading };
  }, [include, facts, names, people, sortKey, desc]);

  const checked = (st.items ?? []).filter((i) => include.has(i.id));
  return (
    <div className="lookup">
      <SearchBox q={q} setQ={setQ} label={tr("Employer", "Empleador")} placeholder="NVIDIA"
        hint={tr("At least 3 letters. Searches the employer text donors wrote on their forms.", "Al menos 3 letras. Busca en el texto de empleador que los donantes escribieron en sus formularios.")} />
      {st.status === "short" && <p className="fine">{tr("Type at least 3 characters.", "Escriba al menos 3 caracteres.")}</p>}
      {st.status === "loading" && <p>{tr("Looking…", "Buscando…")}</p>}
      {st.status === "error" && <p className="notice">{tr("Couldn't run this lookup right now. Try again shortly.", "No se pudo hacer esta búsqueda en este momento. Inténtelo de nuevo en un momento.")}</p>}
      {st.status === "done" && st.items.length === 0 && (
        <p>{coverage && coverage.count === 0
          ? tr("The employer lists haven't been loaded yet, so there is nothing to search. They are read from the FEC over several days after each new cycle starts.", "Las listas de empleadores aún no se han cargado, así que no hay nada que buscar. Se leen de la FEC durante varios días después de que comienza cada ciclo.")
          : tr(`No donor-written employer contains "${q}" in the committees read so far. Employers are written by donors, so try a shorter or different spelling. Only itemized contributions (over $200 in a cycle) are covered.`, `Ningún empleador escrito por donantes contiene "${q}" en los comités leídos hasta ahora. Los escriben los donantes, así que pruebe una variante más corta o distinta. Solo se cubren las contribuciones detalladas (más de $200 en un ciclo).`)}</p>
      )}
      {st.status === "done" && st.items.length > 0 && (
        <>
          <h3>{tr("Spellings found", "Variantes encontradas")}</h3>
          <MatchList items={st.items} include={include} setInclude={setInclude} id="id" text={(i) => i.employer} truncated={st.truncated}
            more={(i) => tr(`${i.members} member${i.members === 1 ? "" : "s"}, ${money(i.total)} in all cycles read`, `${i.members} miembro${i.members === 1 ? "" : "s"}, ${money(i.total)} en todos los ciclos leídos`)}
            rule={tr("Each line is an employer exactly as donors wrote it on their forms. Spellings are never combined for you: those where the words you typed appear as whole words start checked, the rest are listed unchecked, and the table below adds up only the ones checked.", "Cada línea es un empleador tal como lo escribieron los donantes en sus formularios. Las variantes nunca se combinan por usted: las que contienen las palabras que escribió como palabras completas comienzan marcadas, las demás se listan sin marcar, y la tabla de abajo suma solo las marcadas.")} />
          <h3>{tr("Members whose campaign committees received these contributions", "Miembros cuyos comités de campaña recibieron estas contribuciones")}</h3>
          {checked.length === 0 ? <p>{tr("Check at least one spelling above.", "Marque al menos una variante arriba.")}</p>
            : loading ? <p>{tr("Loading…", "Cargando…")}</p>
            : rows.length === 0 ? <p>{tr("No member's committee received itemized contributions from people listing these spellings.", "Ningún comité de miembro recibió contribuciones detalladas de personas que indicaron estas variantes.")}</p>
            : (
              <>
                <p className="fine" aria-live="polite">
                  {tr(`${rows.length} member${rows.length === 1 ? "" : "s"}, ${sortKey && sortKey !== "name" ? "sorted by the column you chose" : "in alphabetical order"}. Members whose committees show none are not listed. Tap a heading to sort by it.`,
                    `${rows.length} miembro${rows.length === 1 ? "" : "s"}, ${sortKey && sortKey !== "name" ? "ordenados por la columna elegida" : "en orden alfabético"}. No se listan los miembros cuyos comités no muestran nada. Toque un encabezado para ordenar.`)}
                </p>
                <ResultTable rows={rows} cycles={cycles} sortKey={sortKey || "name"} desc={desc} onSort={onSort}
                  totalLabel={tr("From these employers", "De estos empleadores")} giftsLabel={tr("Gifts", "Donaciones")}
                  ctxLabel={tr("All itemized gifts from individuals", "Todas las donaciones detalladas de personas")}
                  label={tr(`Itemized contributions from people listing the checked employers, to each member's campaign committee`, "Contribuciones detalladas de personas que indicaron los empleadores marcados, al comité de campaña de cada miembro")}
                  linkFor={(v, c) => fecEmployerUrl(v.committeeId, c, v.spellings)} csvName={`employer-${q.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`} csvSpellings="Spellings as filed" />
              </>
            )}
        </>
      )}
      <div className="fine lookup-notes">
        <p><strong>{tr("Reading these numbers.", "Cómo leer estas cifras.")}</strong> {tr("Companies can't give to federal campaigns. These are gifts from individual people, who give their own money; the employer is whatever the donor wrote on the form, and the FEC doesn't verify it. A person listing an employer isn't acting for it, and the table doesn't say they were.", "Las empresas no pueden donar a campañas federales. Estas son donaciones de personas, que dan su propio dinero; el empleador es lo que el donante escribió en el formulario y la FEC no lo verifica. Que una persona indique un empleador no significa que actúe en su nombre, y la tabla no lo afirma.")}</p>
        <p>{tr("Only itemized contributions are covered: donors who gave more than $200 in the cycle to the committee. Smaller gifts have no employer on file. The last column of each cycle compares with all of the committee's itemized gifts from individuals, so a total can be read against the size of the campaign's own fundraising. No donor is named here; the FEC.gov links open the FEC's own itemized records.", "Solo se cubren las contribuciones detalladas: donantes que dieron más de $200 en el ciclo al comité. Las donaciones menores no tienen empleador registrado. La última columna de cada ciclo compara con todas las donaciones detalladas de personas al comité, para leer un total frente al tamaño de la recaudación de la propia campaña. Aquí no se nombra a ningún donante; los enlaces a FEC.gov abren los registros detallados de la propia FEC.")}</p>
        <p>{coverage?.count > 0
          ? tr(`${coverage.count.toLocaleString("en-US")} campaign committee-cycles have been read so far, for each serving member's committee for the chamber they serve in, in the latest cycle with money and the one before. `, `Hasta ahora se han leído ${coverage.count.toLocaleString("es-US")} comités de campaña por ciclo, el de cada miembro en funciones para la cámara en la que sirve, en el último ciclo con dinero y el anterior. `)
          : ""}
          <Link to="/methods#employer-lookup">{tr("How the lookup works and what it can't show", "Cómo funciona la búsqueda y qué no puede mostrar")}</Link>.</p>
      </div>
    </div>
  );
}

// ---- Company PACs ------------------------------------------------------------------------------------------

export function PacLookup() {
  const { q, sortKey, desc, setQ, onSort } = useLookup("pac");
  const [st, setSt] = useState({ status: "idle" });
  const [include, setInclude] = useState(new Set());
  const [gifts, setGifts] = useState({ rows: [], for: "" });
  const [people, setPeople] = useState(new Map());
  const [context, setContext] = useState(new Map());

  useEffect(() => {
    setInclude(new Set()); setGifts({ rows: [], for: "" });
    if (q.length < 3) { setSt({ status: q ? "short" : "idle" }); return; }
    let live = true;
    setSt({ status: "loading" });
    (async () => {
      const { data, error } = await db.rpc("pac_search", { q, lim: 100 });
      if (error) throw error;
      const items = classifySpellings(q, data.slice(0, 100).map((r) => ({ ...r, members: Number(r.members), total: Number(r.total) })), (x) => [x.name, x.connected_org ?? ""]);
      if (live) { setSt({ status: "done", items, truncated: data.length > 100 }); setInclude(new Set(items.filter((i) => i.whole).map((i) => i.committee_id))); }
    })().catch(() => live && setSt({ status: "error" }));
    return () => { live = false; };
  }, [q]);

  const key = [...include].sort().join(",");
  useEffect(() => {
    if (st.status !== "done" || !include.size) { setGifts({ rows: [], for: key }); return; }
    let live = true;
    (async () => {
      const rows = [];
      for (const part of chunks([...include], 50)) rows.push(...await allRows(() => db.from("finance_pac_gifts").select("giver_committee_id,cycle,recipient_committee_id,fec_candidate_id,bioguide_id,total,contributions").in("giver_committee_id", part).order("giver_committee_id").order("cycle").order("recipient_committee_id")));
      const p = await peopleFor([...new Set(rows.map((r) => r.bioguide_id).filter(Boolean))]);
      const ctx = new Map();
      for (const part of chunks([...new Set(rows.map((r) => r.fec_candidate_id))], 100)) {
        const { data } = await db.from("finance_summaries").select("fec_candidate_id,cycle,pac_contributions").in("fec_candidate_id", part);
        for (const s of data ?? []) ctx.set(`${s.fec_candidate_id}|${s.cycle}`, s.pac_contributions == null ? null : Number(s.pac_contributions));
      }
      if (live) { setPeople(p); setContext(ctx); setGifts({ rows, for: key }); }
    })().catch(() => live && setSt({ status: "error" }));
    return () => { live = false; };
  }, [key, st.status]);   // eslint-disable-line react-hooks/exhaustive-deps

  const loading = gifts.for !== key;
  const { rows, cycles } = useMemo(() => {
    const by = addPacByMember(gifts.rows, include);
    const candOf = new Map(gifts.rows.map((r) => [`${r.bioguide_id}|${r.cycle}`, r.fec_candidate_id]));
    const cyc = [...new Set(gifts.rows.map((r) => r.cycle))].sort((a, z) => z - a);
    const list = [...by].filter(([id]) => people.has(id)).map(([id, byCycle]) => {
      for (const [c, v] of Object.entries(byCycle)) v.itemized = context.get(`${candOf.get(`${id}|${c}`)}|${c}`) ?? null;
      return { id, ...people.get(id), byCycle };
    });
    return { rows: sortRows(list, sortKey, desc), cycles: cyc };
  }, [gifts, include, people, context, sortKey, desc]);

  const label = (i) => i.name;
  return (
    <div className="lookup">
      <SearchBox q={q} setQ={setQ} label={tr("Company or committee name", "Empresa o nombre del comité")} placeholder="NVIDIA"
        hint={tr("At least 3 letters. Searches committee names and the connected organization the FEC lists.", "Al menos 3 letras. Busca en los nombres de comités y en la organización conectada que lista la FEC.")} />
      {st.status === "short" && <p className="fine">{tr("Type at least 3 characters.", "Escriba al menos 3 caracteres.")}</p>}
      {st.status === "loading" && <p>{tr("Looking…", "Buscando…")}</p>}
      {st.status === "error" && <p className="notice">{tr("Couldn't run this lookup right now. Try again shortly.", "No se pudo hacer esta búsqueda en este momento. Inténtelo de nuevo en un momento.")}</p>}
      {st.status === "done" && st.items.length === 0 && (
        <p>{tr(`No committee with a connected organization matching "${q}" has given to a member's campaign committee in the data loaded. Committees the FEC lists without a connected organization (most super PACs and leadership PACs) are not in this lookup. A company may have no PAC.`, `Ningún comité con una organización conectada que coincida con "${q}" ha dado al comité de campaña de un miembro en los datos cargados. Los comités que la FEC lista sin organización conectada (la mayoría de los super PAC y PAC de liderazgo) no están en esta búsqueda. Es posible que una empresa no tenga PAC.`)}</p>
      )}
      {st.status === "done" && st.items.length > 0 && (
        <>
          <h3>{tr("Committees found", "Comités encontrados")}</h3>
          <MatchList items={st.items} include={include} setInclude={setInclude} id="committee_id" text={label} truncated={false}
            more={(i) => <>{i.connected_org && <>{tr("connected organization", "organización conectada")}: <span lang="en">{i.connected_org}</span> · </>}
              {FEC_COMMITTEE_TYPE[i.committee_type] ?? i.committee_type ?? "—"}{i.org_type && <> · {FEC_ORG_TYPE[i.org_type] ?? i.org_type}</>} · {tr(`${i.members} member${i.members === 1 ? "" : "s"}, ${money(i.total)}`, `${i.members} miembro${i.members === 1 ? "" : "s"}, ${money(i.total)}`)} · <a href={`https://www.fec.gov/data/committee/${i.committee_id}/`}>FEC.gov</a></>}
            rule={tr("Each line is a committee as the FEC records it, with the FEC's own committee and organization categories (the site adds none). Committees whose name or connected organization contains the words you typed as whole words start checked; the rest are listed unchecked, and the table adds up only the checked ones.", "Cada línea es un comité tal como lo registra la FEC, con las categorías de comité y de organización de la propia FEC (el sitio no añade ninguna). Los comités cuyo nombre u organización conectada contiene las palabras escritas como palabras completas comienzan marcados; los demás se listan sin marcar, y la tabla suma solo los marcados.")} />
          <h3>{tr("Members whose campaign committees received gifts from the checked committees", "Miembros cuyos comités de campaña recibieron donaciones de los comités marcados")}</h3>
          {include.size === 0 ? <p>{tr("Check at least one committee above.", "Marque al menos un comité arriba.")}</p>
            : loading ? <p>{tr("Loading…", "Cargando…")}</p>
            : rows.length === 0 ? <p>{tr("None of the checked committees gave to a member's campaign committee in the cycles loaded.", "Ninguno de los comités marcados dio al comité de campaña de un miembro en los ciclos cargados.")}</p>
            : (
              <>
                <p className="fine" aria-live="polite">{tr(`${rows.length} member${rows.length === 1 ? "" : "s"}, ${sortKey && sortKey !== "name" ? "sorted by the column you chose" : "in alphabetical order"}. Tap a heading to sort by it.`, `${rows.length} miembro${rows.length === 1 ? "" : "s"}, ${sortKey && sortKey !== "name" ? "ordenados por la columna elegida" : "en orden alfabético"}. Toque un encabezado para ordenar.`)}</p>
                <ResultTable rows={rows} cycles={cycles} sortKey={sortKey || "name"} desc={desc} onSort={onSort}
                  totalLabel={tr("From these committees", "De estos comités")} giftsLabel={tr("Gifts", "Donaciones")}
                  ctxLabel={tr("All contributions from PACs and other non-party committees", "Todas las contribuciones de PAC y otros comités que no son de partido")}
                  label={tr("Gifts from the checked committees to each member's campaign committee", "Donaciones de los comités marcados al comité de campaña de cada miembro")}
                  linkFor={(v, c) => [...new Set(v.givers)].map((g) => fecPacGiftsUrl(g, v.recipientId, c))} csvName={`pac-${q.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`} csvSpellings="Committee IDs" />
              </>
            )}
        </>
      )}
      <div className="fine lookup-notes">
        <p>{tr("A PAC is a separate committee that raises money from individuals connected to a company, union or group, and gives to campaigns within federal limits. Amounts are what the giving committee reported giving the member's campaign committee, net of refunds it reported, and include in-kind gifts. The last column of each cycle compares with the FEC's total of contributions to that campaign from PACs and other non-party committees (a different count from the giving committees' own reports, so it can differ slightly). Only committees that name a connected organization are searchable.", "Un PAC es un comité aparte que recauda dinero de personas vinculadas a una empresa, sindicato o grupo, y da a campañas dentro de los límites federales. Los montos son lo que el comité donante reportó haber dado al comité de campaña del miembro, neto de los reembolsos que reportó, e incluyen donaciones en especie. La última columna de cada ciclo compara con el total de la FEC de contribuciones a esa campaña de PAC y otros comités que no son de partido (un conteo distinto de los informes de los comités donantes, por lo que puede diferir un poco). Solo se pueden buscar los comités que indican una organización conectada.")}</p>
        <p><Link to="/methods#employer-lookup">{tr("How the lookup works and what it can't show", "Cómo funciona la búsqueda y qué no puede mostrar")}</Link>.</p>
      </div>
    </div>
  );
}
