import { useEffect, useState } from "react";
import { db } from "../lib/db.js";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";

// A California legislator's floor votes (#50): how many roll calls they voted on, with the chamber median
// for not voting and the denominator (principle 6), then their votes newest first, the bill's subject line,
// motion and result as recorded, and a link to the Legislature's own votes page. The member is matched by
// chamber and district, and by the surname printed on the roll call appearing in their name; a name that
// doesn't match isn't shown. Same block for every member.
const VOTE = { AYE: ["Aye", "Sí"], NOE: ["No", "No"], ABS: ["Not voting", "Sin votar"] };
const STEP = 10;

export default function CaFloorVotes({ p, roles }) {
  const [d, setD] = useState(null);
  const [list, setList] = useState([]);
  const [n, setN] = useState(STEP);
  const role = roles.find((r) => r.type === "lower" || r.type === "upper");
  const house = role?.type === "lower" ? "assembly" : "senate";
  const code = role ? `${role.type === "lower" ? "AD" : "SD"}${String(role.district).padStart(2, "0")}` : null;
  useEffect(() => {
    if (!code) return;
    let live = true;
    Promise.all([
      db.from("state_floor_member_counts").select("*").eq("state", "CA").eq("house", house).eq("district", code),
      db.from("state_floor_medians").select("*").eq("state", "CA").eq("house", house),
    ]).then(([c, m]) => {
      if (!live) return;
      const mine = (c.data ?? []).filter((x) => p.name.toLowerCase().includes(x.printed_name.toLowerCase()));
      setD({ counts: mine, medians: m.data ?? [] });
    }, () => live && setD(false));
    return () => { live = false; };
  }, [code, house, p.name]);
  const who = d?.counts?.[0];
  useEffect(() => {
    if (!who) return;
    db.from("state_floor_votes").select("vote_key,bill_id,bill_label,voted_at,motion,ayes,noes,not_voting,result,subject,state_floor_positions!inner(vote)")
      .eq("state_floor_positions.district", who.district).eq("state_floor_positions.printed_name", who.printed_name).eq("session", who.session)
      .order("voted_at", { ascending: false }).limit(n)
      .then(({ data }) => setList(data ?? []), () => setList([]));
  }, [who?.district, who?.printed_name, n]);
  if (!code || !d) return null;
  const med = who && d.medians.find((x) => x.session === who.session);
  const ch = house === "assembly" ? tr("Assembly", "Asamblea") : tr("Senate", "Senado");
  return (
    <section className="ca-floor-votes">
      <h3>{tr("Floor votes", "Votaciones en el pleno")}</h3>
      {!who ? <p className="fine">{tr("No floor votes matched to this member in the Legislature's data for this session.", "No hay votaciones en el pleno vinculadas a este miembro en los datos de la Legislatura para esta sesión.")}</p> : <>
        <p>{tr(`${who.ayes.toLocaleString()} Aye, ${who.noes.toLocaleString()} No and ${who.not_voting.toLocaleString()} not voting, of the ${ch}'s ${med?.roll_calls?.toLocaleString() ?? "?"} floor roll calls this session${med && who.votes < med.roll_calls ? ` (on the roll for ${who.votes.toLocaleString()} of them)` : ""}.`,
          `${who.ayes.toLocaleString()} Sí, ${who.noes.toLocaleString()} No y ${who.not_voting.toLocaleString()} sin votar, de las ${med?.roll_calls?.toLocaleString() ?? "?"} votaciones nominales en el pleno de la ${ch} esta sesión${med && who.votes < med.roll_calls ? ` (figuraba en ${who.votes.toLocaleString()} de ellas)` : ""}.`)}
          {med && <span className="fine"> {tr(`Chamber median not voting: ${med.median_not_voting} (${med.members} members).`, `Mediana de la cámara sin votar: ${med.median_not_voting} (${med.members} miembros).`)}</span>}</p>
        <p className="fine">{tr("The record doesn't say why a member didn't vote.", "El registro no dice por qué un miembro no votó.")}</p>
        <ul className="plain record-items">
          {list.map((v) => (
            <li key={v.vote_key}>
              <strong>{tr(...VOTE[v.state_floor_positions[0]?.vote] ?? [v.state_floor_positions[0]?.vote, v.state_floor_positions[0]?.vote])}</strong> · <a href={`https://leginfo.legislature.ca.gov/faces/billVotesClient.xhtml?bill_id=${v.bill_id}`} rel="noopener">{v.bill_label}</a>
              {v.subject && <> · <span lang="en">{v.subject}</span></>}
              <div className="fine">{date(v.voted_at.slice(0, 10))} · <span lang="en">{v.motion}</span> · {v.ayes}–{v.noes}, {v.result}</div>
            </li>
          ))}
        </ul>
        {list.length >= n && <button type="button" className="link" onClick={() => setN(n + STEP * 3)}>{tr("Show more", "Mostrar más")}</button>}
        <p className="fine">{tr("From the Legislative Counsel's bulk data; motions and names as recorded. ", "De los datos masivos de la Oficina del Consejo Legislativo; mociones y nombres tal como se registraron. ")}<a href="/methods#ca-floor-votes">{tr("How members are matched", "Cómo se vinculan los miembros")}</a></p>
      </>}
    </section>
  );
}
