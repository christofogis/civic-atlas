import { useEffect, useRef, useState } from "react";
import { db } from "../lib/db.js";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { voteUrl } from "../lib/voteUrl.js";
import { myRepresentatives } from "../lib/myReps.js";
import { searchMembers } from "../lib/members.js";
import { Position } from "./Explain.jsx";
import { PartyTag } from "./PartyTag.jsx";
import { stageRows } from "../../lib/wordsVotes.js";

// "How members voted at each stage" (bill pages): every floor roll call on the bill in the order
// taken (date, chamber, question and result as the clerks recorded them) and, for one member the
// visitor picks (their own representatives from the last address lookup are offered first), that
// member's recorded position on each. Positions are shown as recorded, one row per roll call; nothing
// compares one row with another. Reusable: <StageVotes votes={votes} /> with the bill's roll calls.
const chamberName = (c) => (c === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara"));
const who = (m) => m ? <>{m.name} <PartyTag p={m} /></> : null;

function MemberSearch({ onPick }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState([]);
  const timer = useRef(null);
  useEffect(() => {
    clearTimeout(timer.current);
    if (q.trim().length < 2) { setHits([]); return; }
    timer.current = setTimeout(() => searchMembers(q, 8).then(setHits).catch(() => setHits([])), 250);
    return () => clearTimeout(timer.current);
  }, [q]);
  return (
    <div className="stage-search">
      <label htmlFor="stage-member">{tr("Another member", "Otro miembro")}</label>
      <input id="stage-member" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off"
        placeholder={tr("Name", "Nombre")} />
      {hits.length > 0 && (
        <ul className="plain stage-hits">
          {hits.map((m) => (
            <li key={m.bioguide_id}><button type="button" className="link" onClick={() => { onPick(m); setQ(""); setHits([]); }}>{who(m)}</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function StageVotes({ votes }) {
  const [mine, setMine] = useState([]);       // the visitor's remembered representatives
  const [member, setMember] = useState(null);
  const [positions, setPositions] = useState({ id: null, rows: [], status: "idle" });
  const ids = (votes ?? []).map((v) => v.vote_id);

  useEffect(() => {
    const remembered = [...myRepresentatives()];
    if (!remembered.length) return;
    let live = true;
    db.from("member_directory").select("bioguide_id,name,chamber,state,district,party").in("bioguide_id", remembered)
      .then(({ data }) => {
        if (!live || !data) return;
        const ordered = remembered.map((id) => data.find((m) => m.bioguide_id === id)).filter(Boolean);
        setMine(ordered);
        setMember((cur) => cur ?? ordered[0] ?? null);
      });
    return () => { live = false; };
  }, []);

  const key = ids.join(",");
  useEffect(() => {
    if (!member || !ids.length) return;
    let live = true;
    setPositions({ id: member.bioguide_id, rows: [], status: "loading" });
    db.from("member_votes").select("vote_id,position").eq("bioguide_id", member.bioguide_id).in("vote_id", ids)
      .then(({ data, error }) => live && setPositions({ id: member.bioguide_id, rows: data ?? [], status: error ? "error" : "done" }));
    return () => { live = false; };
  }, [member?.bioguide_id, key]);

  if (!ids.length) return null;
  const showPos = member && positions.id === member.bioguide_id && positions.status === "done";
  const rows = stageRows(votes, showPos ? positions.rows : []);
  return (
    <section className="section stage-votes" aria-labelledby="stage-votes">
      <h3 id="stage-votes">{tr("How members voted at each stage", "Cómo votaron los miembros en cada etapa")}</h3>
      <p className="fine">
        {tr("Every recorded floor vote on this bill, in the order taken, with the question and result as the House Clerk and Senate recorded them. Floor roll calls only: committee votes and votes taken by voice have no member-by-member roll-call record here.",
          "Cada votación registrada en el pleno sobre este proyecto, en el orden en que se hizo, con el asunto y el resultado tal como los registraron el Secretario de la Cámara y el Senado. Solo votaciones nominales en el pleno: las votaciones en comités y las votaciones a viva voz no tienen aquí un registro miembro por miembro.")}
      </p>
      <div className="stage-pick">
        {mine.length > 0 && (
          <div className="toggle" role="group" aria-label={tr("Your representatives", "Sus representantes")}>
            {mine.map((m) => (
              <button key={m.bioguide_id} type="button" aria-pressed={member?.bioguide_id === m.bioguide_id}
                className={member?.bioguide_id === m.bioguide_id ? "on" : ""} onClick={() => setMember(m)}>{m.name}</button>
            ))}
          </div>
        )}
        <MemberSearch onPick={setMember} />
      </div>
      {member && <p className="stage-who">{tr("Positions shown", "Votos mostrados")}: {who(member)}</p>}
      <table className="vote-table stage-table">
        <thead>
          <tr>
            <th>{tr("Date", "Fecha")}</th><th>{tr("Chamber", "Cámara")}</th><th>{tr("Question", "Asunto")}</th><th>{tr("Result", "Resultado")}</th>
            {member && <th>{tr("Position", "Voto")}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((v) => (
            <tr key={v.vote_id}>
              <td className="vt-date">{date(v.voted_at)}</td>
              <td>{chamberName(v.chamber)}</td>
              <td className="vt-q"><a href={voteUrl(v.source_url)} lang="en">{v.question}</a></td>
              <td data-label={tr("Result:", "Resultado:")}><span lang="en">{v.result}</span></td>
              {member && (
                <td data-label={`${member.name}:`}>
                  {!showPos ? "…" : v.position ? <Position v={v} position={v.position} /> : <span title={tr("No recorded position", "Sin voto registrado")}>—</span>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {member && showPos && rows.some((v) => !v.position) && (
        <p className="fine">{tr("— No recorded position for this member on that roll call: it was taken in the other chamber or outside their time in office, or it was a vote delegates can't cast.",
          "— Este miembro no tiene un voto registrado en esa votación: se hizo en la otra cámara o fuera de su tiempo en el cargo, o era una votación en la que los delegados no pueden votar.")}</p>
      )}
      {positions.status === "error" && <p className="notice">{tr("Couldn't load this member's positions.", "No se pudieron cargar los votos de este miembro.")}</p>}
    </section>
  );
}
