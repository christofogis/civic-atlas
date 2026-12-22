import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { PartyBadge } from "./PartyTag.jsx";

// The Legislature's floor votes on the bill behind a measure (#15): each vote's tally against the
// two-thirds-of-membership threshold the constitution sets for bonds and legislative amendments, the
// motion as printed, and every member's position one tap deeper, alphabetical within Aye, No and
// not voting. From the Legislative Counsel's bulk export (scripts/data/ca_measure_votes.py). Same
// layout for every member and party; no adjectives about the margin.
const VOTE = { AYE: ["Aye", "Sí"], NOE: ["No", "No"], ABS: ["Not voting", "Sin votar"] };
const HOUSE = { assembly: ["Assembly", "Asamblea"], senate: ["Senate", "Senado"] };

export default function MeasureFloorVotes({ v }) {
  if (!v?.floor_votes?.length) return null;
  return (
    <>
      <h4 className="small">{tr("How the Legislature voted", "Cómo votó la Legislatura")}</h4>
      <ul className="plain measure-votes">
        {v.floor_votes.map((f, i) => (
          <li key={i}>
            <strong>{tr(...HOUSE[f.house])}, {date(f.date)}:</strong>{" "}
            {tr(`${f.ayes} of ${f.seats} voted Aye (${f.needed} needed, two-thirds of ${f.seats}); ${f.noes} No, ${f.not_voting} not voting.`,
              `${f.ayes} de ${f.seats} votaron Sí (se necesitaban ${f.needed}, dos tercios de ${f.seats}); ${f.noes} No, ${f.not_voting} sin votar.`)}
            {f.motion && <div className="fine" lang="en">{f.motion} · {f.result}</div>}
            <details className="fold fold-inline">
              <summary><span className="fold-title">{tr("How each member voted", "Cómo votó cada miembro")}</span></summary>
              {["AYE", "NOE", "ABS"].map((code) => {
                const ms = f.members.filter((m) => m.vote === code).sort((a, z) => a.name.localeCompare(z.name));
                if (!ms.length) return null;
                return <p key={code} className="fine"><strong>{tr(...VOTE[code])} ({ms.length}):</strong> {ms.map((m, k) => <span key={m.name}>{k ? ", " : ""}{m.name}{m.party && <> <PartyBadge party={m.party} /></>}</span>)}</p>;
              })}
            </details>
          </li>
        ))}
      </ul>
      <p className="fine">{tr("Recorded by the Legislature; names as printed on the roll call. ", "Registrado por la Legislatura; nombres tal como aparecen en la votación. ")}
        <a href={v.votes_url} rel="noopener">{tr(`All votes on ${v.bill} (leginfo.legislature.ca.gov)`, `Todas las votaciones sobre ${v.bill} (leginfo.legislature.ca.gov)`)}</a></p>
    </>
  );
}

// One line per ballot-measure floor vote this legislator cast (#15), the same layout for every member: the
// member is matched by chamber and district on the vote's date, and by the surname printed on the roll
// call appearing in their name. Unmatched votes aren't shown rather than guessed.
export function CaMeasureVotes({ p, roles }) {
  const [d, setD] = useState(null);
  useEffect(() => { fetch("/data/measures/ca-measure-votes.json").then((r) => (r.ok ? r.json() : null)).then(setD, () => setD(null)); }, []);
  if (!d) return null;
  const lines = [];
  for (const [mid, m] of Object.entries(d.measures)) for (const f of m.floor_votes) {
    const type = f.house === "assembly" ? "lower" : "upper", prefix = f.house === "assembly" ? "AD" : "SD";
    const role = roles.find((r) => r.type === type && (!r.start_date || r.start_date <= f.date) && (!r.end_date || r.end_date > f.date));
    if (!role) continue;
    const code = `${prefix}${String(role.district).padStart(2, "0")}`;
    const mem = f.members.find((x) => x.district === code && p.name.toLowerCase().includes(x.name.toLowerCase()));
    if (mem) lines.push({ mid, m, f, mem });
  }
  return (
    <section className="ca-measure-votes">
      <h3>{tr("Votes on bills that became ballot measures", "Votos sobre proyectos que pasaron a la boleta")}</h3>
      {lines.length === 0 ? <p className="fine">{tr("No recorded floor vote by this member on a bill now on the ballot.", "No hay voto en el pleno registrado de este miembro sobre un proyecto que ahora está en la boleta.")}</p> : (
        <ul className="plain">
          {lines.map(({ mid, m, f, mem }, i) => (
            <li key={i}><strong>{tr(...VOTE[mem.vote])}</strong> · <Link to={`/measures#${mid}`}>{m.bill}</Link> · {tr(...HOUSE[f.house])}, {date(f.date)}
              <div className="fine" lang="en">{f.motion} · {f.ayes}–{f.noes}, {f.result}</div></li>
          ))}
        </ul>
      )}
      <p className="fine">{tr("Rule: every floor vote on a bill that became a ballot measure. California only for now. ", "Regla: cada voto en el pleno sobre un proyecto que pasó a la boleta. Solo California por ahora. ")}<Link to="/methods#ca-measure-votes">{tr("How this is matched", "Cómo se vincula")}</Link></p>
    </section>
  );
}
