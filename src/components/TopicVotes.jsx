import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { tr } from "../lib/lang.js";
import { topicInSentence } from "../lib/topicNames.js";
import { finalQuestionFilter, isFinalPassage } from "../lib/finalVotes.js";
import { loadAmended, loadConcurrence, changedAfter, concurrenceBill } from "../lib/earlierText.js";
import { overtaken } from "../lib/topicBills.js";
import { plainFilter, plainKey } from "../lib/plainSummaries.js";
import { myRepresentatives } from "../lib/myReps.js";
import { billName } from "../../lib/billTitles.js";
import SectionCard, { Empty } from "./SectionCard.jsx";
import BillLink from "./BillLink.jsx";
import LookupInline from "./LookupInline.jsx";
import MemberLink from "./MemberLink.jsx";
import VoteList from "./VoteList.jsx";
import { PositionChip } from "./VoteLine.jsx";

const SHOW = 5;
const key = (b) => plainKey(b.congress, b.bill_type, b.number);

// Every recorded final-passage vote on a topic's bills in one Congress, newest first. Votes on a text the
// other chamber later changed are left out and counted in a note (lib/earlierText.js); a House vote that
// agreed to the Senate's text through a resolution goes under its bill's topic, not the resolution's.
async function finalVotesOn(area, congress) {
  const [amended, concurring, { data, error }] = await Promise.all([
    loadAmended(), loadConcurrence(),
    db.from("vote_list").select("*").eq("congress", congress).eq("policy_area", area).or(finalQuestionFilter()).order("voted_at", { ascending: false }).limit(1000),
  ]);
  if (error) throw error;
  // The Senate may have changed the bill again after such a House vote, so the check is on the bill it was about.
  const viaResolution = concurring.filter((v) => Number(v.bill_congress) === congress && isFinalPassage(v));
  const later = (v) => { const c = concurrenceBill(v); return changedAfter({ ...v, bill_congress: c.congress, bill_type: c.bill_type, bill_number: c.number }, amended); };
  const groups = plainFilter(viaResolution.map(concurrenceBill));
  const found = groups.length ? await db.from("bills").select("congress,bill_type,number,title,short_title,name").eq("policy_area", area).or(groups.join(",")) : { data: [] };
  if (found.error) throw found.error;
  const here = new Map((found.data ?? []).map((b) => [key(b), b]));
  const own = (data ?? []).filter((v) => isFinalPassage(v) && !concurrenceBill(v));
  const agreed = viaResolution.filter((v) => here.has(key(concurrenceBill(v))));
  const past = overtaken([...own, ...agreed], (v) => key(concurrenceBill(v) ?? { congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number }));
  const votes = [
    ...own.filter((v) => !changedAfter(v, amended) && !past.has(v.vote_id)),
    ...agreed.filter((v) => !later(v) && !past.has(v.vote_id)).map((v) => { const about = here.get(key(concurrenceBill(v))); return { ...v, bill_title: billName(about), about }; }),
  ].sort((a, z) => z.voted_at.localeCompare(a.voted_at));
  // The outcome line says what a vote needed, which the list view doesn't carry.
  const need = votes.length ? (await db.from("votes").select("vote_id,required").in("vote_id", votes.map((v) => v.vote_id))).data ?? [] : [];
  const required = new Map(need.map((r) => [r.vote_id, r.required]));
  return { votes: votes.map((v) => ({ ...v, required: required.get(v.vote_id) })), earlier: own.length + agreed.length - votes.length };
}

export default function TopicVotes({ area, congress }) {
  const [mine] = useState(() => myRepresentatives());
  const [state, setState] = useState({ status: "loading" });
  const [who, setWho] = useState(null);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let live = true;
    setState({ status: "loading" }); setWho(null); setAll(false);
    finalVotesOn(area, congress).then(async (r) => {
      if (!live) return;
      setState({ status: "done", ...r });
      if (!mine.size || !r.votes.length) return;
      const [people, positions] = await Promise.all([
        db.from("member_directory").select("bioguide_id,name,chamber,state,district,party").in("bioguide_id", [...mine]),
        db.from("vote_position_details").select("vote_id,bioguide_id,position").in("vote_id", r.votes.map((v) => v.vote_id)).in("bioguide_id", [...mine]).limit(1000),
      ]);
      if (live) setWho(people.error || positions.error ? false : { people: [...people.data].sort((a, z) => a.name.localeCompare(z.name)), positions: positions.data });
    }).catch(() => live && setState({ status: "error" }));
    return () => { live = false; };
  }, [area, congress, mine]);

  const votes = state.votes ?? [], n = votes.length, topic = topicInSentence(area);
  // Each saved member with a recorded position on this vote, alphabetical; the same line for every member.
  const below = who && ((v) => {
    const rows = who.people.map((p) => ({ p, at: who.positions.find((x) => x.vote_id === v.vote_id && x.bioguide_id === p.bioguide_id) })).filter((x) => x.at);
    if (!rows.length) return <p className="tp-mine none">{tr("None of your members are on this roll call.", "Ninguno de sus miembros figura en esta votación.")}</p>;
    return <ul className="tp-mine" aria-label={tr("How your members voted", "Cómo votaron sus miembros")}>{rows.map(({ p, at }) => <li key={p.bioguide_id}><MemberLink p={p} withTag /> <PositionChip position={at.position} /></li>)}</ul>;
  });
  return (
    <SectionCard id="votes" title={mine.size && n ? tr("How your members voted", "Cómo votaron sus miembros") : tr("How Congress voted", "Cómo votó el Congreso")}
      sub={state.status === "done" && n > 0 && tr(`${n} recorded ${n === 1 ? "vote" : "votes"} on final passage about ${topic}, newest first.`, `${n} ${n === 1 ? "votación registrada" : "votaciones registradas"} de aprobación final sobre ${topic}, de la más reciente a la más antigua.`)}>
      {state.status === "loading" && <p className="fine">{tr("Loading…", "Cargando…")}</p>}
      {state.status === "error" && <p className="notice">{tr("Couldn't load these votes right now.", "No se pudieron cargar estas votaciones en este momento.")}</p>}
      {state.status === "done" && n === 0 && <Empty>{tr("No recorded votes on passing a bill on this topic.", "No hay votaciones registradas para aprobar un proyecto sobre este tema.")}</Empty>}
      {n > 0 && mine.size === 0 && (
        <div className="notice tp-lookup"><p><strong>{tr("How did your own members vote?", "¿Cómo votaron sus propios miembros?")}</strong> {tr("Your address isn't saved, only who represents you, on this device.", "No se guarda su dirección, solo quién le representa, en este dispositivo.")}</p>
          <LookupInline label={tr("Look up your address", "Busque su dirección")} /></div>
      )}
      {who === false && <p className="fine">{tr("Your members' votes couldn't be loaded right now.", "No se pudieron cargar ahora los votos de sus miembros.")}</p>}
      {n > 0 && <VoteList votes={all ? votes : votes.slice(0, SHOW)} below={below || undefined}
        extra={(v) => v.about && <><span lang="en">{v.description}</span> · <BillLink b={v.about} /></>} />}
      {n > SHOW && !all && <button type="button" className="button-secondary" onClick={() => setAll(true)}>{tr(`Show all ${n} votes`, `Mostrar las ${n} votaciones`)}</button>}
      {state.earlier > 0 && <p className="fine">{tr(`${state.earlier} more ${state.earlier === 1 ? "vote is" : "votes are"} left out: the other chamber changed the text afterward.`,
        `Se ${state.earlier === 1 ? "omite 1 votación" : `omiten ${state.earlier} votaciones`} más: la otra cámara cambió el texto después.`)} <Link to="/methods#earlier-text">{tr("Why", "Por qué")}</Link></p>}
    </SectionCard>
  );
}
