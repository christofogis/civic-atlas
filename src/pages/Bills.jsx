import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { billStatus } from "../../lib/billStatus.js";
import { useOverride } from "../lib/useOverride.js";
import BillStatusPill from "../components/BillStatusPill.jsx";
import { db } from "../lib/db.js";
import { NotesList, Ref } from "../components/Notes.jsx";
import DownloadCsv from "../components/DownloadCsv.jsx";
import { POLICY_AREAS, areaName } from "../lib/policyAreas.js";
import { congressOn, congressYears } from "../../lib/congress.js";
import { ordinal, date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import Clamp from "../components/Clamp.jsx";
import { billTrack, trackShort } from "../../lib/billTrack.js";
import { STAGES, STAGE_KEYS, REACHED, stageByKey, stagesTotal, applyStage, rangeDates, RANGES, billStage } from "../../lib/billStages.js";
import { PlainLead } from "../components/PlainSummary.jsx";
import { usePlainSummaries, plainFilter, plainKey } from "../lib/plainSummaries.js";
import { Empty } from "../components/SectionCard.jsx";
import MemberLink from "../components/MemberLink.jsx";
import BillLink from "../components/BillLink.jsx";
import { Explain } from "../components/Explain.jsx";
import MatchedName from "../components/MatchedName.jsx";
import { memberPath } from "../lib/paths.js";
import { BILL_TYPES, parseBillQuery, prefixTsquery, rankBills, congressesSince118 } from "../lib/suggest.js";
import { searchBillTitles } from "../lib/suggestData.js";
import { billName } from "../../lib/billTitles.js";

// /bills: bills whose latest action falls in a date range, grouped by how far each has gone
// (lib/billStages.js), furthest first; most recent action first within a group. Each group is
// its own small query on the bills indexes, with a count and "Show more"; nothing loads all bills.
// A search box finds a bill by number or any of its titles (and acronyms of them), every Congress.

const CURRENT = congressOn();
// Coverage starts with the 118th Congress.
const CONGRESS_OPTIONS = Array.from({ length: CURRENT - 117 }, (_, i) => CURRENT - i);
const FIRST = 5, MORE = 25;
const COLS = "congress,bill_type,number,title,short_title,name,introduced_date,latest_action_date,policy_area,sponsor_bioguide_id,"
  + "reported_date,passed_house_date,failed_house_date,passed_senate_date,failed_senate_date,presented_date,vetoed_date,became_law_date,law_number";
const STAGE_COLS = "congress,bill_type,number,reported_date,passed_house_date,failed_house_date,passed_senate_date,failed_senate_date,presented_date,vetoed_date,became_law_date,law_number";
// Other orders, kept for old links and the "More" menu; the default groups by stage.
const SORTS = {
  introduced: { label: "Most recently introduced", es: "Presentados más recientemente" },
  lobbying: { label: "Most organizations lobbying", es: "Más organizaciones haciendo cabildeo" },
};
const RANGE_LABEL = {
  "7d": ["Last 7 days", "Últimos 7 días"], "30d": ["Last 30 days", "Últimos 30 días"],
  congress: ["Whole Congress", "Todo el Congreso"], custom: ["Custom dates", "Fechas a elegir"],
};
const keyOf = (b) => plainKey(b.congress, b.bill_type, b.number);
const today = () => new Date().toLocaleDateString("en-CA");

// Sponsor (party and seat on the day introduced) and, where missing, milestone dates for a set of
// rows: one request each, by key.
async function decorate(rows) {
  if (!rows.length) return rows;
  const groups = plainFilter(rows);
  const needStages = rows.some((r) => !("became_law_date" in r));
  const get = async (table, cols) => {
    const out = new Map();
    for (let i = 0; i < groups.length; i += 8) {
      const { data, error } = await db.from(table).select(cols).or(groups.slice(i, i + 8).join(","));
      if (error) return out;   // extras: the rows still show without them
      for (const r of data ?? []) out.set(keyOf(r), r);
    }
    return out;
  };
  const [sponsors, stages] = await Promise.all([
    rows.some((r) => !r.sponsor_name) ? get("bill_sponsor_details", "congress,bill_type,number,bioguide_id,name,party,chamber,state,district") : new Map(),
    needStages ? get("bills", STAGE_COLS) : new Map(),
  ]);
  return rows.map((r) => {
    const s = sponsors.get(keyOf(r));
    return {
      ...stages.get(keyOf(r)), ...r,
      ...(s ? { sponsor_bioguide_id: s.bioguide_id, sponsor_name: s.name, sponsor_party: s.party, sponsor_chamber: s.chamber, sponsor_state: s.state, sponsor_district: s.district } : {}),
    };
  });
}

// Read the URL. Old links (?congress=&issue=&sort=&sponsor=) keep their meaning: a past Congress,
// a sponsor or an old sort shows the whole Congress unless a range is given.
function readParams(params) {
  const sponsor = /^[A-Z]\d{6}$/.test(params.get("sponsor") ?? "") ? params.get("sponsor") : "";
  const allCongresses = Boolean(sponsor) && !params.get("congress");
  const congress = Number(params.get("congress")) || CURRENT;
  const sort = SORTS[params.get("sort")] ? params.get("sort") : "";
  const range = RANGES.includes(params.get("range")) ? params.get("range")
    : (params.get("congress") && congress !== CURRENT) || sponsor || sort ? "congress" : "30d";
  return {
    sponsor, allCongresses, congress, sort, range,
    from: params.get("from") ?? "", to: params.get("to") ?? "",
    issue: params.get("issue") ?? "",
    // kind=law: only the kinds that can become law, so a list matches the counts that link here (home, /congress).
    kind: params.get("kind") === "law" ? "law" : "",
    stage: STAGE_KEYS.includes(params.get("stage")) ? params.get("stage") : "",
    reached: REACHED[params.get("reached")] && !STAGE_KEYS.includes(params.get("stage")) ? params.get("reached") : "",
    q: (params.get("q") ?? "").trim(),
  };
}

// The common filters on a bills query.
function filtered(q, f, { dates = true } = {}) {
  if (!f.allCongresses) q = q.eq("congress", f.congress);
  if (f.sponsor) q = q.eq("sponsor_bioguide_id", f.sponsor);
  if (f.issue) q = q.eq("policy_area", f.issue);
  if (f.kind) q = q.in("bill_type", ["hr", "s", "hjres", "sjres"]);
  if (dates) {
    const { from, to } = rangeDates(f.range, { today: today(), from: f.from, to: f.to });
    if (from) q = q.gte("latest_action_date", from);
    if (to) q = q.lte("latest_action_date", to);
  }
  return q;
}

// One stage's rows, from `offset`, with the stage's total. `count` only: no rows (a closed group).
async function stageRows(f, key, offset, n) {
  let q = db.from("bills").select(COLS, { count: "exact", head: n === 0 });
  q = applyStage(filtered(q, f), key);
  if (n > 0) q = q.order("latest_action_date", { ascending: false, nullsFirst: false }).order("number").range(offset, offset + n - 1);
  const { data, error, count } = await q;
  if (error) throw error;
  return { rows: data ?? [], count: count ?? 0 };
}

// A flat list (old sorts): most recently introduced, or most organizations lobbying.
async function flatRows(f, offset, n) {
  const lobby = f.sort === "lobbying";
  let q = db.from(lobby ? "bill_list_lobbied" : "bills").select(lobby
    ? "congress,bill_type,number,title,short_title,name,latest_action_date,policy_area,sponsor_bioguide_id,sponsor_name,sponsor_party,sponsor_chamber,sponsor_state,sponsor_district,lobbying_clients"
    : COLS, { count: "exact" });
  q = filtered(q, f);
  if (f.stage) q = applyStage(q, f.stage);
  q = q.order(lobby ? "lobbying_clients" : "introduced_date", { ascending: false, nullsFirst: false }).order("number").range(offset, offset + n - 1);
  const { data, error, count } = await q;
  if (error) throw error;
  return { rows: data ?? [], count: count ?? 0 };
}

// Search: a bill number (every Congress since 2023), or any title or acronym of one.
async function searchRows(text) {
  const ref = parseBillQuery(text);
  if (ref) {
    const { data, error } = await db.from("bills").select(COLS).in("congress", congressesSince118(CURRENT))
      .in("bill_type", ref.bill_type ? [ref.bill_type] : BILL_TYPES).eq("number", ref.number).order("congress", { ascending: false }).limit(30);
    if (error) throw error;
    return { rows: data, byNumber: true };
  }
  const viaTitles = await searchBillTitles(text, { limit: 50 });
  if (viaTitles) return { rows: rankBills(viaTitles, text, 50), byNumber: false };
  // Until bill_titles exists: the short and official titles on the bills table.
  const tsq = prefixTsquery(text);
  if (!tsq) return { rows: [], byNumber: false };
  const { data, error } = await db.from("bills").select(COLS).textSearch("search", tsq, { config: "english" })
    .order("latest_action_date", { ascending: false, nullsFirst: false }).limit(50);
  if (error) throw error;
  return { rows: rankBills(data, text, 50), byNumber: false };
}

function BillRow({ b, plain, stageLine = false, lobbying = false }) {
  const line = stageLine && "became_law_date" in b ? trackShort(billTrack(b), date) : null;
  const override = useOverride(b);
  const status = "became_law_date" in b ? billStatus(b, undefined, override) : null;
  return (
    <li className={`bill-row${status ? ` bs-${status}` : ""}`}>
      <div className="bill-row-head bs-head"><div><BillLink b={b} />{b.congress !== CURRENT && <span className="fine"> ({ordinal(b.congress)})</span>}{" "}
        <Clamp lines={2}>{billName(b)}</Clamp></div><BillStatusPill status={status} /></div>
      {/* Both chambers overrode the veto: it is law now, though the record's law date and number come later, so the
          row stays under "Vetoed" until then (Chris, Dec 17, 2026: H.R. 185 read "Became law" under "Vetoed"). */}
      {b.vetoed_date && !b.became_law_date && override === "both" && (
        <p className="fine bill-row-note">{tr(`Vetoed ${date(b.vetoed_date)}; both chambers then voted to override, so it became law. It moves to "Became law" when Congress.gov adds the law number.`,
          `Vetado el ${date(b.vetoed_date)}; luego ambas cámaras votaron para anular el veto, así que se convirtió en ley. Pasará a "Se convirtió en ley" cuando Congress.gov agregue el número de ley.`)}
          {" "}<Link to={`/bill/${b.congress}/${b.bill_type}/${b.number}#what-next`}>{tr("The override votes", "Las votaciones para anular el veto")}</Link></p>
      )}
      <MatchedName b={b} />
      <PlainLead map={plain} bill={b} />
      <div className="fine bill-row-meta">
        {b.sponsor_bioguide_id && b.sponsor_name && <>{tr("Sponsor", "Patrocinador")}: <MemberLink p={{ bioguide_id: b.sponsor_bioguide_id, name: b.sponsor_name, party: b.sponsor_party, chamber: b.sponsor_chamber, state: b.sponsor_state, district: b.sponsor_district }} withTag /> · </>}
        {tr("Latest action", "Última acción")} {date(b.latest_action_date)}
        {line && <> · {tr(line.en, line.es)}</>}
        {lobbying && <> · {tr(`${b.lobbying_clients.toLocaleString()} organizations lobbying`, `${b.lobbying_clients.toLocaleString()} organizaciones haciendo cabildeo`)}</>}
      </div>
    </li>
  );
}

export default function Bills() {
  const [params, setParams] = useSearchParams();
  const f = readParams(params);
  const fKey = JSON.stringify(f);
  const [groups, setGroups] = useState({});        // stage -> { rows, count, status }
  const [flat, setFlat] = useState({ status: "idle", rows: [], count: 0 });
  const [openIntro, setOpenIntro] = useState(false);
  const [emptyCongress, setEmptyCongress] = useState(false);
  const [input, setInput] = useState(f.q);
  const gen = useRef(0);
  const mode = f.q ? "search" : f.sort ? "flat" : "stages";
  const shownStages = f.stage ? [f.stage] : f.reached ? REACHED[f.reached] : STAGE_KEYS;
  const allRows = mode === "stages" ? shownStages.flatMap((k) => groups[k]?.rows ?? []) : flat.rows;
  const plain = usePlainSummaries(allRows);

  const set = (changes) => {
    const n = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) { if (v) n.set(k, v); else n.delete(k); }
    if ("stage" in changes) n.delete("reached");
    n.delete("page");
    setParams(n);
  };
  useEffect(() => { setInput(f.q); }, [f.q]);

  // Load the first rows of every group (and the count of the closed "Introduced only"), or the
  // flat list, or the search results, whenever a control changes.
  useEffect(() => {
    const g = ++gen.current;
    setEmptyCongress(false);
    if (mode === "search") {
      setFlat((s) => ({ ...s, status: "loading" }));
      searchRows(f.q).then(async (r) => { const rows = await decorate(r.rows); if (g === gen.current) setFlat({ status: "done", rows, count: rows.length, byNumber: r.byNumber }); })
        .catch(() => g === gen.current && setFlat({ status: "error", rows: [], count: 0 }));
      return;
    }
    if (mode === "flat") {
      setFlat((s) => ({ ...s, status: "loading" }));
      flatRows(f, 0, MORE).then(async (r) => { const rows = await decorate(r.rows); if (g === gen.current) setFlat({ status: "done", rows, count: r.count }); })
        .catch(() => g === gen.current && setFlat({ status: "error", rows: [], count: 0 }));
      return;
    }
    setGroups((prev) => Object.fromEntries(shownStages.map((k) => [k, { ...(prev[k] ?? { rows: [], count: null }), status: "loading" }])));
    Promise.all(shownStages.map((k) => {
      const closed = k === "introduced" && !f.stage && !openIntro;
      return stageRows(f, k, 0, closed ? 0 : FIRST).then((r) => [k, { ...r, status: "done" }], () => [k, { rows: [], count: null, status: "error" }]);
    })).then(async (pairs) => {
      const rows = await decorate(pairs.flatMap(([, v]) => v.rows));
      const byKey = new Map(rows.map((r) => [keyOf(r), r]));
      if (g !== gen.current) return;
      setGroups(Object.fromEntries(pairs.map(([k, v]) => [k, { ...v, rows: v.rows.map((r) => byKey.get(keyOf(r)) ?? r) }])));
      // A new Congress (Jan 3) has no bills until members introduce them and GovInfo publishes them.
      if (pairs.every(([, v]) => v.status === "done" && v.count === 0) && f.congress === CURRENT && !f.allCongresses) {
        const { count } = await db.from("bills").select("number", { count: "exact", head: true }).eq("congress", CURRENT);
        if (g === gen.current && count === 0) setEmptyCongress(true);
      }
    });
    // openIntro is handled by openIntroduced (no reload of the other groups).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fKey]);
  useEffect(() => { setOpenIntro(false); }, [fKey]);

  // "Show more" in one group (or the flat list).
  const more = async (k) => {
    const g = gen.current;
    if (!k) {
      const r = await flatRows(f, flat.rows.length, MORE).catch(() => null);
      if (r && g === gen.current) { const rows = await decorate(r.rows); setFlat((s) => ({ ...s, rows: [...s.rows, ...rows] })); }
      return;
    }
    const cur = groups[k];
    setGroups((s) => ({ ...s, [k]: { ...cur, status: "more" } }));
    const r = await stageRows(f, k, cur.rows.length, MORE).catch(() => null);
    const rows = r ? await decorate(r.rows) : [];
    if (g === gen.current) setGroups((s) => ({ ...s, [k]: { ...cur, rows: [...cur.rows, ...rows], count: r?.count ?? cur.count, status: "done" } }));
  };
  // "Introduced only" is closed at first (it holds most bills); its rows load when it opens.
  const openIntroduced = (isOpen) => {
    setOpenIntro(isOpen);
    if (isOpen && !(groups.introduced?.rows.length) && groups.introduced?.count) more("introduced");
  };

  const rangeText = (() => {
    const { from, to } = rangeDates(f.range, { today: today(), from: f.from, to: f.to });
    if (!from && !to) return f.allCongresses ? tr("every Congress", "todos los Congresos") : tr(`the ${ordinal(f.congress)} Congress`, `el ${ordinal(f.congress)} Congreso`);
    return tr(`latest action ${from ? `from ${date(from)}` : ""}${to ? ` through ${date(to)}` : " to today"}`,
      `última acción ${from ? `desde el ${date(from)}` : ""}${to ? ` hasta el ${date(to)}` : " hasta hoy"}`);
  })();
  const total = stagesTotal(groups, shownStages);   // null while loading or when a group failed: no number is shown
  const failedStages = shownStages.filter((k) => groups[k]?.status === "error");
  const loading = mode === "stages" ? shownStages.some((k) => groups[k]?.status === "loading") : flat.status === "loading";

  const group = (k) => {
    const s = stageByKey(k), st = groups[k];
    if (!st || st.count == null || (st.count === 0 && !f.stage)) return null;   // a failed group has no count; the notice names it
    const list = (
      <>
        {s.note && <p className="fine stage-note">{tr(s.note.en, s.note.es)}</p>}
        {st.count === 0 ? <Empty>{tr("No bills at this stage in these dates.", "Ningún proyecto en esta etapa en estas fechas.")}</Empty>
          : <ul className="bill-rows">{st.rows.map((b) => <BillRow key={keyOf(b)} b={b} plain={plain} />)}</ul>}
        {st.rows.length > 0 && st.rows.length < st.count && (
          <p><button type="button" className="link" disabled={st.status === "more" || loading} onClick={() => more(k)}>
            {tr(`Show more (${(st.count - st.rows.length).toLocaleString()} more)`, `Mostrar más (${(st.count - st.rows.length).toLocaleString()} más)`)}</button></p>
        )}
      </>
    );
    if (k === "introduced" && !f.stage) {
      return (
        <details key={k} className="fold fold-inline stage-group" open={openIntro || undefined} onToggle={(e) => openIntroduced(e.currentTarget.open)}>
          <summary><span className="fold-title">{tr(s.en, s.es)}<span className="fold-count">{st.count.toLocaleString()}</span></span>
            <span className="fold-summary">{tr("Introduced and referred to committee, with no later step in the record", "Presentados y remitidos a comité, sin un paso posterior en el registro")}</span></summary>
          <div className="fold-body">{openIntro && list}</div>
        </details>
      );
    }
    return (
      <section key={k} className="stage-group">
        <h2>{tr(s.en, s.es)}<span className="fold-count">{st.count.toLocaleString()}</span></h2>
        {list}
      </section>
    );
  };

  return (
    <main className="page wide">
      <h1>{tr("Bills", "Proyectos de ley")}<Ref id="src" text={<>{tr("Source: GovInfo Bill Status (Library of Congress). Stages are the milestone dates in that record", "Fuente: GovInfo Bill Status (Biblioteca del Congreso). Las etapas son las fechas clave de ese registro")}{" "}
        (<Link to="/methods#bill-list">{tr("how bills are grouped", "cómo se agrupan")}</Link>).
        {f.sort === "lobbying" && <> {tr("Lobbying counts are organizations whose LD-2 reports name the bill", "Los conteos de cabildeo son organizaciones cuyos informes LD-2 mencionan el proyecto")}{" "}
          (<Link to="/methods#lobbying">{tr("how they're counted", "cómo se cuentan")}</Link>). {tr("The Senate Office of Public Records can't vouch for data or analyses derived from these reports after they're retrieved.", "La Oficina de Registros Públicos del Senado no puede garantizar los datos ni los análisis derivados de estos informes después de obtenerlos.")}</>}</>} /></h1>

      <form className="filters bill-filters" role="search" onSubmit={(e) => { e.preventDefault(); set({ q: input.trim() }); }}>
        <label className="bill-search">{tr("Find", "Buscar")}{" "}
          <input type="search" value={input} onChange={(e) => setInput(e.target.value)} placeholder={tr("Number, title or initials", "Número, título o siglas")}
            aria-label={tr("Find a bill by number or any of its titles", "Buscar un proyecto por número o por cualquiera de sus títulos")} />
        </label>
        <label>{tr("Dates", "Fechas")}{" "}
          <select value={f.range} onChange={(e) => set({ range: e.target.value === "30d" && !params.get("congress") && !f.sponsor && !f.sort ? "" : e.target.value })}>
            {RANGES.map((r) => <option key={r} value={r}>{tr(...RANGE_LABEL[r])}</option>)}
          </select>
        </label>
        {f.range === "custom" && <>
          <label>{tr("From", "Desde")} <input type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} /></label>
          <label>{tr("To", "Hasta")} <input type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} /></label>
        </>}
        <label>{tr("Stage", "Etapa")}{" "}
          <select value={f.stage} onChange={(e) => set({ stage: e.target.value })}>
            <option value="">{tr("All stages", "Todas las etapas")}</option>
            {STAGES.map((s) => <option key={s.key} value={s.key}>{tr(s.en, s.es)}</option>)}
          </select>
        </label>
        <label>{tr("Congress", "Congreso")}{" "}
          <select value={f.allCongresses ? "" : f.congress} onChange={(e) => {
            const c = Number(e.target.value);
            set({ congress: e.target.value, ...(c && c !== CURRENT && (f.range === "7d" || f.range === "30d") ? { range: "congress" } : {}) });
          }}>
            {f.sponsor && <option value="">{tr("All Congresses", "Todos los Congresos")}</option>}
            {CONGRESS_OPTIONS.map((c) => <option key={c} value={c}>{ordinal(c)} ({congressYears(c)})</option>)}
          </select>
        </label>
        <label>{tr("Topic", "Tema")}{" "}
          <select value={f.issue} onChange={(e) => set({ issue: e.target.value })}>
            <option value="">{tr("All topics", "Todos los temas")}</option>
            {POLICY_AREAS.map((a) => <option key={a} value={a}>{areaName(a)}</option>)}
          </select>
        </label>
      </form>

      {f.sponsor && (
        <p className="fine">{tr("Bills sponsored by", "Proyectos patrocinados por")}{" "}
          {allRows[0]?.sponsor_name ? <MemberLink p={{ bioguide_id: f.sponsor, name: allRows[0].sponsor_name }} /> : <Link to={memberPath(f.sponsor)}>{f.sponsor}</Link>}
          {" · "}<button type="button" className="link" onClick={() => set({ sponsor: "" })}>{tr("Show all sponsors", "Mostrar todos los patrocinadores")}</button></p>
      )}

      {mode === "search" && (
        <section className="stage-group">
          <p className="fine">{flat.byNumber ? tr(`Bills numbered “${f.q}” since the 118th Congress (2023).`, `Proyectos con el número “${f.q}” desde el 118.º Congreso (2023).`)
            : tr(`Bills with a title or acronym matching “${f.q}”, every Congress since 2023; the date, stage and topic choices don't apply.`, `Proyectos con un título o sigla que coincide con “${f.q}”, todos los Congresos desde 2023; las fechas, la etapa y el tema no se aplican.`)}{" "}
            <button type="button" className="link" onClick={() => set({ q: "" })}>{tr("Clear search", "Borrar búsqueda")}</button></p>
          {flat.status === "loading" && <p>{tr("Searching…", "Buscando…")}</p>}
          {flat.status === "error" && <p className="notice">{tr("Search isn't working right now. Try again shortly.", "La búsqueda no funciona en este momento. Inténtelo de nuevo en un momento.")}</p>}
          {flat.status === "done" && (flat.rows.length === 0 ? <Empty>{tr("No bills match.", "Ningún proyecto coincide.")}</Empty>
            : <ul className="bill-rows">{flat.rows.map((b) => <BillRow key={keyOf(b)} b={b} plain={plain} stageLine />)}</ul>)}
        </section>
      )}

      {mode === "flat" && (
        <section className="stage-group">
          <h2>{tr(SORTS[f.sort].label, SORTS[f.sort].es)}{flat.status === "done" && <span className="fold-count">{flat.count.toLocaleString()}</span>}</h2>
          <p className="fine">{rangeText}{f.stage && <> · {tr(stageByKey(f.stage).en, stageByKey(f.stage).es)}</>}{f.reached && <> · {({ chamber: tr("Passed at least one chamber", "Aprobados por al menos una cámara"), both: tr("Passed both chambers or further", "Aprobados por ambas cámaras o más"), law: tr("Became law", "Se convirtieron en ley") })[f.reached]}</>}{f.issue && <> · {areaName(f.issue)}</>}</p>
          {flat.status === "error" && <p className="notice">{tr("Couldn't load bills right now.", "No se pudieron cargar los proyectos en este momento.")}</p>}
          {flat.status === "done" && flat.rows.length === 0 && <Empty>{tr("No bills match.", "Ningún proyecto coincide.")}</Empty>}
          <ul className={`bill-rows${loading ? " dim" : ""}`}>{flat.rows.map((b) => <BillRow key={keyOf(b)} b={b} plain={plain} stageLine lobbying={f.sort === "lobbying"} />)}</ul>
          {flat.rows.length > 0 && flat.rows.length < flat.count && <p><button type="button" className="link" onClick={() => more(null)}>{tr("Show more", "Mostrar más")}</button></p>}
        </section>
      )}

      {mode === "stages" && (
        <>
          <p className="fine bill-scope">{tr(`${total == null ? (f.kind ? "Bills and joint resolutions" : "Bills and resolutions") : `${total.toLocaleString()} ${f.kind ? "bills and joint resolutions" : "bills and resolutions"}`} with ${rangeText.startsWith("latest") ? rangeText : `action in ${rangeText}`}${f.reached ? `, ${({ chamber: "that passed at least one chamber", both: "that passed both chambers or went further", law: "that became law" })[f.reached]}` : ""}, furthest along first.`,
            `${total == null ? (f.kind ? "Proyectos de ley y resoluciones conjuntas" : "Proyectos y resoluciones") : `${total.toLocaleString()} ${f.kind ? "proyectos de ley y resoluciones conjuntas" : "proyectos y resoluciones"}`} con ${rangeText.startsWith("última") ? rangeText : `acción en ${rangeText}`}${f.reached ? `, ${({ chamber: "aprobados por al menos una cámara", both: "aprobados por ambas cámaras o más", law: "que se convirtieron en ley" })[f.reached]}` : ""}, primero los más avanzados.`)}
            {f.reached && <> <button type="button" className="link" onClick={() => set({ reached: "" })}>{tr("Show all stages", "Ver todas las etapas")}</button></>}
            {f.kind && <> <button type="button" className="link" onClick={() => set({ kind: "" })}>{tr("Include other resolutions", "Incluir otras resoluciones")}</button></>}</p>
          <p className="bill-types-note"><Explain id="bill-types">{tr("What do H.R., S. and H.J.Res. mean?", "¿Qué significan H.R., S. y H.J.Res.?")}</Explain></p>
          {emptyCongress ? (
            <p>{tr(`No bills from the ${ordinal(CURRENT)} Congress are in the record yet. Bills appear here as they're introduced and published by GovInfo. `,
              `Todavía no hay proyectos del ${ordinal(CURRENT)} Congreso en el registro. Los proyectos aparecen aquí a medida que se presentan y GovInfo los publica. `)}
              <Link to={`/bills?congress=${CURRENT - 1}`}>{tr(`Bills of the ${ordinal(CURRENT - 1)} Congress`, `Proyectos del ${ordinal(CURRENT - 1)} Congreso`)}</Link></p>
          ) : !loading && total === 0 && shownStages.every((k) => groups[k]?.status === "done") ? (
            <Empty>{tr("No bills match. Try a longer date range.", "Ningún proyecto coincide. Pruebe un rango de fechas más largo.")}</Empty>
          ) : null}
          {failedStages.length > 0 && <p className="notice">{tr(`Couldn't load right now: ${failedStages.map((k) => stageByKey(k).en).join(", ")}. No total is shown.`, `No se pudo cargar en este momento: ${failedStages.map((k) => stageByKey(k).es).join(", ")}. No se muestra el total.`)}</p>}
          {loading && allRows.length === 0 && <p>{tr("Loading…", "Cargando…")}</p>}
          <div className={loading ? "dim" : undefined}>{shownStages.map(group)}</div>
        </>
      )}

      <details className="more-menu">
        <summary>{tr("More", "Más")}</summary>
        <label className="fine">{tr("Order", "Orden")}{" "}
          <select value={f.sort} onChange={(e) => set({ sort: e.target.value })}>
            <option value="">{tr("By stage, furthest along first", "Por etapa, primero los más avanzados")}</option>
            {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{tr(s.label, s.es)}</option>)}
          </select>
        </label>
        <DownloadCsv rows={allRows} filename={`bills-${f.congress}${f.stage ? `-${f.stage}` : ""}`}
          note={tr("the rows shown", "las filas mostradas")} columns={[
          ["Bill", (b) => `${b.bill_type.toUpperCase()} ${b.number}`], ["Congress", (b) => b.congress], ["Title", (b) => billName(b)],
          ["Stage", (b) => ("became_law_date" in b ? stageByKey(billStage(b)).en : "")],
          ["Issue", (b) => b.policy_area], ["Sponsor", (b) => b.sponsor_name], ["Sponsor party", (b) => b.sponsor_party], ["Sponsor state", (b) => b.sponsor_state],
          ["Introduced", (b) => b.introduced_date], ["Latest action date", (b) => b.latest_action_date],
          ["Page", (b) => `${window.location.origin}/bill/${b.congress}/${b.bill_type}/${b.number}`],
        ]} />
        <p className="fine">{tr("Heard about a bill in the news?", "¿Oyó de un proyecto en las noticias?")} <Link to="/story">{tr("Look up a news story", "Buscar una noticia")}</Link></p>
      </details>
      <NotesList />
    </main>
  );
}
