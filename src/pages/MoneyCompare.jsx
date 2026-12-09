import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { tr } from "../lib/lang.js";
import { date, money, ordinal } from "../lib/format.js";
import { congressOn, congressYears } from "../../lib/congress.js";
import { meetingHeading } from "../../lib/meetings.js";
import { itemsLabel } from "../lib/meetingLabels.js";
import { PartyTag } from "../components/PartyTag.jsx";
import DownloadCsv from "../components/DownloadCsv.jsx";
import { SearchBox, MatchList } from "../components/EmployerLookup.jsx";
import { classifySpellings, fecEmployerUrl, fecPacGiftsUrl, FEC_COMMITTEE_TYPE, FEC_ORG_TYPE } from "../../lib/employers.js";
import { parseState, buildSearch, buildRows, groupSummary, chamberSummary, sortRows, rosterIds } from "../../lib/moneyGroup.js";
import { committeePath, hearingPath } from "../lib/paths.js";

// /money/compare: the reader chooses a group of members (a hearing's committee at the time, or a committee for a
// Congress) and one employer or one company PAC, and sees every member of the group with that money, zeros
// included, next to each member's total for context and the same figures for the whole chamber.
// This is the only place the site puts money next to a hearing or committee, and only because the reader
// built the comparison. Descriptive only: no headline, no sentence that relates the money to the hearing,
// to anyone's questions or to votes. The state is in the URL so a view can be shared exactly.
// Figures come from one read-only SQL function, money_compare_group (supabase/migrations/20261209000100_*).

const CURRENT = congressOn();
const CONGRESS_OPTIONS = Array.from({ length: CURRENT - 117 }, (_, i) => CURRENT - i);
const cycleLabel = (c) => `${c - 1}–${c}`;
const pct = (x) => (x == null ? "—" : x === 0 ? "0%" : x < 0.005 ? tr("under 1%", "menos de 1%") : `${Math.round(x * 100)}%`);
const n0 = (x) => Number(x).toLocaleString("en-US");

const committeeName = (c, byId) => {
  const parent = c.parent_id ? byId.get(c.parent_id) : null;
  if (parent) return `${committeeName(parent, byId)}: ${c.name}`;
  return /^(House|Senate|Joint)\b/.test(c.name) ? c.name : `${{ house: "House", senate: "Senate", joint: "Joint" }[c.chamber] ?? ""} ${c.name}`.trim();
};

// ---- The group ---------------------------------------------------------------------------------------------

function GroupPicker({ s, update }) {
  const [mode, setMode] = useState(s.committee ? "committee" : "hearing");
  const [committees, setCommittees] = useState(null);
  const [hq, setHq] = useState("");
  const [found, setFound] = useState(null);
  const [meeting, setMeeting] = useState(null);

  useEffect(() => { if (s.hearing) setMode("hearing"); else if (s.committee) setMode("committee"); }, [s.hearing, s.committee]);
  useEffect(() => {
    if (mode !== "committee" || committees) return;
    db.from("committees").select("committee_id,name,chamber,parent_id").order("name").then(({ data }) => setCommittees(data ?? []), () => setCommittees([]));
  }, [mode, committees]);
  useEffect(() => {
    if (!s.hearing) { setMeeting(null); return; }
    let live = true;
    db.from("committee_meetings").select("event_id,title,meeting_type,meeting_at,chamber,congress").eq("event_id", s.hearing).maybeSingle()
      .then(({ data }) => live && setMeeting(data ?? false), () => live && setMeeting(false));
    return () => { live = false; };
  }, [s.hearing]);
  useEffect(() => {
    if (hq.trim().length < 3) { setFound(null); return; }
    let live = true;
    const like = `%${hq.trim().replace(/[\\%_,()]/g, " ")}%`;
    db.from("committee_meetings").select("event_id,title,meeting_type,meeting_at,chamber").ilike("title", like).order("meeting_at", { ascending: false }).limit(20)
      .then(({ data }) => live && setFound(data ?? []), () => live && setFound([]));
    return () => { live = false; };
  }, [hq]);

  const byId = useMemo(() => new Map((committees ?? []).map((c) => [c.committee_id, c])), [committees]);
  const options = useMemo(() => (committees ?? []).map((c) => ({ id: c.committee_id, label: committeeName(c, byId) })).sort((a, z) => a.label.localeCompare(z.label)), [committees, byId]);
  const heading = (m) => meetingHeading(m.title, m.meeting_type, itemsLabel).heading;

  return (
    <fieldset className="compare-group">
      <legend>{tr("1. Choose a group of members", "1. Elija un grupo de miembros")}</legend>
      <p>
        <label className="inline"><input type="radio" name="gmode" checked={mode === "hearing"} onChange={() => { setMode("hearing"); update({ committee: "", congress: null }); }} /> {tr("The committee members at the time of a hearing", "Los miembros del comité en el momento de una audiencia")}</label>{" "}
        <label className="inline"><input type="radio" name="gmode" checked={mode === "committee"} onChange={() => { setMode("committee"); update({ hearing: "" }); }} /> {tr("A committee or subcommittee, for a Congress", "Un comité o subcomité, en un Congreso")}</label>
      </p>
      {mode === "hearing" && (s.hearing ? (
        <p>
          {meeting === null ? tr("Loading…", "Cargando…") : meeting === false ? tr("That hearing isn't on file.", "Esa audiencia no está registrada.")
            : <><Link to={hearingPath(meeting.event_id)}>{heading(meeting)}</Link> <span className="fine">· {meeting.meeting_at ? date(meeting.meeting_at) : ""} · {ordinal(meeting.congress)} {tr("Congress", "Congreso")}</span></>}
          {" "}<button type="button" className="link fine" onClick={() => update({ hearing: "" })}>{tr("Choose a different hearing", "Elegir otra audiencia")}</button>
        </p>
      ) : (
        <>
          <label>{tr("Search hearings and meetings by title", "Buscar audiencias y reuniones por título")}{" "}
            <input type="search" value={hq} maxLength={80} placeholder={tr("e.g. artificial intelligence", "p. ej. inteligencia artificial")} onChange={(e) => setHq(e.target.value)} />
          </label>
          <p className="fine">{tr("At least 3 letters. Or open any hearing page and use its link to this tool.", "Al menos 3 letras. O abra la página de cualquier audiencia y use su enlace a esta herramienta.")}</p>
          {found && found.length === 0 && <p>{tr("No hearing title contains that text.", "Ningún título de audiencia contiene ese texto.")}</p>}
          {found && found.length > 0 && (
            <ul className="plain">{found.map((m) => (
              <li key={m.event_id}><button type="button" className="link" onClick={() => update({ hearing: m.event_id })}><span lang="en">{heading(m)}</span></button> <span className="fine">· {m.meeting_at ? date(m.meeting_at) : ""}</span></li>
            ))}</ul>
          )}
        </>
      ))}
      {mode === "committee" && (
        <div className="filters">
          <label>{tr("Committee", "Comité")}{" "}
            <select value={s.committee} onChange={(e) => update({ committee: e.target.value, congress: s.congress ?? CURRENT })} disabled={!committees}>
              <option value="">{committees ? tr("Choose…", "Elegir…") : tr("Loading…", "Cargando…")}</option>
              {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </label>
          <label>{tr("Congress", "Congreso")}{" "}
            <select value={s.congress ?? CURRENT} onChange={(e) => update({ congress: Number(e.target.value) })}>
              {CONGRESS_OPTIONS.map((c) => <option key={c} value={c}>{ordinal(c)} ({congressYears(c)})</option>)}
            </select>
          </label>
        </div>
      )}
    </fieldset>
  );
}

// ---- The employer or PAC -----------------------------------------------------------------------------------

// What matched the typed text (or, from a shared link with no text, the chosen ids), each with a checkbox.
// Whole-word matches start checked, as on /money; the chosen ids live in the URL.
function useMatches(kind, q, ids, setIds) {
  const [st, setSt] = useState({ status: "idle" });
  const defaulted = useRef(ids.length ? `${kind}:${q}` : null);
  const idKey = kind === "employer" ? "id" : "committee_id";
  useEffect(() => {
    let live = true;
    if (q.length < 3) {
      if (q) { setSt({ status: "short" }); return; }
      if (!ids.length) { setSt({ status: "idle" }); return; }
      setSt({ status: "loading" });
      (kind === "employer" ? db.from("fec_employers").select("id,employer").in("id", ids)
        : db.from("fec_committees").select("committee_id,name,connected_org,committee_type,org_type").in("committee_id", ids))
        .then(({ data, error }) => { if (error) throw error; if (live) setSt({ status: "done", items: (data ?? []).map((r) => ({ ...r, whole: true })), truncated: false, noText: true }); })
        .catch(() => live && setSt({ status: "error" }));
      return () => { live = false; };
    }
    setSt({ status: "loading" });
    (async () => {
      const { data, error } = await db.rpc(kind === "employer" ? "employer_spellings" : "pac_search", kind === "employer" ? { q, lim: 300 } : { q, lim: 100 });
      if (error) throw error;
      const lim = kind === "employer" ? 300 : 100;
      const rows = data.slice(0, lim).map((r) => (kind === "employer" ? { id: r.employer_id, employer: r.employer, members: Number(r.members), total: Number(r.total) } : { ...r, members: Number(r.members), total: Number(r.total) }));
      const items = kind === "employer" ? classifySpellings(q, rows) : classifySpellings(q, rows, (x) => [x.name, x.connected_org ?? ""]);
      if (!live) return;
      setSt({ status: "done", items, truncated: kind === "employer" && data.length > lim });
      if (defaulted.current !== `${kind}:${q}` && !ids.length) { defaulted.current = `${kind}:${q}`; setIds(items.filter((i) => i.whole).map((i) => i[idKey])); }
    })().catch(() => live && setSt({ status: "error" }));
    return () => { live = false; };
  }, [q, kind]);   // eslint-disable-line react-hooks/exhaustive-deps
  return st;
}

function SelectionPicker({ kind, q, ids, setQ, setIds, st }) {
  const idKey = kind === "employer" ? "id" : "committee_id";
  const include = useMemo(() => new Set(ids), [ids]);
  const setInclude = (fn) => setIds([...fn(new Set(ids))]);
  return (
    <fieldset className="compare-group">
      <legend>{tr("2. Choose an employer or a company PAC", "2. Elija un empleador o el PAC de una empresa")}</legend>
      <SearchBox q={q} setQ={setQ}
        label={kind === "employer" ? tr("Employer", "Empleador") : tr("Company or committee name", "Empresa o nombre del comité")} placeholder="NVIDIA"
        hint={kind === "employer" ? tr("At least 3 letters. Searches the employer text donors wrote on their forms.", "Al menos 3 letras. Busca en el texto de empleador que los donantes escribieron en sus formularios.")
          : tr("At least 3 letters. Searches committee names and the connected organization the FEC lists.", "Al menos 3 letras. Busca en los nombres de comités y en la organización conectada que lista la FEC.")} />
      {st.status === "short" && <p className="fine">{tr("Type at least 3 characters.", "Escriba al menos 3 caracteres.")}</p>}
      {st.status === "loading" && <p>{tr("Looking…", "Buscando…")}</p>}
      {st.status === "error" && <p className="notice">{tr("Couldn't run this lookup right now. Try again shortly.", "No se pudo hacer esta búsqueda en este momento. Inténtelo de nuevo en un momento.")}</p>}
      {st.status === "done" && st.items.length === 0 && (
        <p>{kind === "employer"
          ? tr(`No donor-written employer contains "${q}" in the committees read so far. Try a shorter or different spelling. Only itemized contributions (over $200 in a cycle) are covered.`, `Ningún empleador escrito por donantes contiene "${q}" en los comités leídos hasta ahora. Pruebe una variante más corta o distinta. Solo se cubren las contribuciones detalladas (más de $200 en un ciclo).`)
          : tr(`No committee with a connected organization matching "${q}" has given to a member's campaign committee in the data loaded. A company may have no PAC.`, `Ningún comité con una organización conectada que coincida con "${q}" ha dado al comité de campaña de un miembro en los datos cargados. Es posible que una empresa no tenga PAC.`)}</p>
      )}
      {st.status === "done" && st.items.length > 0 && (
        <MatchList items={st.items} include={include} setInclude={setInclude} id={idKey} truncated={st.truncated}
          text={(i) => (kind === "employer" ? i.employer : i.name)}
          more={(i) => kind === "employer"
            ? (i.members == null ? "" : tr(`${i.members} member${i.members === 1 ? "" : "s"}, ${money(i.total)} in all cycles read`, `${i.members} miembro${i.members === 1 ? "" : "s"}, ${money(i.total)} en todos los ciclos leídos`))
            : <>{i.connected_org && <>{tr("connected organization", "organización conectada")}: <span lang="en">{i.connected_org}</span> · </>}{FEC_COMMITTEE_TYPE[i.committee_type] ?? i.committee_type ?? "—"}{i.org_type && <> · {FEC_ORG_TYPE[i.org_type] ?? i.org_type}</>}{i.members != null && <> · {tr(`${i.members} member${i.members === 1 ? "" : "s"}, ${money(i.total)}`, `${i.members} miembro${i.members === 1 ? "" : "s"}, ${money(i.total)}`)}</>} · <a href={`https://www.fec.gov/data/committee/${i.committee_id}/`}>FEC.gov</a></>}
          rule={kind === "employer"
            ? tr("Each line is an employer exactly as donors wrote it on their forms. Spellings are never combined for you: those where the words you typed appear as whole words start checked, the rest are listed unchecked, and the table below adds up only the ones checked.", "Cada línea es un empleador tal como lo escribieron los donantes en sus formularios. Las variantes nunca se combinan por usted: las que contienen las palabras que escribió como palabras completas comienzan marcadas, las demás se listan sin marcar, y la tabla de abajo suma solo las marcadas.")
            : tr("Each line is a committee as the FEC records it, with the FEC's own committee and organization categories (the site adds none). Committees whose name or connected organization contains the words you typed as whole words start checked; the rest are listed unchecked, and the table adds up only the checked ones.", "Cada línea es un comité tal como lo registra la FEC, con las categorías de comité y de organización de la propia FEC (el sitio no añade ninguna). Los comités cuyo nombre u organización conectada contiene las palabras escritas como palabras completas comienzan marcados; los demás se listan sin marcar, y la tabla suma solo los marcados.")} />
      )}
    </fieldset>
  );
}

// ---- The table ---------------------------------------------------------------------------------------------

function FecLinks({ v, cycle, by }) {
  const urls = by === "employer" ? (v.linkId && v.labels.length ? [fecEmployerUrl(v.linkId, cycle, v.labels)] : [])
    : (v.linkId ? v.labels.map((g) => fecPacGiftsUrl(g, v.linkId, cycle)) : []);
  if (!urls.length || !v.total) return <>{money(v.total)}</>;
  return <>{urls.map((u, i) => i === 0 ? <a key={u} href={u}>{money(v.total)}</a> : <a key={u} className="fine" href={u}> FEC.gov {i + 1}</a>)}</>;
}

function ContextTable({ rows, cycles, chambers, groupChambers, by }) {
  const label = { house: tr("All House members", "Todos los miembros de la Cámara"), senate: tr("All Senate members", "Todos los miembros del Senado") };
  const heads = [tr("Members counted", "Miembros contados"), tr("Received any", "Recibieron algo"), tr("Median per member", "Mediana por miembro"), tr("Total", "Total")];
  return (
    <div className="table-scroll money-scroll" tabIndex={0} role="region" aria-label={tr("Figures for context, scrolls sideways", "Cifras de contexto, se desplaza hacia los lados")}>
      <table className="money-table employer-table compare-context">
        <caption className="visually-hidden">{tr("Group and chamber figures for context", "Cifras del grupo y de la cámara, como contexto")}</caption>
        <thead>
          <tr>
            <th scope="col" rowSpan={2}>{tr("For context", "Como contexto")}</th>
            {cycles.map((c) => <th key={c} scope="colgroup" colSpan={4} className="num">{tr(`${cycleLabel(c)} cycle`, `Ciclo ${cycleLabel(c)}`)}</th>)}
          </tr>
          <tr>{cycles.flatMap((c) => heads.map((h) => <th key={`${c}${h}`} scope="col" className="num">{h}</th>))}</tr>
        </thead>
        <tbody>
          <tr className="median-row">
            <th scope="row">{tr(`The group (${rows.length} members listed)`, `El grupo (${rows.length} miembros listados)`)}</th>
            {cycles.flatMap((c) => { const g = groupSummary(rows, c); return [
              <td key={`${c}a`} className="num">{g.counted}</td>, <td key={`${c}b`} className="num">{g.receiving}</td>,
              <td key={`${c}c`} className="num">{g.median == null ? "—" : money(g.median)}</td>, <td key={`${c}d`} className="num">{money(g.total)}</td>]; })}
          </tr>
          {groupChambers.map((ch) => (
            <tr key={ch}>
              <th scope="row">{label[ch]}<span className="fine"> · {tr("voting members whose campaign committee has been read", "miembros con voto cuyo comité de campaña se ha leído")}</span></th>
              {cycles.flatMap((c) => { const x = chamberSummary(chambers, ch, c); return x ? [
                <td key={`${c}a`} className="num">{x.members}{x.members < x.votingMembers && <span className="fine"> {tr(`of ${x.votingMembers}`, `de ${x.votingMembers}`)}</span>}</td>,
                <td key={`${c}b`} className="num">{x.receiving}</td>,
                <td key={`${c}c`} className="num">{x.median == null ? "—" : money(x.median)}</td>, <td key={`${c}d`} className="num">{money(x.total)}</td>]
                : [<td key={`${c}n`} colSpan={4} className="num muted">{tr("Not collected", "No recopilado")}</td>]; })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ResultTable({ rows, cycles, by, sortKey, desc, onSort }) {
  const ariaSort = (k) => (sortKey === k ? (desc ? "descending" : "ascending") : undefined);
  const arrow = (k) => (sortKey === k ? (desc ? " ↓" : " ↑") : "");
  const totalLabel = by === "employer" ? tr("Contributions from people who listed this employer", "Contribuciones de personas que indicaron este empleador") : tr("Contributions from this committee", "Contribuciones de este comité");
  const ctxLabel = by === "employer" ? tr("All itemized contributions from individuals", "Todas las contribuciones detalladas de personas") : tr("All contributions from PACs and other non-party committees", "Todas las contribuciones de PAC y otros comités que no son de partido");
  return (
    <div className="table-scroll money-scroll" tabIndex={0} role="region" aria-label={tr("Comparison table, scrolls sideways", "Tabla de comparación, se desplaza hacia los lados")}>
      <table className="money-table employer-table">
        <caption className="visually-hidden">{tr("Each listed member's campaign committee: amount from the chosen employer or committee, with the member's total for context", "Comité de campaña de cada miembro listado: monto del empleador o comité elegido, con el total del miembro como contexto")}</caption>
        <thead>
          <tr>
            <th scope="col" rowSpan={2}><button type="button" className="sort" onClick={() => onSort("name")}>{tr("Member", "Miembro")}{sortKey === "name" ? (desc ? " ↓" : " ↑") : " ↑"}</button></th>
            {cycles.map((c) => <th key={c} scope="colgroup" colSpan={4} className="num">{tr(`${cycleLabel(c)} cycle`, `Ciclo ${cycleLabel(c)}`)}</th>)}
          </tr>
          <tr>
            {cycles.flatMap((c) => [["total", totalLabel], ["gifts", tr("Number of gifts", "Número de donaciones")], ["itemized", ctxLabel], ["share", tr("Share of that total", "Parte de ese total")]].map(([k, text]) => {
              const key = `${c}:${k}`;
              return <th key={key} scope="col" className="num" aria-sort={ariaSort(key)}>{k === "gifts" ? text : <button type="button" className="sort" onClick={() => onSort(key)}>{text}{arrow(key)}</button>}</th>;
            }))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row"><Link to={`/member/${r.id}#money`}>{r.name}</Link> <PartyTag p={r} /></th>
              {cycles.flatMap((c) => {
                const v = r.byCycle[c];
                if (!v) return [<td key={`${c}x`} colSpan={4} className="num muted">{tr("Not collected", "No recopilado")}</td>];
                return [
                  <td key={`${c}t`} className="num"><FecLinks v={v} cycle={c} by={by} /></td>,
                  <td key={`${c}g`} className="num">{n0(v.contributions)}</td>,
                  <td key={`${c}i`} className="num">{v.itemized == null ? tr("Not collected", "No recopilado") : money(v.itemized)}</td>,
                  <td key={`${c}s`} className="num">{pct(v.share)}</td>,
                ];
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Note({ by }) {
  return (
    <div className="fine lookup-notes">
      <p>
        {by === "employer"
          ? tr("Individuals give their own money, and they wrote the employer on the form themselves; the FEC doesn't verify it. ", "Las personas dan su propio dinero y ellas mismas escribieron el empleador en el formulario; la FEC no lo verifica. ")
          : tr("A PAC is a separate committee, not the company; amounts are what the committee reported giving, net of refunds. ", "Un PAC es un comité aparte, no la empresa; los montos son lo que el comité reportó haber dado, neto de reembolsos. ")}
        {tr("Only itemized contributions are included (over $200 per cycle). Contributions can come before or after a hearing, and this table doesn't show when they were made. Committee membership is not attendance.",
          "Solo se incluyen las contribuciones detalladas (más de $200 por ciclo). Las contribuciones pueden llegar antes o después de una audiencia, y esta tabla no muestra cuándo se hicieron. Ser miembro de un comité no es asistir.")}
      </p>
      <p>{tr("Members whose campaign committee for a cycle hasn't been read yet show \"Not collected\", not zero. The chamber figures count voting members only (delegates and the resident commissioner are listed above when they are in the group but not counted), and only those whose committee has been read. Medians include members who received nothing.", "Los miembros cuyo comité de campaña de un ciclo aún no se ha leído muestran \"No recopilado\", no cero. Las cifras de la cámara cuentan solo a los miembros con voto (los delegados y el comisionado residente aparecen arriba cuando están en el grupo, pero no se cuentan), y solo a aquellos cuyo comité se ha leído. Las medianas incluyen a los miembros que no recibieron nada.")}{" "}
        <Link to="/methods#money-compare">{tr("How this comparison works", "Cómo funciona esta comparación")}</Link>.</p>
    </div>
  );
}

// ---- The page ----------------------------------------------------------------------------------------------

export default function MoneyCompare() {
  const [params, setParams] = useSearchParams();
  const s = useMemo(() => parseState(params, { lastCongress: CURRENT }), [params]);
  const update = (patch) => setParams(buildSearch({ ...s, ...patch }), { replace: true, preventScrollReset: true });
  const by = s.by;
  const q = by === "employer" ? s.employer : s.pac;
  const ids = by === "employer" ? s.employerIds : s.pacIds;
  const setQ = (v) => update(by === "employer" ? { employer: v, employerIds: [] } : { pac: v, pacIds: [] });
  const setIds = (list) => update(by === "employer" ? { employerIds: list } : { pacIds: list });
  const st = useMatches(by, q, ids, setIds);

  // Only ids the list shows are used, so nothing is counted that the reader can't see and uncheck.
  const idKey = by === "employer" ? "id" : "committee_id";
  const shown = useMemo(() => new Set((st.items ?? []).map((i) => i[idKey])), [st.items, idKey]);
  const chosen = st.status === "done" ? ids.filter((i) => shown.has(i)) : [];

  // The group's committees and Congress.
  const [group, setGroup] = useState(null);
  useEffect(() => {
    if (s.hearing) {
      let live = true;
      setGroup(null);
      db.from("committee_meetings").select("committee_ids,congress").eq("event_id", s.hearing).maybeSingle()
        .then(({ data }) => live && setGroup(data ? { ids: rosterIds(data.committee_ids), congress: data.congress } : false), () => live && setGroup(false));
      return () => { live = false; };
    }
    setGroup(s.committee ? { ids: [s.committee], congress: s.congress ?? CURRENT } : null);
  }, [s.hearing, s.committee, s.congress]);

  const [res, setRes] = useState({ status: "idle" });
  const key = group ? `${group.ids.join(",")}|${group.congress}|${by}|${chosen.join(",")}` : "";
  useEffect(() => {
    if (!group || !chosen.length) { setRes({ status: "idle" }); return; }
    let live = true;
    setRes({ status: "loading" });
    db.rpc("money_compare_group", { p_committee_ids: group.ids, p_congress: group.congress, p_mode: by,
      p_employer_ids: by === "employer" ? chosen : [], p_pac_ids: by === "pac" ? chosen : [] })
      .then(({ data, error }) => { if (error) throw error; if (live) setRes({ status: "done", data }); }, () => live && setRes({ status: "error" }))
      .catch(() => live && setRes({ status: "error" }));
    return () => { live = false; };
  }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps

  const data = res.status === "done" ? res.data : null;
  const cycles = data?.cycles ?? [];
  const rows = useMemo(() => (data?.roster_committee ? sortRows(buildRows(data.members, data.figures), s.sort || "name", s.desc) : []), [data, s.sort, s.desc]);
  const groupChambers = useMemo(() => ["house", "senate"].filter((c) => rows.some((r) => r.chamber === c)), [rows]);
  const onSort = (k) => {
    if (k === "name") update({ sort: "", desc: false });
    else if (s.sort !== k) update({ sort: k, desc: true });
    else if (s.desc) update({ sort: k, desc: false });
    else update({ sort: "", desc: false });
  };

  return (
    <main className="page wide money-page">
      <h1>{tr("Compare a group with an employer or PAC", "Comparar un grupo con un empleador o un PAC")}</h1>
      <p className="lede">{tr("Choose a group of members and one employer or company PAC. The table lists every member of the group, including those with nothing from it, next to figures for the whole chamber. The link in your address bar opens exactly this view.", "Elija un grupo de miembros y un empleador o el PAC de una empresa. La tabla lista a todos los miembros del grupo, incluso a los que no recibieron nada de ese origen, junto a las cifras de toda la cámara. El enlace de la barra de direcciones abre exactamente esta vista.")}</p>
      <GroupPicker s={s} update={update} />
      <fieldset className="compare-group">
        <legend>{tr("What to look up", "Qué buscar")}</legend>
        <label className="inline"><input type="radio" name="by" checked={by === "employer"} onChange={() => update({ by: "employer", sort: "", desc: false })} /> {tr("An employer (itemized gifts from individuals)", "Un empleador (donaciones detalladas de personas)")}</label>{" "}
        <label className="inline"><input type="radio" name="by" checked={by === "pac"} onChange={() => update({ by: "pac", sort: "", desc: false })} /> {tr("A company PAC (gifts from committees)", "El PAC de una empresa (donaciones de comités)")}</label>
      </fieldset>
      <SelectionPicker kind={by} q={q} ids={ids} setQ={setQ} setIds={setIds} st={st} />

      {(!group && !s.hearing) && <p className="fine">{tr("Choose a group to see the table.", "Elija un grupo para ver la tabla.")}</p>}
      {group === false && <p className="notice">{tr("That hearing isn't on file.", "Esa audiencia no está registrada.")}</p>}
      {group && !chosen.length && st.status !== "loading" && <p className="fine">{tr("Choose at least one employer or committee to see the table.", "Elija al menos un empleador o comité para ver la tabla.")}</p>}
      {res.status === "loading" && <p>{tr("Loading…", "Cargando…")}</p>}
      {res.status === "error" && <p className="notice">{tr("Couldn't load this comparison right now. Try again shortly.", "No se pudo cargar esta comparación en este momento. Inténtelo de nuevo en un momento.")}</p>}
      {data && !data.roster_committee && <p>{tr("No committee roster is on file for this group.", "No hay lista de miembros registrada para este grupo.")}</p>}
      {data?.roster_committee && (
        <section aria-live="polite">
          <p className="fine">
            {tr(`${rows.length} members listed: the ${ordinal(data.roster_congress)} Congress roster of `, `${rows.length} miembros listados: la lista del ${data.roster_congress}.º Congreso de `)}
            <Link to={committeePath(data.roster_committee)}>{data.roster_committee}</Link>
            {group && group.congress !== data.roster_congress && <> {tr(`(the ${ordinal(group.congress)} Congress roster isn't on file)`, `(la lista del ${group.congress}.º Congreso no está registrada)`)}</>}
            {tr(", in alphabetical order by last name unless you choose a column. Tap a heading to sort by it.", ", en orden alfabético por apellido salvo que elija una columna. Toque un encabezado para ordenar.")}
          </p>
          {cycles.length === 0 ? <p>{tr("No campaign finance data has been loaded yet.", "Aún no se han cargado datos de financiamiento de campañas.")}</p> : (
            <>
              <ContextTable rows={rows} cycles={cycles} chambers={data.chambers} groupChambers={groupChambers} by={by} />
              <ResultTable rows={rows} cycles={cycles} by={by} sortKey={s.sort || "name"} desc={s.desc} onSort={onSort} />
              <DownloadCsv rows={rows.flatMap((r) => cycles.filter((c) => r.byCycle[c]).map((c) => ({ r, c, v: r.byCycle[c] })))} filename={`compare-${by}-${(q || "selection").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`}
                columns={[["Member", (x) => x.r.name], ["Bioguide ID", (x) => x.r.id], ["Party", (x) => x.r.party], ["Chamber", (x) => x.r.chamber], ["State", (x) => x.r.state], ["Cycle", (x) => x.c],
                  ["Amount", (x) => x.v.total], ["Number of gifts", (x) => x.v.contributions], [by === "employer" ? "All itemized contributions from individuals" : "All contributions from PACs and other non-party committees", (x) => x.v.itemized ?? ""],
                  ["Share", (x) => x.v.share ?? ""], [by === "employer" ? "Spellings as filed" : "Committee IDs", (x) => x.v.labels.join("; ")]]} />
            </>
          )}
        </section>
      )}
      <Note by={by} />
      <p className="fine"><Link to="/money#employer">{tr("Back to the employer and PAC lookups", "Volver a las búsquedas de empleadores y PAC")}</Link></p>
    </main>
  );
}
