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

// The parts below are exported so the "for a chosen member" column can move into another roll-call
// table as is: useChosenMember() (the visitor's remembered representatives, the first preselected),
// useMemberPositions(member, voteIds), <MemberPicker>, <PositionCell> and <PositionNote>.
export function useChosenMember() {
  const [mine, setMine] = useState([]);
  const [member, setMember] = useState(null);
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
  return { mine, member, setMember };
}

// One member's recorded positions on the given roll calls: {ready, error, byVote: Map(vote_id -> position)}.
export function useMemberPositions(member, voteIds) {
  const [st, setSt] = useState({ id: null, rows: [], status: "idle" });
  const key = (voteIds ?? []).join(",");
  useEffect(() => {
    if (!member || !voteIds?.length) return;
    let live = true;
    setSt({ id: member.bioguide_id, rows: [], status: "loading" });
    db.from("member_votes").select("vote_id,position").eq("bioguide_id", member.bioguide_id).in("vote_id", voteIds)
      .then(({ data, error }) => live && setSt({ id: member.bioguide_id, rows: data ?? [], status: error ? "error" : "done" }));
    return () => { live = false; };
  }, [member?.bioguide_id, key]);
  const ready = !!member && st.id === member.bioguide_id && st.status === "done";
  return { ready, error: st.status === "error", rows: ready ? st.rows : [] };
}

export function MemberPicker({ mine, member, setMember }) {
  return (
    <>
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
    </>
  );
}

// A table cell with the member's position on one roll call (v carries question and chamber).
export function PositionCell({ v, member, ready, position }) {
  return (
    <td data-label={`${member.name}:`}>
      {!ready ? "…" : position ? <Position v={v} position={position} /> : <span title={tr("No recorded position", "Sin voto registrado")}>—</span>}
    </td>
  );
}

export function PositionNote({ show, error }) {
  return (
    <>
      {show && <p className="fine">{tr("— No recorded position for this member on that roll call: it was taken in the other chamber or outside their time in office, or it was a vote delegates can't cast.",
        "— Este miembro no tiene un voto registrado en esa votación: se hizo en la otra cámara o fuera de su tiempo en el cargo, o era una votación en la que los delegados no pueden votar.")}</p>}
      {error && <p className="notice">{tr("Couldn't load this member's positions.", "No se pudieron cargar los votos de este miembro.")}</p>}
    </>
  );
}

export default function StageVotes({ votes }) {
  const { mine, member, setMember } = useChosenMember();
  const ids = (votes ?? []).map((v) => v.vote_id);
  const pos = useMemberPositions(member, ids);
  if (!ids.length) return null;
  const rows = stageRows(votes, pos.rows);
  return (
    <section className="section stage-votes" aria-labelledby="stage-votes">
      <h3 id="stage-votes">{tr("How members voted at each stage", "Cómo votaron los miembros en cada etapa")}</h3>
      <p className="fine">
        {tr("Every recorded floor vote on this bill, in the order taken, with the question and result as the House Clerk and Senate recorded them. Floor roll calls only: committee votes and votes taken by voice have no member-by-member roll-call record here.",
          "Cada votación registrada en el pleno sobre este proyecto, en el orden en que se hizo, con el asunto y el resultado tal como los registraron el Secretario de la Cámara y el Senado. Solo votaciones nominales en el pleno: las votaciones en comités y las votaciones a viva voz no tienen aquí un registro miembro por miembro.")}
      </p>
      <MemberPicker mine={mine} member={member} setMember={setMember} />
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
              {member && <PositionCell v={v} member={member} ready={pos.ready} position={v.position} />}
            </tr>
          ))}
        </tbody>
      </table>
      <PositionNote show={member && pos.ready && rows.some((v) => !v.position)} error={pos.error} />
    </section>
  );
}
