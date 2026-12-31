import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { myRepresentatives } from "../lib/myReps.js";
import { positionMeaning } from "../lib/voteKind.js";
import { isPassageVote } from "../../lib/weeklyBill.js";
import { useAmended, changedAfter } from "../lib/earlierText.js";
import { voteUrl } from "../lib/voteUrl.js";
import { votePath } from "../lib/votePaths.js";
import MemberLink from "./MemberLink.jsx";

// "How your members voted": the visitor's own members (remembered on this device from their last
// address lookup) and their recorded position on the bill's final vote in each chamber, in plain
// words, with links to the vote page and the official roll call. Renders nothing when no members
// are remembered or none of their chambers took a passage roll call. Same wording for every member.
// `votes`: roll calls on the bill. `mainVote`: the roll call to use for its chamber (default: the latest passage vote).
// The record keeps the clerk's words (Yea, Nay); here they are said as Yes and No.
export const plainPosition = (p) => {
  const s = String(p ?? "");
  if (/^(Yea|Aye|Yes|Guilty)$/i.test(s)) return tr("Yes", "Sí");
  if (/^(Nay|No|Not Guilty)$/i.test(s)) return tr("No", "No");
  if (/^Present$/i.test(s)) return tr("Present (neither yes nor no)", "Presente (ni sí ni no)");
  if (/^Not Voting$/i.test(s)) return tr("Did not vote", "No votó");
  return s;
};

export default function MyMembersVote({ votes, mainVote = null, title = tr("How your members voted", "Cómo votaron sus miembros"), level = 2 }) {
  const mine = useMemo(() => myRepresentatives(), []);
  const [rows, setRows] = useState(null);
  // Only votes on the bill as it reads now or with no later change by the other chamber (lib/earlierText.js).
  const amended = useAmended();
  const passage = amended ? (votes ?? []).filter((v) => isPassageVote(v) && !changedAfter(v, amended)) : [];
  const finalFor = (chamber) => (mainVote?.chamber === chamber ? mainVote
    : passage.filter((x) => x.chamber === chamber).sort((a, z) => z.voted_at.localeCompare(a.voted_at))[0] ?? null);
  const ids = [...new Set(["house", "senate"].map(finalFor).filter(Boolean).map((v) => v.vote_id))];
  useEffect(() => {
    if (!mine.size || !ids.length) return undefined;
    let live = true;
    Promise.all([
      db.from("member_directory").select("bioguide_id,name,chamber,state,district,party").in("bioguide_id", [...mine]),
      db.from("vote_position_details").select("vote_id,bioguide_id,position").in("vote_id", ids).in("bioguide_id", [...mine]),
    ]).then(([m, p]) => live && setRows({ people: m.data ?? [], positions: p.data ?? [] }))
      .catch(() => live && setRows({ people: [], positions: [] }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, ids.join(",")]);
  if (!mine.size || !ids.length || !rows) return null;
  const list = rows.people.filter((m) => finalFor(m.chamber)).sort((a, z) => a.name.localeCompare(z.name));
  if (!list.length) return null;
  const H = `h${level}`;
  const chamberName = (ch) => (ch === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara"));
  return (
    <section className="my-members-vote" aria-label={title}>
      <H className="small">{title}</H>
      <ul className="plain">
        {list.map((m) => {
          const v = finalFor(m.chamber);
          const p = rows.positions.find((r) => r.vote_id === v.vote_id && r.bioguide_id === m.bioguide_id);
          const meaning = p ? positionMeaning(v, p.position) : null;
          return (
            <li key={m.bioguide_id}>
              <MemberLink p={m} withTag />:{" "}
              {p ? <><strong>{plainPosition(p.position)}</strong>{meaning && /^(Yea|Aye|Yes|Nay|No|Guilty|Not Guilty)$/i.test(p.position) ? <> ({meaning})</> : null}</>
                : <span>{tr("not on this roll call", "no figura en esta votación")}</span>}
              <span className="note"> · {chamberName(m.chamber)}, {date(v.voted_at)} · <Link to={votePath(v)}>{tr("vote page", "página de la votación")}</Link> · <a href={voteUrl(v.source_url)}>{tr("official record", "registro oficial")}</a></span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
