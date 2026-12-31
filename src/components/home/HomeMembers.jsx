import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { congressOn } from "../../../lib/congress.js";
import { db } from "../../lib/db.js";
import { finalQuestionFilter, congressStart, latestFinalVotes } from "../../lib/finalVotes.js";
import { date, ordinal } from "../../lib/format.js";
import { tr } from "../../lib/lang.js";
import { memberPath } from "../../lib/paths.js";
import { usePlainSummaries, voteBill } from "../../lib/plainSummaries.js";
import { votePath } from "../../lib/votePaths.js";
import { PartyTag } from "../PartyTag.jsx";
import Portrait from "../Portrait.jsx";
import TextReplaced from "../TextReplaced.jsx";
import { TextChangedLine } from "../TextChangedNote.jsx";
import { Outcome, PositionChip, Topic } from "../VoteLine.jsx";

// The reader's own members of Congress (from the last lookup on this device): portrait, party letter, seat,
// and their latest final vote (src/lib/finalVotes.js, the same rule as the member page). Same card for every
// member. Senators first, then the representative; by last name.
const COLS = "vote_id,chamber,question,result,voted_at,description,document_name,source_url,position,bill_title,bill_congress,bill_type,bill_number,yea_total,nay_total,required,amendment_ref";
const etDay = (ts) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(ts));

// One member's record for one Congress, /member/<id>/congress/<n>. The page is being built separately: turn this
// on in the commit that adds its route in src/main.jsx.
const RECORD_PAGE = false;
export const memberCongressPath = (id, congress) => `/member/${id}/congress/${congress}`;

export default function HomeMembers({ ids }) {
  const sig = [...ids].sort().join(",");
  const congress = congressOn();
  const [people, setPeople] = useState(null);
  const [votes, setVotes] = useState({});
  useEffect(() => {
    let live = true;
    const list = sig ? sig.split(",") : [];
    setPeople(null); setVotes({});
    db.from("member_directory").select("bioguide_id,name,last_name,chamber,state,district,party,serving").in("bioguide_id", list)
      .then(({ data, error }) => live && setPeople(error ? false : (data ?? []).sort((a, z) => z.chamber.localeCompare(a.chamber) || a.last_name.localeCompare(z.last_name))), () => live && setPeople(false));
    for (const id of list) {
      db.from("member_votes").select(COLS).eq("bioguide_id", id).gte("voted_at", congressStart(congress)).or(finalQuestionFilter()).order("voted_at", { ascending: false }).limit(20)
        .then(({ data, error }) => live && setVotes((s) => ({ ...s, [id]: error ? false : latestFinalVotes(data, { n: 1, since: congressStart(congress) })[0] ?? null })), () => live && setVotes((s) => ({ ...s, [id]: false })));
    }
    return () => { live = false; };
  }, [sig, congress]);
  const plain = usePlainSummaries(Object.values(votes).filter(Boolean).map(voteBill).filter(Boolean));
  // Bills whose text was replaced after their title was written (S. 1353 became a FISA extension): say so here too.
  const [replaced, setReplaced] = useState([]);
  const nums = [...new Set(Object.values(votes).filter((v) => v?.bill_number).map((v) => v.bill_number))].sort().join(",");
  useEffect(() => {
    if (!nums) return undefined;
    let live = true;
    db.from("bills").select("congress,bill_type,number,summary_text_replaced").eq("congress", congress).in("number", nums.split(",").map(Number)).eq("summary_text_replaced", true)
      .then(({ data }) => live && setReplaced(data ?? []), () => {});
    return () => { live = false; };
  }, [nums, congress]);
  const replacedBill = (v) => replaced.find((b) => b.bill_type === v.bill_type && b.number === v.bill_number);
  if (people === null) return <p className="note">{tr("Loading…", "Cargando…")}</p>;
  if (!people) return <p className="notice">{tr("Couldn't load your members right now. Try again shortly.", "No se pudieron cargar sus miembros. Inténtelo de nuevo en un momento.")}</p>;
  return (
    <ul className="hm-list">
      {people.map((m) => {
        const v = votes[m.bioguide_id];
        return (
          <li key={m.bioguide_id} className="hm-card">
            <Link to={memberPath(m.bioguide_id)} className="hm-face" tabIndex={-1} aria-hidden="true">
              <Portrait size="small" party={m.party} src={`https://unitedstates.github.io/images/congress/225x275/${m.bioguide_id}.jpg`} width="60" height="73" />
            </Link>
            <div className="hm-body">
              <h3><Link to={memberPath(m.bioguide_id)}>{m.name}</Link></h3>
              <p className="hm-seat"><PartyTag p={m} /> {m.serving === false ? tr("No longer in office", "Ya no ocupa el cargo") : m.chamber === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara de Representantes")}</p>
            </div>
            <div className="hm-vote">
              {v === undefined ? <p className="hm-when">{tr("Loading…", "Cargando…")}</p>
                : v === false ? <p className="hm-when">{tr("Couldn't load the latest vote.", "No se pudo cargar el último voto.")}</p>
                : v === null ? <p className="hm-when">{tr(`No final votes yet in the ${ordinal(congress)} Congress.`, `Aún no hay votos finales en el ${ordinal(congress)} Congreso.`)}</p>
                : <>
                  <p className="hm-when">{tr("Latest final vote", "Último voto final")}, {date(etDay(v.voted_at))}</p>
                  <p className="hm-pos"><PositionChip position={v.position} /> <Outcome v={v} /></p>
                  <p className="hm-topic"><Topic v={v} plain={plain} linked /></p>
                  {replacedBill(v) ? <TextReplaced bill={replacedBill(v)} as="p" className="hm-replaced" /> : <TextChangedLine v={v} as="p" className="hm-when" />}
                  <p className="hm-links"><Link to={votePath(v)}>{tr("See this vote", "Ver esta votación")}</Link>
                    {RECORD_PAGE && <Link to={memberCongressPath(m.bioguide_id, congress)}>{tr(`Record in the ${ordinal(congress)} Congress`, `Registro en el ${ordinal(congress)} Congreso`)}</Link>}</p>
                </>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
