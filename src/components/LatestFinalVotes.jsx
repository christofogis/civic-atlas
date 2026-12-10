import { useEffect, useState } from "react";
import { db } from "../lib/db.js";
import { date, ordinal } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { congressOn } from "../../lib/congress.js";
import { latestFinalVotes, finalQuestionFilter, congressStart, LATEST_FINAL_COUNT } from "../lib/finalVotes.js";
import { resultWord, voteTally } from "../lib/voteMeaning.js";
import { voteUrl } from "../lib/voteUrl.js";
import { Position, VoteMeaning } from "./Explain.jsx";
import SectionCard, { Empty } from "./SectionCard.jsx";
import { Link } from "react-router-dom";
import { memberVotesPath } from "../lib/paths.js";
import { LINK } from "../lib/linkText.js";

const COLS = "vote_id,chamber,question,result,voted_at,description,document_name,source_url,position,bill_congress,bill_type,bill_number,yea_total,nay_total,required,amendment_ref";

// The member's last five votes on final passage or adoption in the current Congress, newest first: the
// date, one plain sentence on what a Yes vote was for (fixed templates, src/lib/voteMeaning.js), the
// member's recorded position, the result and tally, and the clerk's own record. Which votes count is a
// fixed rule on the clerk's question wording (src/lib/finalVotes.js), the same for every member. Its own
// card: no money, polls or other figures inside it.
export default function LatestFinalVotes({ bioguide }) {
  const [rows, setRows] = useState(null);
  const congress = congressOn();
  useEffect(() => {
    let live = true;
    setRows(null);
    db.from("member_votes").select(COLS).eq("bioguide_id", bioguide).gte("voted_at", congressStart(congress))
      .or(finalQuestionFilter()).order("voted_at", { ascending: false }).limit(100)
      .then(({ data, error }) => { if (live) setRows(error ? false : latestFinalVotes(data, { n: LATEST_FINAL_COUNT, since: congressStart(congress) })); });
    return () => { live = false; };
  }, [bioguide, congress]);

  return (
    <SectionCard id="latest-votes" className="latest-votes" level={2} title={tr("Latest final votes", "Últimos votos finales")}
      sub={tr(`Votes on final passage or adoption in the ${ordinal(congress)} Congress, newest first. Each links to the official roll call.`,
        `Votos sobre la aprobación final o la adopción en el ${ordinal(congress)} Congreso, del más reciente al más antiguo. Cada uno enlaza al registro oficial.`)}>
      {rows === null ? <p className="fine">{tr("Loading…", "Cargando…")}</p>
        : rows === false ? <p className="notice">{tr("Couldn't load these votes right now. Try again shortly.", "No se pudieron cargar estos votos. Inténtelo de nuevo en un momento.")}</p>
        : rows.length === 0 ? <Empty>{tr(`No final-passage votes on record in the ${ordinal(congress)} Congress.`, `No hay votos de aprobación final registrados en el ${ordinal(congress)} Congreso.`)}</Empty>
        : (
          <ol className="final-votes">
            {rows.map((v) => {
              const tally = voteTally(v);
              return (
                <li key={v.vote_id}>
                  <div className="fv-head">
                    <span className="fv-date">{date(v.voted_at)}</span>
                    <span className="fv-chamber fine">{v.chamber === "house" ? tr("House", "Cámara") : tr("Senate", "Senado")}</span>
                  </div>
                  <VoteMeaning v={v} showFallback />
                  <p className="fv-pos">{tr("Recorded vote", "Voto registrado")}: <Position v={v} position={v.position} /></p>
                  <p className="fine fv-result"><strong lang="en">{resultWord(v)}</strong>{tally && <> <span className="vr-tally">{tally}</span></>}{" · "}
                    <a href={voteUrl(v.source_url)} rel="noopener">{v.chamber === "house" ? tr("House Clerk roll call", "Votación nominal del Secretario de la Cámara") : tr("Senate.gov roll call", "Votación nominal de Senate.gov")}</a></p>
                </li>
              );
            })}
          </ol>
        )}
      <p className="fine"><Link to="/methods#final-votes">{tr("Which votes count as final", "Qué votos cuentan como finales")}</Link>
        {" · "}<Link to={memberVotesPath(bioguide)}>{tr(...LINK.memberVotes)} →</Link></p>
    </SectionCard>
  );
}
