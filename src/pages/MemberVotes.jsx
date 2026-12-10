import LinkedText from "../components/LinkedText.jsx";
import { NotesList, Ref } from "../components/Notes.jsx";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import DownloadCsv from "../components/DownloadCsv.jsx";
import { Explain } from "../components/Explain.jsx";
import { date, easternDay, billLabel, ordinal } from "../lib/format.js";
import { voteKind, isFinal } from "../lib/voteKind.js";
import { areaName } from "../lib/policyAreas.js";
import { tr } from "../lib/lang.js";
import VoteResult from "../components/VoteResult.jsx";
import { voteUrl } from "../lib/voteUrl.js";
import { voteCounts } from "../lib/votePlain.js";
import { partyCounts } from "../lib/partySplit.js";
import LearnLink from "../components/LearnLink.jsx";
import VoteList from "../components/VoteList.jsx";
import { LINK } from "../lib/linkText.js";
import { areaPath, comparePath, memberPath } from "../lib/paths.js";
import { memberBillPath } from "../lib/votePaths.js";

const BIOGUIDE = /^[A-Z][0-9]{6}$/;
const PAGE = 50;
const NOMINATIONS = "Nominations";  // also browsable at /nominations
const NO_BILL = "Other votes (no bill or nominee)";
const COLUMNS = "vote_id,chamber,congress,voted_at,question,description,document_name,result,source_url,position,bill_congress,bill_type,bill_number,policy_area,bill_title,yea_total,nay_total,required,amendment_ref";

const isNomination = (v) => /^PN\d/.test(v.document_name ?? "") || voteKind(v).kind === "nomination";
const issueOf = (v) => v.policy_area ?? (isNomination(v) ? NOMINATIONS : NO_BILL);

async function loadVotes(id, congress) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("member_votes").select(COLUMNS)
      .eq("bioguide_id", id).eq("congress", congress)
      .order("voted_at", { ascending: false }).range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

// The party-split votes where this member voted differently from the side they are compared with
// (member_party_split in the database: one indexed query), and the counts for the top of the list.
async function loadSplit(id, congress) {
  const args = { p_bioguide: id, p_congress: congress };
  const [rows, sum] = await Promise.all([db.rpc("member_party_split", args), db.rpc("member_party_split_summary", args)]);
  if (rows.error) throw rows.error;
  if (sum.error) throw sum.error;
  return { rows: rows.data, summary: sum.data?.[0] ?? null };
}

// "N of M party-split votes", the side compared with, and the split votes that weren't counted.
function SplitCount({ summary, shown, narrowed }) {
  if (!summary || !summary.split_votes) return <p>{tr("No party-split votes in this Congress.", "No hubo votaciones divididas por partido en este Congreso.")}</p>;
  const party = tr(summary.compared_party === "Democrat" ? "Democratic" : "Republican", summary.compared_party === "Democrat" ? "demócrata" : "republicano");
  const n = summary.differed;
  return (
    <>
      <p>
        <strong>{tr(`${n.toLocaleString()} of ${summary.split_votes.toLocaleString()} party-split votes`, `${n.toLocaleString()} de ${summary.split_votes.toLocaleString()} votaciones divididas por partido`)}</strong>
        {tr(`: voted differently from most ${party} members.`, `: votó distinto de la mayoría de los miembros ${party}.`)}
        {narrowed && <> {tr(`Showing ${shown.toLocaleString()} after your filters.`, `Se muestran ${shown.toLocaleString()} con sus filtros.`)}</>}
      </p>
      {summary.not_counted > 0 && (
        <p className="fine">{tr(`${summary.not_counted.toLocaleString()} more party-split vote${summary.not_counted === 1 ? "" : "s"} not counted either way: recorded as Not Voting or Present.`,
          `${summary.not_counted.toLocaleString()} votaci${summary.not_counted === 1 ? "ón" : "ones"} más divididas por partido no se cuentan en ningún sentido: registradas como Not Voting o Present.`)}</p>
      )}
    </>
  );
}

export default function MemberVotes() {
  const { bioguide } = useParams();
  const [params, setParams] = useSearchParams();
  const [member, setMember] = useState(null);
  const [congresses, setCongresses] = useState([]);
  const [state, setState] = useState({ status: "loading" });
  const [shown, setShown] = useState(PAGE);

  const congress = Number(params.get("congress")) || congresses[0];
  const issue = params.get("issue") ?? "";
  const split = params.get("filter") === "split";
  // Final votes are the default (?final=0 shows every roll call); the list of split votes defaults to all of them.
  const finalOnly = split ? params.get("final") === "1" : params.get("final") !== "0";
  const q = params.get("q") ?? "";
  // A date range (days in Washington, both ends included); a reversed range is read the right way round.
  const dayParam = (k) => (/^\d{4}-\d{2}-\d{2}$/.test(params.get(k) ?? "") ? params.get(k) : "");
  const [from, to] = [dayParam("from"), dayParam("to")].sort((a, z) => (!a || !z ? 0 : a.localeCompare(z)));
  const setFinal = (on) => {
    const next = new URLSearchParams(params);
    if (split) { if (on) next.set("final", "1"); else next.delete("final"); }
    else if (on) next.delete("final"); else next.set("final", "0");
    setParams(next, { replace: true });
    setShown(PAGE);
  };
  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    if (k === "filter") next.delete("issue");  // issue counts differ between the two lists
    setParams(next, { replace: true });
    setShown(PAGE);
  };

  useEffect(() => {
    if (!BIOGUIDE.test(bioguide ?? "")) { setState({ status: "missing" }); return; }
    Promise.all([
      db.from("members").select("bioguide_id,official_full_name,first_name,last_name").eq("bioguide_id", bioguide).maybeSingle(),
      db.from("member_vote_stats").select("congress").eq("bioguide_id", bioguide).order("congress", { ascending: false }),
    ]).then(([m, stats]) => {
      if (m.error || !m.data) { setState({ status: m.error ? "error" : "missing" }); return; }
      setMember(m.data);
      const list = [...new Set((stats.data ?? []).map((s) => s.congress))];
      setCongresses(list);
      if (!list.length) setState({ status: "done", rows: [] });
    }).catch(() => setState({ status: "error" }));
  }, [bioguide]);

  useEffect(() => {
    if (!member || !congress) return;
    setState({ status: "loading" });
    (split ? loadSplit(bioguide, congress) : loadVotes(bioguide, congress).then((rows) => ({ rows, summary: null })))
      .then(({ rows, summary }) => setState({ status: "done", rows, summary }))
      .catch(() => setState({ status: "error" }));
  }, [member, bioguide, congress, split]);

  const rows = state.rows ?? [];
  const issues = useMemo(() => {
    const counts = new Map();
    for (const v of rows) counts.set(issueOf(v), (counts.get(issueOf(v)) ?? 0) + 1);
    const named = [...counts].filter(([k]) => k !== NOMINATIONS && k !== NO_BILL).sort((a, z) => a[0].localeCompare(z[0]));
    return [...named, ...[NOMINATIONS, NO_BILL].filter((k) => counts.has(k)).map((k) => [k, counts.get(k)])];
  }, [rows]);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((v) => (!issue || issueOf(v) === issue) && (!finalOnly || isFinal(v)) &&
      (!from || easternDay(v.voted_at) >= from) && (!to || easternDay(v.voted_at) <= to) &&
      (!needle || [v.question, v.description, v.bill_title, v.document_name, v.bill_type && billLabel({ bill_type: v.bill_type, number: v.bill_number })]
        .some((t) => String(t ?? "").toLowerCase().includes(needle))));
  }, [rows, issue, finalOnly, q, from, to]);
  const counts = useMemo(() => voteCounts(rows, isFinal), [rows]);
  const filtersOn = !!(issue || q || from || to);

  if (state.status === "missing") return <main className="page"><h1>{tr("Member not found", "Miembro no encontrado")}</h1><p><Link to="/search">{tr(...LINK.search)}</Link></p></main>;
  if (state.status === "error") return <main className="page"><p className="notice">{tr("Couldn't load votes right now. Try again shortly.", "No se pudieron cargar los votos. Inténtelo de nuevo en un momento.")}</p></main>;
  const name = member ? (member.official_full_name ?? `${member.first_name} ${member.last_name}`) : "";

  const n = (x) => x.toLocaleString();
  return (
    <main className="page wide mv-page">
      <p className="fine"><Link to={memberPath(bioguide)}>{name || tr("Member", "Miembro")}</Link> · <Link to={comparePath(bioguide)}>{tr(...LINK.compare)}</Link></p>
      <h1>{split ? tr("Votes that differed from most of their party", "Votos distintos a los de la mayoría de su partido") : tr("How they voted", "Cómo votó")}{name && <>: {name}</>}<Ref id="src" text={<>{tr("Source: House Clerk and Senate.gov roll-call records; positions as recorded. Policy areas: Library of Congress, via GovInfo Bill Status.", "Fuente: registros de votaciones del Secretario de la Cámara y de Senate.gov; votos tal como se registraron (Yea = sí, Nay = no). Áreas de política: Biblioteca del Congreso, vía GovInfo Bill Status.")}</>} /></h1>
      <p>{tr("Each row is a ", "Cada fila es una ")}<Explain id="roll-call">{tr("roll call", "votación nominal")}</Explain>{tr(": a vote where the record shows how each member voted. Most roll calls are about steps along the way, such as ending debate. The final votes are the ones to pass a bill or confirm a nominee.", ": una votación en la que el registro muestra cómo votó cada miembro. La mayoría son pasos del camino, como terminar un debate. Los votos finales son los de aprobar un proyecto o confirmar a una persona nominada.")}</p>
      <LearnLink topic="how-to-read-a-vote" />

      {split ? (
        <p className="fine">
          <button type="button" className="link" onClick={() => setParam("filter", "")}>{tr("See every vote", "Ver todos los votos")}</button>
        </p>
      ) : (
        <div className="toggle" role="group" aria-label={tr("Which votes to show", "Qué votos mostrar")}>
          <button type="button" aria-pressed={finalOnly} className={finalOnly ? "on" : ""} onClick={() => setFinal(true)}>{tr(`Final votes (${n(counts.finalVotes)})`, `Votos finales (${n(counts.finalVotes)})`)}</button>
          <button type="button" aria-pressed={!finalOnly} className={finalOnly ? "" : "on"} onClick={() => setFinal(false)}>{tr(`All roll calls (${n(counts.rollCalls)})`, `Todas las votaciones (${n(counts.rollCalls)})`)}</button>
        </div>
      )}
      {split && (
        <p>
          {tr("Party-split roll calls (most Democrats and most Republicans on opposite sides) where this member voted the other way from the party side below. Not Voting and Present are not counted as differing.",
            "Votaciones nominales divididas por partido (la mayoría de los demócratas y la mayoría de los republicanos en lados opuestos) en las que este miembro votó al revés del lado de su partido que se indica abajo. No votar y Present no cuentan como votar distinto.")}{" "}
          <Link to="/methods#party-split-list">{tr(...LINK.howCalculated)}</Link>.
        </p>
      )}
      {!split && state.status !== "loading" && (
        <p>
          <strong>{tr(`${n(counts.rollCalls)} roll calls, ${n(counts.finalVotes)} final votes`, `${n(counts.rollCalls)} votaciones nominales, ${n(counts.finalVotes)} votos finales`)}</strong>
          {" · "}{tr(`Missed ${n(counts.missed)} of ${n(counts.rollCalls)}`, `No votó en ${n(counts.missed)} de ${n(counts.rollCalls)}`)}
          {congress && <> · {ordinal(congress)} {tr("Congress", "Congreso")}</>}
        </p>
      )}
      <details className="filters-fold" open={filtersOn || undefined}>
        <summary>{tr("Filter by issue, words or dates", "Filtrar por tema, palabras o fechas")}</summary>
        <p className="fine">
          {tr("Issue is the policy area the Library of Congress assigns to the bill a vote was on. Votes on amendments and procedural motions count under their bill.", "El tema es el área de política que la Biblioteca del Congreso asigna al proyecto votado. Las votaciones sobre enmiendas y mociones de procedimiento cuentan bajo su proyecto.")}{" "}
          <Link to="/methods#vote-issues">{tr("How votes are grouped", "Cómo se agrupan los votos")}</Link>.
        </p>
        <div className="filters">
          {congresses.length > 1 && (
            <label>{tr("Congress", "Congreso")}{" "}
              <select value={congress ?? ""} onChange={(e) => setParam("congress", e.target.value)}>
                {congresses.map((c) => <option key={c} value={c}>{ordinal(c)}</option>)}
              </select>
            </label>
          )}
          <label>{tr("Issue", "Tema")}{" "}
            <select value={issue} onChange={(e) => setParam("issue", e.target.value)}>
              <option value="">{tr("All issues", "Todos los temas")} ({rows.length})</option>
              {issues.map(([k, c]) => <option key={k} value={k}>{k === NOMINATIONS ? tr(k, "Nominaciones") : k === NO_BILL ? tr(k, "Otras votaciones (sin proyecto ni persona nominada)") : areaName(k)} ({c})</option>)}
            </select>
          </label>
          <label>{tr("Search", "Buscar")}{" "}
            <input type="search" value={q} placeholder={tr("Bill, nominee or keyword", "Proyecto, persona nominada o palabra clave")} onChange={(e) => setParam("q", e.target.value)} />
          </label>
          <label>{tr("From", "Desde")}{" "}
            <input type="date" value={from} max={to || undefined} onChange={(e) => setParam("from", e.target.value)} />
          </label>
          <label>{tr("To", "Hasta")}{" "}
            <input type="date" value={to} min={from || undefined} onChange={(e) => setParam("to", e.target.value)} />
          </label>
          {split && (
            <div className="toggle" role="group" aria-label={tr("Which votes to show", "Qué votos mostrar")}>
              <button type="button" aria-pressed={!finalOnly} className={finalOnly ? "" : "on"} onClick={() => setFinal(false)}>{tr("All votes", "Todos los votos")}</button>
              <button type="button" aria-pressed={finalOnly} className={finalOnly ? "on" : ""} onClick={() => setFinal(true)}>{tr("Final votes only", "Solo votos finales")}</button>
            </div>
          )}
        </div>
      </details>
      {!split && (
        <p className="fine">
          <button type="button" className="link" onClick={() => setParam("filter", "split")}>{tr("See only the votes that differed from most of their party", "Ver solo los votos distintos a los de la mayoría de su partido")}</button>
        </p>
      )}

      {state.status === "loading" ? <p>{tr("Loading…", "Cargando…")}</p> : (
        <>
          {split && <SplitCount summary={state.summary} shown={filtered.length} narrowed={filtered.length !== rows.length} />}
          {!split && filtered.length !== (finalOnly ? counts.finalVotes : counts.rollCalls) && (
            <p className="fine">{tr(`Showing ${n(filtered.length)} after your filters.`, `Se muestran ${n(filtered.length)} con sus filtros.`)}</p>
          )}
          {filtered.length === 0 && <p className="empty">{tr("No votes match.", "Ninguna votación coincide.")}</p>}
          {filtered.length > 0 && (
            <VoteList votes={filtered.slice(0, shown)} positionOf={(v) => v.position}
              extra={(v) => (!v.bill_type && !v.description && !v.policy_area && !split ? null : (
                <>
                  {!v.bill_type && v.description && <LinkedText text={v.description} congress={v.congress} />}
                  {v.policy_area && <>{!v.bill_type && v.description ? " · " : ""}<Link to={areaPath(v.policy_area, v.bill_congress)}>{areaName(v.policy_area)}</Link></>}
                  {v.bill_type && <>{v.policy_area ? " · " : ""}<Link to={memberBillPath(bioguide, { congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number })}>{tr(`Everything ${name || "this member"} did on this bill`, `Todo lo que hizo ${name || "este miembro"} sobre este proyecto`)}</Link></>}
                  {split && <> · <span>{tr(partyCounts(v, "en"), partyCounts(v, "es"))}</span> · <a href={voteUrl(v.source_url)}>{tr("Official record", "Registro oficial")}</a></>}
                </>))} />
          )}
          <DownloadCsv rows={filtered} filename={`votes-${bioguide}-${congress}`} columns={[
            ["Date", (v) => easternDay(v.voted_at)], ["Chamber", (v) => v.chamber], ["Question", (v) => v.question],
            ["Bill", (v) => (v.bill_type ? `${v.bill_type.toUpperCase()} ${v.bill_number}` : "")], ["Bill title", (v) => v.bill_title],
            ["Issue", (v) => v.policy_area], ["Vote", (v) => v.position], ["Result", (v) => v.result], ["Source", (v) => v.source_url],
            ...(split ? [["Compared with", (v) => v.compared_party], ["Party Yea/Aye", (v) => v.party_yes], ["Party Nay/No", (v) => v.party_no]] : []),
          ]} />
          {filtered.length > shown && (
            <p><button className="link" onClick={() => setShown(shown + PAGE)}>{tr(`Show ${Math.min(PAGE, filtered.length - shown)} more`, `Mostrar ${Math.min(PAGE, filtered.length - shown)} más`)}</button></p>
          )}
        </>
      )}
      <NotesList />
    </main>
  );
}
