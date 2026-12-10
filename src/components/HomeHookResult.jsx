import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { voteUrl } from "../lib/voteUrl.js";
import { votePath } from "../lib/votePaths.js";
import VoteResult from "./VoteResult.jsx";
import MyMembersVote from "./MyMembersVote.jsx";

// What the home hook reveals after the visitor answers: the recorded result of this week's bill's
// vote (read only now, so the page's first load never reads the vote tables), and how the visitor's
// remembered members voted on it. Each with its link to the vote page and the official record.
const VOTE_COLUMNS = "vote_id,chamber,voted_at,question,description,document_name,result,required,amendment_ref,bill_type,bill_number,yea_total,nay_total,source_url";

export default function HomeHookResult({ voteId }) {
  const [v, setV] = useState(undefined);
  useEffect(() => {
    let live = true;
    if (!voteId) { setV(null); return undefined; }
    db.from("votes").select(VOTE_COLUMNS).eq("vote_id", voteId).maybeSingle()
      .then((x) => live && setV(x.data ?? null), () => live && setV(null));
    return () => { live = false; };
  }, [voteId]);
  if (v === undefined) return <p className="note">{tr("Loading…", "Cargando…")}</p>;
  if (!v) return null;
  const chamber = v.chamber === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara");
  return (
    <>
      <p>
        {tr("Recorded result", "Resultado registrado")}: <strong><VoteResult v={v} /></strong> ({tr("Yes", "Sí")} {v.yea_total}, {tr("No", "No")} {v.nay_total})
        <span className="note"> · {chamber}, {date(v.voted_at)} · <Link to={votePath(v)}>{tr("vote page", "página de la votación")}</Link> · <a href={voteUrl(v.source_url)}>{tr("official record", "registro oficial")}</a></span>
      </p>
      <MyMembersVote votes={[v]} mainVote={v} level={3} />
    </>
  );
}
