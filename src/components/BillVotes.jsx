import { PositionChip } from "./VoteLine.jsx";
import { useEffect, useRef, useState } from "react";
import { db } from "../lib/db.js";
import { tr } from "../lib/lang.js";
import { myRepresentatives } from "../lib/myReps.js";
import { searchMembers } from "../lib/members.js";
import VoteList from "./VoteList.jsx";
import { PartyTag } from "./PartyTag.jsx";
import { Link } from "react-router-dom";
import { memberBillPath } from "../lib/votePaths.js";
import { stageRows, compactRows } from "../../lib/wordsVotes.js";

// The bill page's roll-call votes with one chosen member's position on each line: the visitor's
// remembered representatives are offered first, any member by name search. Positions as recorded,
// one per line; nothing compares one line with another. The parts (useChosenMember,
// useMemberPositions, MemberPicker, positionText, PositionNote) work with any VoteList.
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
// One short position for a row: as recorded, or "—" (explained by <PositionNote>).
export function positionText(ready, position) {
  if (!ready) return "…";
  return position ? <strong lang="en">{position}</strong> : <span title={tr("No recorded position", "Sin voto registrado")}>—</span>;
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

// The bill page's roll-call votes: one line per vote (VoteList), with a picker above for one
// member whose recorded position is added to each line.
export default function BillVotes({ votes, bill }) {
  const { mine, member, setMember } = useChosenMember();
  const [all, setAll] = useState(false);
  const ids = (votes ?? []).map((v) => v.vote_id);
  const pos = useMemberPositions(member, ids);
  if (!ids.length) return null;
  const c = compactRows(stageRows(votes, pos.rows), all);
  const byId = new Map(c.rows.map((r) => [r.vote_id, r]));
  return (
    <div className="bill-votes">
      <p className="fine">
        {tr("Floor roll calls only: committee votes and votes taken by voice have no member-by-member record here. Choose a member to add their recorded position to each vote.",
          "Solo votaciones nominales en el pleno: las votaciones en comités y a viva voz no tienen aquí un registro miembro por miembro. Elija un miembro para añadir su voto registrado a cada votación.")}
        {c.compact && tr(` Shown: the ${c.passage} votes to pass it, of ${c.total} roll calls.`, ` Se muestran las ${c.passage} votaciones para aprobarlo, de ${c.total} votaciones.`)}
      </p>
      <MemberPicker mine={mine} member={member} setMember={setMember} />
      {member && bill && <p className="fine"><Link to={memberBillPath(member.bioguide_id, bill)}>{tr(`Everything ${member.name} did on this bill`, `Todo lo que hizo ${member.name} sobre este proyecto`)}</Link></p>}
      <VoteList votes={c.rows} topicFrom="question" positionLabel={member?.name}
        position={member ? (v) => (pos.ready ? (byId.get(v.vote_id)?.position ? <PositionChip position={byId.get(v.vote_id).position} /> : <span title={tr("No recorded position", "Sin voto registrado")}>—</span>) : "…") : undefined} />
      {c.can && (
        <p><button type="button" className="link" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? tr(`Show only the ${c.passage} votes to pass it`, `Mostrar solo las ${c.passage} votaciones para aprobarlo`)
            : tr(`Show all ${c.total} roll calls, including amendments and motions`, `Mostrar las ${c.total} votaciones, incluidas enmiendas y mociones`)}
        </button></p>
      )}
      <PositionNote show={member && pos.ready && c.rows.some((v) => !v.position)} error={pos.error} />
    </div>
  );
}
