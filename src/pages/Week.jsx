import { floorWeekLive } from "../../lib/floorWeek.js";
import { lawHow, LAW_HOW } from "../../lib/lawHow.js";
import { congressOn } from "../../lib/congress.js";
import LinkedText from "../components/LinkedText.jsx";
import { NotesList, Ref } from "../components/Notes.jsx";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import PresidentDesk from "../components/PresidentDesk.jsx";
import { billLabel, date, dateRange } from "../lib/format.js";
import { isFinal } from "../lib/voteKind.js";
import { KindLabel, Position, VoteMeaning } from "../components/Explain.jsx";
import { myRepresentatives } from "../lib/myReps.js";
import { FloorItems } from "../components/ComingUp.jsx";
import SectionCard, { Stat, Stats, Empty } from "../components/SectionCard.jsx";
import CommitteeCalendar from "../components/CommitteeCalendar.jsx";
import { tr } from "../lib/lang.js";
import { Fold, useFolds } from "../components/Fold.jsx";
import Clamp from "../components/Clamp.jsx";
import VoteResult from "../components/VoteResult.jsx";
import { PlainLead } from "../components/PlainSummary.jsx";
import { usePlainSummaries } from "../lib/plainSummaries.js";
import { voteUrl } from "../lib/voteUrl.js";
import LearnLink from "../components/LearnLink.jsx";
import BillLink from "../components/BillLink.jsx";
import MemberLink from "../components/MemberLink.jsx";
import VoteList from "../components/VoteList.jsx";
import { LINK } from "../lib/linkText.js";
import { loadCurrentPick, storyPath, weekSpan, tierText } from "../lib/weeklyBill.js";
import { billName } from "../../lib/billTitles.js";
import { BillHead, bsClass } from "../components/BillStatusPill.jsx";
import { useBillStatuses, statusKey } from "../lib/useBillStatuses.js";
import LookupInline from "../components/LookupInline.jsx";
import { clockText } from "../lib/etClock.js";

const DAY = 86400000;
const iso = (d) => d.toISOString().slice(0, 10);

// The most recent seven days with roll-call votes: what passed, what became law, and every
// recorded vote, with the visitor's representatives' positions if they looked them up.
export default function Week() {
  const [state, setState] = useState({ status: "loading" });
  const plain = usePlainSummaries([...(state.laws ?? []), ...(state.passed ?? [])]);
  const stats = useBillStatuses([...(state.laws ?? []), ...(state.vetoed ?? [])]);
  const [allVotes, setAllVotes] = useState(false);
  const mine = useMemo(() => myRepresentatives(), []);
  const [upcoming, setUpcoming] = useState(null);
  const { open, toggle, reveal } = useFolds(["floor", "committees", "passed", "votes"], true, "week");
  const [people, setPeople] = useState([]);
  useEffect(() => {
    if (!mine.size) return;
    db.from("member_directory").select("bioguide_id,name,chamber,state,district,party").in("bioguide_id", [...mine])
      .then(({ data }) => setPeople(data ?? []));
  }, [mine]);

  // Counts for the summary: the next House floor week, committee meetings in the next two
  // weeks, and when the Senate next meets (same reads as the home page's tile).
  useEffect(() => {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    const start = new Date(`${today}T12:00:00Z`); start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
    const end = new Date(`${today}T12:00:00Z`); end.setUTCDate(end.getUTCDate() + 14);
    db.from("upcoming_events").select("event_id,kind,event_date,event_time,chamber,committee_id,title,category,bill_refs,source_url")
      .gte("event_date", start.toISOString().slice(0, 10)).lte("event_date", end.toISOString().slice(0, 10)).limit(500)
      .then(({ data, error }) => {
        if (error) { setUpcoming({ ok: false, floorItems: [], meetings: [] }); return; }
        const rows = data ?? [];
        const floorWeek = rows.filter((e) => e.kind === "floor" && floorWeekLive(e.event_date, today)).map((e) => e.event_date).sort()[0];
        const meetings = rows.filter((e) => !["floor", "convene"].includes(e.kind) && e.event_date >= today);
        setUpcoming({ ok: true,
          floorWeek, floorItems: rows.filter((e) => e.kind === "floor" && e.event_date === floorWeek), meetings,
          convene: rows.filter((e) => e.kind === "convene" && e.event_date >= today).sort((a, z) => a.event_date.localeCompare(z.event_date))[0],
        });
      });
  }, []);

  useEffect(() => {
    (async () => {
      const { data: last, error: e1 } = await db.from("votes").select("voted_at").order("voted_at", { ascending: false }).limit(1);
      if (e1) throw e1;
      if (!last.length) { setState({ status: "done", votes: [], myCommittees: new Set() }); return; }
      const end = new Date(last[0].voted_at);
      const start = new Date(end.getTime() - 6 * DAY);
      const from = iso(start), to = iso(end);
      const cols = "congress,bill_type,number,title,short_title,name,sponsor_bioguide_id,passed_house_date,passed_senate_date,became_law_date,law_number,vetoed_date,latest_action_text";
      const [votes, laws, passed, vetoed] = await Promise.all([
        db.from("votes").select("vote_id,chamber,voted_at,question,description,document_name,result,required,amendment_ref,yea_total,nay_total,source_url,bill_congress,bill_type,bill_number")
          .gte("voted_at", `${from}T00:00:00Z`).order("voted_at", { ascending: false }).limit(500),
        db.from("bills").select(cols).gte("became_law_date", from).lte("became_law_date", to),
        db.from("bills").select(cols).or(`and(passed_house_date.gte.${from},passed_house_date.lte.${to}),and(passed_senate_date.gte.${from},passed_senate_date.lte.${to})`).limit(200),
        db.from("bills").select(cols).gte("vetoed_date", from).lte("vetoed_date", to),
      ]);
      for (const r of [votes, laws, passed, vetoed]) if (r.error) throw r.error;
      let positions = [];
      let myCommittees = new Set();
      if (mine.size) {
        const { data: cm } = await db.from("committee_memberships").select("committee_id,congress").in("bioguide_id", [...mine]);
        const latest = Math.max(0, ...(cm ?? []).map((r) => r.congress));
        myCommittees = new Set((cm ?? []).filter((r) => r.congress === latest).map((r) => r.committee_id));
      }
      if (mine.size && votes.data.length) {
        const { data } = await db.from("vote_position_details").select("vote_id,bioguide_id,name,position")
          .in("vote_id", votes.data.map((v) => v.vote_id)).in("bioguide_id", [...mine]);
        positions = data ?? [];
      }
      // Sponsors of the bills listed, named in one read.
      const sponsorIds = [...new Set([...laws.data, ...passed.data].map((b) => b.sponsor_bioguide_id).filter(Boolean))];
      const sp = sponsorIds.length ? (await db.from("member_directory").select("bioguide_id,name,chamber,state,district,party").in("bioguide_id", sponsorIds)).data ?? [] : [];
      setState({ status: "done", from, to, votes: votes.data, laws: laws.data, passed: passed.data, vetoed: vetoed.data, positions, myCommittees, sponsors: new Map(sp.map((x) => [x.bioguide_id, x])) });
    })().catch(() => setState({ status: "error" }));
  }, [mine]);


  if (state.status === "error") return <main className="page"><h1>{tr("This week in Congress", "Esta semana en el Congreso")}</h1><p className="notice">{tr("Couldn't load this right now.", "No se pudo cargar en este momento.")}</p></main>;
  const loading = state.status === "loading";
  const { votes = [], laws = [], passed = [], vetoed = [], positions = [], myCommittees = new Set(), sponsors = new Map() } = state;
  const shown = votes.filter((v) => allVotes || isFinal(v));
  const billLink = (b) => <BillLink b={b} />;
  const sponsorOf = (b) => { const p = sponsors.get(b.sponsor_bioguide_id); return p && <span className="fine item-meta">{tr("Sponsor", "Patrocinador")}: <MemberLink p={p} withTag /></span>; };
  const passedWhere = (b) => [b.passed_house_date >= state.from && b.passed_house_date <= state.to && tr(`House (${date(b.passed_house_date)})`, `Cámara (${date(b.passed_house_date)})`),
    b.passed_senate_date >= state.from && b.passed_senate_date <= state.to && tr(`Senate (${date(b.passed_senate_date)})`, `Senado (${date(b.passed_senate_date)})`)].filter(Boolean).join(tr(" and ", " y "));

  const finals = votes.filter(isFinal).length;
  const up = upcoming;
  const nFloor = up?.floorItems.length ?? 0;
  // "Nov 14–20" (or "Nov 28 – Dec 4") instead of two full dates.
  const span = (a, z) => dateRange(a, z, { year: false });

  const happened = !loading && votes.length > 0 && state.from;
  const wait = tr("Loading…", "Cargando…");
  const myMeetings = up ? up.meetings.filter((e) => myCommittees.has(e.committee_id) || myCommittees.has(e.committee_id?.slice(0, 4))).length : 0;
  const s = (n, one, many) => (n === 1 ? one : many);

  // Your members: how many of their chamber's roll calls each one has a recorded position on.
  const chamberVotes = (ch) => votes.filter((v) => v.chamber === ch).length;
  const memberLine = (m) => {
    const own = positions.filter((p) => p.bioguide_id === m.bioguide_id);
    const nv = own.filter((p) => p.position === "Not Voting").length;
    const total = chamberVotes(m.chamber);
    const where = m.chamber === "senate" ? tr("Senate", "del Senado") : tr("House", "de la Cámara");
    if (!total) return tr(`No ${where} roll calls that week.`, `No hubo votaciones nominales ${where} esa semana.`);
    return tr(`Recorded as voting on ${own.length - nv} of ${total} ${where} roll calls${nv ? `; Not Voting on ${nv}` : ""}.`,
      `Registrado como votante en ${own.length - nv} de ${total} votaciones nominales ${where}${nv ? `; Not Voting en ${nv}` : ""}.`);
  };

  return (
    <main className="page week-page">
      <h1>{tr("This week in Congress", "Esta semana en el Congreso")}</h1>
      <p className="lede">{tr("What Congress has scheduled next, and what it did in the last week with recorded votes.", "Lo que el Congreso tiene programado y lo que hizo en la última semana con votaciones registradas.")}</p>
      <LearnLink topic="congress-day-to-day" />
      <PresidentDesk />

      <SectionCard id="coming-up" title={tr("Coming up", "Próximamente")}
        sub={tr("As published by the House and Senate; schedules can change.", "Según lo publican la Cámara y el Senado; las agendas pueden cambiar.")}>
        {!up ? <p className="fine">{wait}</p> : !up.ok ? <p className="notice">{tr("Couldn't load the schedule right now.", "No se pudo cargar la agenda en este momento.")}</p> : <>
          <Stats>
            {up.floorWeek
              ? <Stat n={nFloor} href="#floor" onOpen={() => reveal("floor")} label={tr(`House floor ${s(nFloor, "item", "items")}`, `${s(nFloor, "asunto", "asuntos")} en el pleno`)} />
              : null}
            <Stat n={up.meetings.length} href="#committees" onOpen={() => reveal("committees")} label={tr(`committee ${s(up.meetings.length, "meeting", "meetings")}, next 2 weeks`, `${s(up.meetings.length, "reunión", "reuniones")} de comités, 2 semanas`)} />
          </Stats>
          <ul className="next-sessions">
            <li><strong>{tr("House", "Cámara")}:</strong> {up.floorWeek ? tr(`floor schedule posted for the week of ${date(up.floorWeek)}.`, `agenda del pleno publicada para la semana del ${date(up.floorWeek)}.`) : tr("hasn't posted its next floor schedule yet. It usually comes out the Friday before.", "aún no ha publicado su próxima agenda del pleno. Suele publicarse el viernes anterior.")}</li>
            <li><strong>{tr("Senate", "Senado")}:</strong> {up.convene ? tr(`next meets ${date(up.convene.event_date)}${up.convene.event_time ? ` at ${clockText(up.convene.event_time)}` : ""}.`, `se reúne el ${date(up.convene.event_date)}${up.convene.event_time ? ` a las ${clockText(up.convene.event_time)}` : ""}.`) : tr("hasn't announced when it next meets.", "no ha anunciado cuándo se reúne de nuevo.")}</li>
          </ul>
          <div className="folds">
            {up.floorWeek && (
              <Fold id="floor" level={3} title={tr("House floor schedule", "Agenda del pleno de la Cámara")} count={nFloor} open={open.has("floor")} onToggle={toggle}
                summary={tr(`Week of ${date(up.floorWeek)}; may be considered`, `Semana del ${date(up.floorWeek)}; podría considerarse`)}>
                <p className="fine">{tr("The House lists the week's items by how they'll be considered, not by day.", "La Cámara publica los asuntos de la semana según cómo se considerarán, no por día.")}<Ref id="src-house-floor" text={<>{tr("Source", "Fuente")}: <a href="https://docs.house.gov/floor/">{tr("House Majority Leader's floor schedule", "agenda del pleno del Líder de la Mayoría de la Cámara")}</a> (docs.house.gov).</>} /></p>
                <FloorItems items={up.floorItems} />
              </Fold>
            )}
            <Fold id="committees" level={3} title={tr("Committee calendar", "Calendario de comités")} count={up.meetings.length} open={open.has("committees")} onToggle={toggle}
              summary={tr(`Hearings and meetings in the next two weeks${myMeetings ? `; ${myMeetings} on your representatives' committees` : ""}`, `Audiencias y reuniones en las próximas dos semanas${myMeetings ? `; ${myMeetings} en comités de sus representantes` : ""}`)}>
              <CommitteeCalendar mine={myCommittees} />
            </Fold>
          </div>
        </>}
      </SectionCard>

      <SectionCard id="last-week" title={happened ? tr(`Last week with votes: ${span(state.from, state.to)}`, `Última semana con votaciones: ${span(state.from, state.to)}`) : tr("Last week with votes", "Última semana con votaciones")}
        sub={tr("The most recent seven days with a roll-call vote in either chamber.", "Los siete días más recientes con una votación nominal en cualquiera de las cámaras.")}>
        {loading ? <p className="fine">{wait}</p> : !happened ? <Empty>{tr("No votes on record yet.", "No hay votos registrados todavía.")}</Empty> : <>
          <Stats>
            <Stat n={laws.length} href="#laws" label={tr(s(laws.length, "became law", "became law"), s(laws.length, "se convirtió en ley", "se convirtieron en ley"))} />
            <Stat n={passed.length} href="#passed" onOpen={() => reveal("passed")} label={tr("passed a chamber", "aprobados por una cámara")} />
            <Stat n={votes.length} href="#votes" onOpen={() => reveal("votes")} label={tr(`roll-call ${s(votes.length, "vote", "votes")}`, s(votes.length, "votación nominal", "votaciones nominales"))} />
          </Stats>

          <div id="laws" className="list-group">
            <h3 className="list-group-head">{tr("Became law", "Se convirtieron en ley")} <span className="fold-count">{laws.length}</span></h3>
            {laws.length === 0 ? <Empty>{tr("No bills became law that week.", "No hay proyectos que se convirtieran en ley esa semana.")}</Empty> : (
              <ul className="dots">{laws.map((b) => (
                <li key={`${b.bill_type}${b.number}`} className={bsClass(stats.get(statusKey(b))).trim() || undefined}>
                  <BillHead status={stats.get(statusKey(b))}>{billLink(b)} <Clamp lines={2}>{billName(b)}</Clamp></BillHead>
                  <span className="fine item-meta">{b.law_number ?? tr("Law number not yet assigned", "Número de ley aún no asignado")} · {tr(LAW_HOW[lawHow(b)].en, LAW_HOW[lawHow(b)].es)} {date(b.became_law_date)}</span>
                  {sponsorOf(b)}
                  <PlainLead map={plain} bill={b} />
                </li>
              ))}</ul>
            )}
            {vetoed.length > 0 && <p className="fine">{tr("Vetoed", "Vetados")}: {vetoed.map((b, i) => <span key={b.number}>{i ? "; " : ""}{billLink(b)} <span lang="en">{billName(b)}</span> ({date(b.vetoed_date)})</span>)}</p>}
          </div>

          <div className="folds">
            <Fold id="passed" level={3} title={tr("Passed a chamber", "Aprobados por una cámara")} count={passed.length} open={open.has("passed")} onToggle={toggle}
              summary={tr("Bills and resolutions passed by the House or Senate", "Proyectos y resoluciones aprobados por la Cámara o el Senado")}>
              {passed.length === 0 ? <Empty>{tr("No bills passed a chamber that week.", "No hay proyectos aprobados por una cámara esa semana.")}</Empty> : (
                <ul className="dots">{passed.map((b) => (
                  <li key={`${b.bill_type}${b.number}`}>
                    {billLink(b)} <Clamp lines={2}>{billName(b)}</Clamp>
                    <span className="fine item-meta">{tr("passed the", "aprobado por:")} {passedWhere(b)}</span>
                    {sponsorOf(b)}
                    <PlainLead map={plain} bill={b} />
                  </li>
                ))}</ul>
              )}
              <p className="fine">{tr("Includes bills and resolutions passed by voice vote, which have no roll call.", "Incluye proyectos y resoluciones aprobados a viva voz, que no tienen votación nominal.")}</p>
            </Fold>
            <Fold id="votes" level={3} title={tr("Roll-call votes", "Votaciones nominales")} count={votes.length} open={open.has("votes")} onToggle={toggle}
              summary={tr(`${finals} final, ${date(state.from)} to ${date(state.to)}`, `${finals} ${s(finals, "final", "finales")}, ${date(state.from)} al ${date(state.to)}`)}>
              <p className="fine">{tr("Roll calls from the last week with votes.", "Votaciones de la última semana con votaciones.")}<Ref id="src" text={<>{tr("Sources: House Clerk and Senate.gov roll-call records; GovInfo Bill Status (Library of Congress).", "Fuentes: registros de votaciones del Secretario de la Cámara y de Senate.gov; GovInfo Bill Status (Biblioteca del Congreso).")}</>} /></p>
              <div className="toggle" role="group" aria-label={tr("Which votes to show", "Qué votos mostrar")}>
                <button type="button" aria-pressed={!allVotes} className={allVotes ? "" : "on"} onClick={() => setAllVotes(false)}>{tr(`Final votes (${finals})`, `Votos finales (${finals})`)}</button>
                <button type="button" aria-pressed={allVotes} className={allVotes ? "on" : ""} onClick={() => setAllVotes(true)}>{tr(`All ${votes.length} votes`, `Los ${votes.length} votos`)}</button>
              </div>
              {mine.size === 0 && <div className="fine"><LookupInline /> {tr("to see how your representatives voted.", "para ver cómo votaron sus representantes.")}</div>}
              {shown.length === 0 ? <Empty>{tr("No final votes that week.", "No hay votos finales esa semana.")}</Empty> : (
                <VoteList votes={shown} showMine={false} extra={(v) => (v.bill_type && !(mine.size > 0 && positions.some((p) => p.vote_id === v.vote_id)) ? null : (
                  <>
                    {!v.bill_type && <LinkedText text={v.description} congress={congressOn(new Date(v.voted_at))} />}
                    {mine.size > 0 && positions.some((p) => p.vote_id === v.vote_id) && <>{!v.bill_type ? " · " : ""}{tr("Your representatives", "Sus representantes")}: {positions.filter((p) => p.vote_id === v.vote_id).map((p, i) => <span key={p.bioguide_id}>{i ? "; " : ""}<MemberLink p={p} />: <Position v={v} position={p.position} /></span>)}</>}
                  </>
                ))} />
              )}
            </Fold>
          </div>
        </>}
        <LearnLink topic="how-to-read-a-vote" />
      </SectionCard>

      {mine.size > 0 && (
        <SectionCard id="your-members" title={tr("Your members this week", "Sus miembros esta semana")}
          sub={tr("From the address you looked up on this device.", "Según la dirección que buscó en este dispositivo.")}>
          {loading || !people.length ? <p className="fine">{wait}</p> : (
            <ul className="dots">
              {people.map((m) => (
                <li key={m.bioguide_id}>
                  <MemberLink p={m} withTag />
                  <span className="item-meta">{memberLine(m)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="fine">
            {myMeetings > 0 && <>{tr(`${myMeetings} upcoming committee ${s(myMeetings, "meeting is", "meetings are")} on their committees. `, `${myMeetings} ${s(myMeetings, "reunión próxima es", "reuniones próximas son")} de sus comités. `)}</>}
            {votes.length > 0 && <><a href="#votes" onClick={(e) => { e.preventDefault(); reveal("votes"); }}>{tr("How they voted", "Cómo votaron")}</a> · </>}
            <Link to="/your-week">{tr("Your week, every level", "Su semana, todos los niveles")}</Link>
          </p>
        </SectionCard>
      )}
      <WeekRelated />
      <NotesList />
    </main>
  );
}

// Where to go next: this week's bill, which has its own story page.
function WeekRelated() {
  const [pick, setPick] = useState(null);
  useEffect(() => { loadCurrentPick().then((r) => setPick(r.current), () => {}); }, []);
  if (!pick?.pick) return null;
  const b = pick.pick.bill;
  return (
    <SectionCard title={tr("Related", "Relacionado")}>
      <p>
        <Link to="/bill-of-the-week">{tr(...LINK.billOfWeek)}</Link>: <Link to={storyPath(b)}><span lang="en">{billName(b)}</span></Link>{" "}
        <span className="fine">{billLabel(b)} · {tr(`from the week of ${weekSpan(pick.week)}: it ${tierText(pick.pick)}`, `de la semana del ${weekSpan(pick.week)}: ${tierText(pick.pick)}`)}</span>
      </p>
    </SectionCard>
  );
}
