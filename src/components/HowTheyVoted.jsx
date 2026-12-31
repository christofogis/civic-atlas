import { Link } from "react-router-dom";
import { tr } from "../lib/lang.js";
import { date } from "../lib/format.js";
import { outcomeLine } from "../lib/votePlain.js";
import { votePath } from "../lib/votePaths.js";
import { useAmended, changedAfter, concurrenceBill } from "../lib/earlierText.js";
import { voteUrl } from "../lib/voteUrl.js";
import { myRepresentatives } from "../lib/myReps.js";
import { isPassageVote } from "../../lib/weeklyBill.js";
import MyMembersVote from "./MyMembersVote.jsx";
import LookupInline from "./LookupInline.jsx";

// The third question on every bill page (Dec 31, 2026): how did they vote? The latest recorded vote on
// passing it in each chamber, House first, then the reader's own members, or the address box when none
// are remembered. A chamber that passed it without a recorded vote says so: there is no list of names.
const etDay = (ts) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(ts));
const CH = { house: ["House", "Cámara"], senate: ["Senate", "Senado"] };

export default function HowTheyVoted({ bill: b, votes: own, resVotes }) {
  // With the House's votes that agreed to the Senate's text through a resolution (lib/earlierText.js).
  const votes = [...(own ?? []), ...(resVotes ?? []).filter((v) => { const x = concurrenceBill(v); return x && x.bill_type === b.bill_type && x.number === b.number; })];
  const passage = votes.filter(isPassageVote).sort((a, z) => z.voted_at.localeCompare(a.voted_at));
  const amended = useAmended();
  const rows = ["house", "senate"].map((ch) => ({ ch, v: passage.find((x) => x.chamber === ch), passed: b[`passed_${ch}_date`] })).filter((r) => r.v || r.passed);
  const known = myRepresentatives().size > 0, any = rows.some((r) => r.v && !changedAfter(r.v, amended));
  if (!amended) return null;
  return (
    <section className="how-voted" aria-labelledby="how-voted-h">
      <h2 id="how-voted-h">{tr("How they voted", "Cómo votaron")}</h2>
      {rows.length === 0 && <p>{tr("Neither chamber has voted on passing it.", "Ninguna cámara ha votado para aprobarlo.")}</p>}
      {rows.length > 0 && (
        <ul className="hv-list">
          {rows.map(({ ch, v, passed }) => {
            const o = v && outcomeLine(v), later = v && changedAfter(v, amended);
            if (later) return (
              <li key={ch}>
                <strong>{tr(...CH[ch])}</strong>{" "}
                {tr(`passed an earlier text ${v.yea_total}–${v.nay_total} on ${date(etDay(v.voted_at))}`, `aprobó un texto anterior ${v.yea_total}–${v.nay_total} el ${date(etDay(v.voted_at))}`)}{v.description && ch === "house" && <> (<q lang="en">{v.description}</q>)</>}.{" "}
                {later.chamber === "senate" ? tr(`The Senate changed the bill on ${date(later.date)}.`, `El Senado cambió el proyecto el ${date(later.date)}.`) : tr(`The House changed the bill on ${date(later.date)}.`, `La Cámara cambió el proyecto el ${date(later.date)}.`)}{" "}
                <span className="note"><Link to={votePath(v)}>{tr("The earlier vote", "La votación anterior")}</Link></span>
              </li>
            );
            return (
              <li key={ch}>
                <strong>{tr(...CH[ch])}</strong>{" "}
                {v ? <><span className="hv-tally">{o.text}</span>{o.need && ` (${o.need})`}{concurrenceBill(v) && tr(", agreeing to the Senate's changes", ", al aceptar los cambios del Senado")} <span className="note">{date(etDay(v.voted_at))} · <Link to={votePath(v)}>{tr("how every member voted", "cómo votó cada miembro")}</Link> · <a href={voteUrl(v.source_url)}>{tr("official record", "registro oficial")}</a></span></>
                  : <>{tr("Passed without a recorded vote", "Aprobado sin votación registrada")} <span className="note">{date(passed)}</span></>}
              </li>
            );
          })}
        </ul>
      )}
      {rows.length > 0 && !rows.some((r) => r.v) && <p className="note">{tr("It passed by voice vote or because no one objected, so there is no list of names.", "Se aprobó a viva voz o porque nadie se opuso, así que no hay lista de nombres.")}</p>}
      {any && (known ? <MyMembersVote votes={votes} title={tr("Your members", "Sus miembros")} level={3} />
        : <div className="hv-lookup"><LookupInline label={tr("See how your own members voted", "Vea cómo votaron sus propios miembros")} /></div>)}
    </section>
  );
}
