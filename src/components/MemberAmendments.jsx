import { useEffect, useState } from "react";
import { db } from "../lib/db.js";
import { date, ordinal } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import BillLink from "./BillLink.jsx";

// Amendments a member offered (#22): the count by Congress and chamber with the chamber median and how
// many members it's taken over (principle 6), then the list, newest first, each with its purpose and
// latest action as Congress.gov prints them. Same block on every member's page; never ranked.
const SHOWN = 4;
const amdLabel = (a) => `${a.amendment_type === "samdt" ? "S.Amdt." : "H.Amdt."} ${a.number}`;
const amdUrl = (a) => `https://www.congress.gov/amendment/${a.congress}th-congress/${a.amendment_type === "samdt" ? "senate" : "house"}-amendment/${a.number}`;

export default function MemberAmendments({ bioguide }) {
  const [d, setD] = useState(null);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let live = true;
    Promise.all([
      db.from("member_amendment_counts").select("congress,chamber,offered").eq("bioguide_id", bioguide),
      db.from("chamber_amendment_medians").select("*"),
      db.from("amendments").select("congress,amendment_type,number,purpose,description,amended_bill_type,amended_bill_number,amended_amendment,submitted_date,proposed_date,latest_action_date,latest_action_text")
        .eq("sponsor_bioguide_id", bioguide).order("submitted_date", { ascending: false, nullsFirst: false }).limit(500),
      db.from("ingest_runs").select("note").eq("job", "amendments").eq("status", "succeeded").order("finished_at", { ascending: false }).limit(1),
    ]).then(([c, m, a, r]) => live && setD({ counts: c.data ?? [], medians: m.data ?? [], list: a.data ?? [], loaded: Boolean(r.data?.[0]) && !/stopped at/.test(r.data[0].note ?? "") }), () => live && setD(false));
    return () => { live = false; };
  }, [bioguide]);
  // Shown once a run has read the whole list (not one stopped part-way through the backfill), so no
  // member's count is short because their amendments weren't reached yet.
  if (!d || !d.loaded) return null;
  const rows = d.counts.filter((c) => c.congress <= 119).sort((x, z) => z.congress - x.congress);
  const shown = all ? d.list : d.list.slice(0, SHOWN);
  return (
    <div className="member-amendments">
      <h3>{tr("Amendments offered since 2023", "Enmiendas presentadas desde 2023")}</h3>
      {rows.length > 0 && (
        <ul className="plain">
          {rows.map((c) => {
            const med = d.medians.find((x) => x.congress === c.congress && x.chamber === c.chamber);
            const ch = c.chamber === "house" ? tr("House", "Cámara") : tr("Senate", "Senado");
            return <li key={`${c.congress}${c.chamber}`}><strong>{c.offered}</strong> {tr(c.offered === 1 ? "amendment" : "amendments", c.offered === 1 ? "enmienda" : "enmiendas")} · {ordinal(c.congress)} {tr("Congress", "Congreso")}, {ch}
              {med && <span className="fine"> · {tr(`chamber median ${med.median_offered} (${med.members} members)`, `mediana de la cámara ${med.median_offered} (${med.members} miembros)`)}</span>}</li>;
          })}
        </ul>
      )}
      {d.list.length === 0 ? <p>{tr("None on record.", "Ninguna registrada.")}</p> : (
        <ul className="plain record-items">
          {shown.map((a) => (
            <li key={`${a.congress}${a.amendment_type}${a.number}`}>
              <a href={amdUrl(a)} lang="en">{amdLabel(a)}</a>
              {a.amended_bill_type && <> {tr("to", "a")} <BillLink b={{ congress: a.congress, bill_type: a.amended_bill_type, number: a.amended_bill_number }} /></>}
              {a.amended_amendment && <> ({tr("to", "a")} <span lang="en">{a.amended_amendment}</span>)</>}
              {(a.submitted_date || a.proposed_date) && <span className="fine"> · {date(a.submitted_date ?? a.proposed_date)}</span>}
              {(a.purpose || a.description) && <div lang="en">{a.purpose ?? a.description}</div>}
              {a.latest_action_text && <div className="fine">{tr("Latest action", "Última acción")} {date(a.latest_action_date)}: <span lang="en">{a.latest_action_text}</span></div>}
            </li>
          ))}
        </ul>
      )}
      {d.list.length > SHOWN && <button type="button" className="link" onClick={() => setAll(!all)}>{all ? tr("Show fewer", "Mostrar menos") : tr(`Show all ${d.list.length}`, `Mostrar las ${d.list.length}`)}</button>}
      <p className="fine">{tr("From Congress.gov (Library of Congress). Purposes and actions as printed.", "De Congress.gov (Biblioteca del Congreso). Propósitos y acciones tal como se publican, en inglés.")}</p>
    </div>
  );
}
