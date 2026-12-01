import LinkedText from "../components/LinkedText.jsx";
import { NotesList, Ref } from "../components/Notes.jsx";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import DownloadCsv from "../components/DownloadCsv.jsx";
import { KindLabel, Position, VoteMeaning } from "../components/Explain.jsx";
import { date, easternDay, billLabel, ordinal } from "../lib/format.js";
import { voteKind, isFinal } from "../lib/voteKind.js";
import { areaName } from "../lib/policyAreas.js";
import { tr } from "../lib/lang.js";
import VoteResult from "../components/VoteResult.jsx";
import { PlainLead } from "../components/PlainSummary.jsx";
import { usePlainSummaries, voteBill } from "../lib/plainSummaries.js";
import { voteUrl } from "../lib/voteUrl.js";
import LearnLink from "../components/LearnLink.jsx";
import BillLink from "../components/BillLink.jsx";
import { VoteBreakdownToggle } from "../components/VoteBreakdown.jsx";
import { LINK } from "../lib/linkText.js";
import { areaPath, comparePath, memberPath } from "../lib/paths.js";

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

export default function MemberVotes() {
  const { bioguide } = useParams();
  const [params, setParams] = useSearchParams();
  const [member, setMember] = useState(null);
  const [congresses, setCongresses] = useState([]);
  const [state, setState] = useState({ status: "loading" });
  const [shown, setShown] = useState(PAGE);

  const congress = Number(params.get("congress")) || congresses[0];
  const issue = params.get("issue") ?? "";
  const finalOnly = params.get("final") === "1";
  const q = params.get("q") ?? "";
  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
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
    loadVotes(bioguide, congress)
      .then((rows) => setState({ status: "done", rows }))
      .catch(() => setState({ status: "error" }));
  }, [member, bioguide, congress]);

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
      (!needle || [v.question, v.description, v.bill_title, v.document_name, v.bill_type && billLabel({ bill_type: v.bill_type, number: v.bill_number })]
        .some((t) => String(t ?? "").toLowerCase().includes(needle))));
  }, [rows, issue, finalOnly, q]);
  const tally = useMemo(() => {
    const t = new Map();
    for (const v of filtered) t.set(v.position, (t.get(v.position) ?? 0) + 1);
    return [...t].sort((a, z) => z[1] - a[1]);
  }, [filtered]);
  const plain = usePlainSummaries(filtered.slice(0, shown).map(voteBill).filter(Boolean));

  if (state.status === "missing") return <main className="page"><h1>{tr("Member not found", "Miembro no encontrado")}</h1><p><Link to="/search">{tr(...LINK.search)}</Link></p></main>;
  if (state.status === "error") return <main className="page"><p className="notice">{tr("Couldn't load votes right now. Try again shortly.", "No se pudieron cargar los votos. Inténtelo de nuevo en un momento.")}</p></main>;
  const name = member ? (member.official_full_name ?? `${member.first_name} ${member.last_name}`) : "";

  return (
    <main className="page wide">
      <p className="fine"><Link to={memberPath(bioguide)}>{name || tr("Member", "Miembro")}</Link> · <Link to={comparePath(bioguide)}>{tr(...LINK.compare)}</Link></p>
      <h1>{tr("Roll-call votes", "Votaciones nominales")}{name && <>: {name}</>}<Ref id="src" text={<>{tr("Source: House Clerk and Senate.gov roll-call records; positions as recorded. Policy areas: Library of Congress, via GovInfo Bill Status.", "Fuente: registros de votaciones del Secretario de la Cámara y de Senate.gov; votos tal como se registraron (Yea = sí, Nay = no). Áreas de política: Biblioteca del Congreso, vía GovInfo Bill Status.")}</>} /></h1>
      <LearnLink topic="how-to-read-a-vote" />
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
            {issues.map(([k, n]) => <option key={k} value={k}>{k === NOMINATIONS ? tr(k, "Nominaciones") : k === NO_BILL ? tr(k, "Otras votaciones (sin proyecto ni persona nominada)") : areaName(k)} ({n})</option>)}
          </select>
        </label>
        <label>{tr("Search", "Buscar")}{" "}
          <input type="search" value={q} placeholder={tr("Bill, nominee or keyword", "Proyecto, persona nominada o palabra clave")} onChange={(e) => setParam("q", e.target.value)} />
        </label>
        <div className="toggle" role="group" aria-label={tr("Which votes to show", "Qué votos mostrar")}>
          <button type="button" aria-pressed={!finalOnly} className={finalOnly ? "" : "on"} onClick={() => setParam("final", "")}>{tr("All votes", "Todos los votos")}</button>
          <button type="button" aria-pressed={finalOnly} className={finalOnly ? "on" : ""} onClick={() => setParam("final", "1")}>{tr("Final votes only", "Solo votos finales")}</button>
        </div>
      </div>

      {state.status === "loading" ? <p>{tr("Loading…", "Cargando…")}</p> : (
        <>
          <p>
            {tr(`${filtered.length.toLocaleString()} vote${filtered.length === 1 ? "" : "s"}`, `${filtered.length.toLocaleString()} voto${filtered.length === 1 ? "" : "s"}`)}
            {tally.length > 0 && <>: {tally.map(([p, n]) => `${p} ${n}`).join(", ")}</>}.
          </p>
          {/* The words are the Clerk's, kept as recorded; first-time readers ask why there are four. */}
          {tally.some(([p]) => /^(Aye|No)$/.test(p)) && tally.some(([p]) => /^(Yea|Nay)$/.test(p)) && (
            <p className="fine">{tr("Yea and Aye both mean yes, and Nay and No both mean no: the House records different words for different kinds of votes.",
              "Yea y Aye significan sí, y Nay y No significan no: la Cámara registra palabras distintas según el tipo de votación.")}
              {tally.some(([p]) => !/^(Yea|Aye|Nay|No|Present|Not Voting|Guilty|Not Guilty)$/i.test(p)) && tr(" A person's name is a vote for that person in an election for Speaker.", " Un nombre de persona es un voto por esa persona en una elección para Presidente de la Cámara.")}</p>
          )}
          {filtered.length > 0 && (
            <table className="vote-table">
              <thead><tr><th>{tr("Date", "Fecha")}</th><th>{tr("Question", "Asunto")}</th><th>{tr("Vote", "Voto")}</th><th>{tr("Result", "Resultado")}</th></tr></thead>
              <tbody>
                {filtered.slice(0, shown).map((v) => {
                  return (
                    <tr key={v.vote_id}>
                      <td className="vt-date">{date(v.voted_at)}</td>
                      <td className="vt-q">
                        <VoteMeaning v={v} />
                        <KindLabel v={v} />
                        <a href={voteUrl(v.source_url)} lang="en">{v.question}</a>
                        <div className="fine">
                          {v.bill_type
                            ? <><BillLink b={{ congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number }} />{v.bill_title && <> · {v.bill_title}</>}{v.policy_area && <> · <Link to={areaPath(v.policy_area, v.bill_congress)}>{areaName(v.policy_area)}</Link></>}</>
                            : <LinkedText text={v.description} congress={v.congress} />}
                        </div>
                        <PlainLead map={plain} bill={voteBill(v)} />
                        <VoteBreakdownToggle voteId={v.vote_id} />
                      </td>
                      <td data-label={tr("Vote:", "Voto:")}><Position v={v} position={v.position} /></td>
                      <td data-label={tr("Result:", "Resultado:")}><VoteResult v={v} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <DownloadCsv rows={filtered} filename={`votes-${bioguide}-${congress}`} columns={[
            ["Date", (v) => easternDay(v.voted_at)], ["Chamber", (v) => v.chamber], ["Question", (v) => v.question],
            ["Bill", (v) => (v.bill_type ? `${v.bill_type.toUpperCase()} ${v.bill_number}` : "")], ["Bill title", (v) => v.bill_title],
            ["Issue", (v) => v.policy_area], ["Vote", (v) => v.position], ["Result", (v) => v.result], ["Source", (v) => v.source_url],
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
