import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../../lib/db.js";
import { date, weekdayDate } from "../../lib/format.js";
import { tr } from "../../lib/lang.js";
import { isFinal } from "../../lib/voteKind.js";
import { votePath } from "../../lib/votePaths.js";
import { Topic, Outcome } from "../VoteLine.jsx";
import { usePlainSummaries } from "../../lib/plainSummaries.js";
import { billLabel } from "../../lib/format.js";
import { billName } from "../../../lib/billTitles.js";
import { casePath, uniqueDecisions } from "../../lib/court.js";
import { congressEnds } from "../../../lib/whatNext.js";
import { congressOn } from "../../../lib/congress.js";
import BranchTag from "../BranchTag.jsx";

// The home page's current-events cards: recent final votes, what's scheduled, the latest Supreme Court
// decisions and key dates. Each opens the records behind it; newest first; same treatment for every party.
const DAY = 86_400_000;
const etToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());

function Card({ id, title, to, more, children }) {
  return (
    <section className="today-card" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>{to ? <Link to={to}>{title}</Link> : title}</h2>
      {children}
      {to && more && <p className="today-more"><Link to={to}>{more} ›</Link></p>}
    </section>
  );
}

// Final votes (passage, overrides, nominations) in the last seven days with votes.
export function RecentVotes() {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    (async () => {
      const { data } = await db.from("votes").select("vote_id,chamber,voted_at,question,description,document_name,result,required,yea_total,nay_total,source_url,bill_congress,bill_type,bill_number,amendment_ref")
        .gte("voted_at", new Date(Date.now() - 10 * DAY).toISOString()).order("voted_at", { ascending: false }).limit(200);
      const finals = (data ?? []).filter(isFinal).slice(0, 5);
      const keys = finals.filter((v) => v.bill_number);
      const { data: bills } = keys.length ? await db.from("bills").select("congress,bill_type,number,title,short_title,name")
        .in("number", keys.map((v) => v.bill_number)) : { data: [] };
      for (const v of finals) {
        const b = (bills ?? []).find((x) => x.congress === v.bill_congress && x.bill_type === v.bill_type && x.number === v.bill_number);
        if (b) v.bill_title = billName(b);
      }
      setRows(finals);
    })().catch(() => setRows([]));
  }, []);
  const plain = usePlainSummaries((rows ?? []).filter((v) => v.bill_number).map((v) => ({ congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number })));
  return (
    <Card id="today-votes" title={tr("Latest votes", "Últimas votaciones")} to="/votes" more={tr("All votes", "Todas las votaciones")}>
      {!rows ? <p className="fine">{tr("Loading…", "Cargando…")}</p> : !rows.length ? <p className="fine">{tr("No final votes in the last ten days.", "No hubo votaciones finales en los últimos diez días.")}</p> : (
        <ul className="today-list">
          {rows.map((v) => (
            <li key={v.vote_id}>
              <Link to={votePath(v)} className="today-row">
                <BranchTag body={v.chamber} compact />
                <span className="today-meta">{weekdayDate(new Date(v.voted_at).toLocaleDateString("en-CA", { timeZone: "America/New_York" }), "short")}{v.bill_number ? ` · ${billLabel({ bill_type: v.bill_type, number: v.bill_number })}` : ""}{/objections of the president|overriding the veto/i.test(v.question ?? "") ? ` · ${tr("Vote to override a veto", "Votación para anular un veto")}` : ""}</span>
                <span className="today-topic"><Topic v={v} plain={plain} /></span>
                <Outcome v={v} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// What's scheduled: when each chamber next meets on the floor, the House's posted items, and hearings.
export function ComingUpCard() {
  const [s, setS] = useState(null);
  useEffect(() => {
    const today = etToday();
    const start = new Date(`${today}T12:00:00Z`); start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
    const end = new Date(`${today}T12:00:00Z`); end.setUTCDate(end.getUTCDate() + 14);
    db.from("upcoming_events").select("event_id,kind,event_date,event_time,chamber,title,category,bill_refs")
      .gte("event_date", start.toISOString().slice(0, 10)).lte("event_date", end.toISOString().slice(0, 10)).limit(500)
      .then(({ data }) => {
        const rows = data ?? [];
        const floorWeek = rows.filter((e) => e.kind === "floor").map((e) => e.event_date).sort().reverse().find((d) => d <= today) ?? rows.filter((e) => e.kind === "floor").map((e) => e.event_date).sort()[0];
        setS({
          floor: rows.filter((e) => e.kind === "floor" && e.event_date === floorWeek), floorWeek,
          convene: rows.filter((e) => e.kind === "convene" && e.event_date >= today).sort((a, z) => a.event_date.localeCompare(z.event_date))[0],
          hearings: rows.filter((e) => !["floor", "convene"].includes(e.kind) && e.event_date >= today),
        });
      });
  }, []);
  const billTo = (ref) => { const [c, t, n] = ref.split("-"); return `/bill/${c}/${t}/${n}`; };
  return (
    <Card id="today-next" title={tr("Coming up", "Próximamente")} to="/week" more={tr("The full week", "La semana completa")}>
      {!s ? <p className="fine">{tr("Loading…", "Cargando…")}</p> : (
        <ul className="today-list">
          {s.convene && <li><Link to="/week#coming-up" className="today-row"><BranchTag body="senate" compact /><span className="today-meta">{tr("Senate floor", "Pleno del Senado")}</span><span className="today-topic">{tr(`Next meets ${weekdayDate(s.convene.event_date, "short")}${s.convene.event_time ? `, ${s.convene.event_time.replace(/\s*ET$/, "")} ET` : ""}`, `Próxima sesión: ${weekdayDate(s.convene.event_date, "short")}${s.convene.event_time ? `, ${s.convene.event_time.replace(/\s*ET$/, "")} ET` : ""}`)}</span></Link></li>}
          {s.floor.length > 0 && <li><Link to="/week#coming-up" className="today-row"><BranchTag body="house" compact /><span className="today-meta">{tr("House floor", "Pleno de la Cámara")}</span><span className="today-topic">{tr(`${s.floor.length} bills on the floor schedule for the week of ${date(s.floorWeek)}`, `${s.floor.length} proyectos en la agenda del pleno de la semana del ${date(s.floorWeek)}`)}</span></Link></li>}
          {s.floor.filter((e) => e.bill_refs?.[0]).slice(0, 2).map((e) => (
            <li key={e.event_id}><Link to={billTo(e.bill_refs[0])} className="today-row sub"><span className="today-topic" lang="en">{e.title}</span></Link></li>
          ))}
          <li><Link to="/hearings" className="today-row"><BranchTag body="congress" compact /><span className="today-meta">{tr("Committees", "Comités")}</span><span className="today-topic">{tr(`${s.hearings.length} hearings and meetings in the next two weeks`, `${s.hearings.length} audiencias y reuniones en las próximas dos semanas`)}</span></Link></li>
        </ul>
      )}
    </Card>
  );
}

// The latest Supreme Court decisions, with the vote as the Court printed it.
export function CourtCard() {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    db.from("court_cases").select("term,docket,case_name,decided,vote_majority,vote_dissent,per_curiam")
      .order("decided", { ascending: false }).limit(12)
      .then(({ data }) => setRows(uniqueDecisions(data ?? []).slice(0, 3)), () => setRows([]));
  }, []);
  return (
    <Card id="today-court" title={tr("Supreme Court", "Corte Suprema")} to="/court" more={tr("All decisions", "Todas las decisiones")}>
      {!rows ? <p className="fine">{tr("Loading…", "Cargando…")}</p> : (
        <ul className="today-list">
          {rows.map((c) => (
            <li key={`${c.term}-${c.docket}`}>
              <Link to={casePath(c)} className="today-row">
                <BranchTag body="court" compact />
                <span className="today-meta">{tr("Decided", "Decidido")} {date(c.decided)}</span>
                <span className="today-topic" lang="en">{String(c.case_name).replace(/\s*Revisions?\s*:.*$/i, "")}</span>
                {c.vote_majority != null && <span className="vr-result"><strong>{c.vote_majority}–{c.vote_dissent ?? 0}</strong></span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// Dates that decide what can still happen: the end of this Congress (unfinished bills die) and the next one.
export function KeyDates() {
  const today = etToday();
  const c = congressOn(today), ends = congressEnds(c);
  const days = Math.round((new Date(`${ends}T12:00:00Z`) - new Date(`${today}T12:00:00Z`)) / DAY);
  return (
    <Card id="today-dates" title={tr("Key dates", "Fechas clave")} to="/learn/congress-day-to-day" more={tr("How a Congress works", "Cómo funciona un Congreso")}>
      <ul className="today-list">
        <li className="today-row static">
          <BranchTag body="congress" compact />
          <span className="today-meta">{date(ends)} · {tr(`in ${days} days`, `en ${days} días`)}</span>
          <span className="today-topic">{tr(`The ${c}th Congress ends. Bills not yet law by then die and would have to be introduced again.`, `Termina el ${c}.º Congreso. Los proyectos que para entonces no sean ley mueren y tendrían que presentarse de nuevo.`)}</span>
        </li>
        <li className="today-row static">
          <BranchTag body="congress" compact />
          <span className="today-meta">{date(ends)}</span>
          <span className="today-topic">{tr(`The ${c + 1}th Congress begins: members elected in November take office.`, `Comienza el ${c + 1}.º Congreso: asumen los miembros elegidos en noviembre.`)}</span>
        </li>
      </ul>
    </Card>
  );
}

// The House floor as the Clerk records it (every 15 minutes): whether the House is meeting, and the
// latest actions on bills, words as printed. scripts/ingest/house-floor.mjs.
export function HouseFloorCard() {
  const [s, setS] = useState(null);
  useEffect(() => {
    (async () => {
      const { data: days } = await db.from("house_floor_days").select("legislative_day,finished,next_convenes").order("legislative_day", { ascending: false }).limit(1);
      const day = days?.[0];
      if (!day) return setS({ none: true });
      const { data: acts } = await db.from("house_floor_actions").select("unique_id,action_at,item,bill_congress,bill_type,bill_number,description,vote_roll")
        .eq("legislative_day", day.legislative_day).not("item", "is", null).order("action_at", { ascending: false }).limit(40);
      // Routine procedure that says nothing about the bill's fate is left out here (it stays in the record).
      const routine = /^(Motion to reconsider laid on the table|The Chair directed the Clerk to notify|Considered as unfinished business|Pursuant to clause|The previous question was ordered|DEBATE - |POSTPONED PROCEEDINGS)/i;
      setS({ day, acts: (acts ?? []).filter((a) => !routine.test(a.description)).slice(0, 4) });
    })().catch(() => setS({ none: true }));
  }, []);
  const time = (ts) => new Date(ts).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
  const clerk = `https://clerk.house.gov/FloorSummary`;
  return (
    <Card id="today-floor" title={tr("On the House floor", "En el pleno de la Cámara")} to="/week#coming-up" more={tr("This week in Congress", "Esta semana en el Congreso")}>
      {!s ? <p className="fine">{tr("Loading…", "Cargando…")}</p> : s.none ? <p className="fine">{tr("No floor record loaded yet.", "Aún no se ha cargado el registro del pleno.")}</p> : (
        <>
          <p className="today-status">
            {!s.day.finished
              ? tr(`In session today (legislative day of ${date(s.day.legislative_day)}).`, `En sesión hoy (día legislativo del ${date(s.day.legislative_day)}).`)
              : s.day.next_convenes
                ? tr(`Adjourned. Next meets ${weekdayDate(new Date(s.day.next_convenes).toLocaleDateString("en-CA", { timeZone: "America/New_York" }), "short")}, ${time(s.day.next_convenes)} ET.`,
                  `Se levantó la sesión. Próxima: ${weekdayDate(new Date(s.day.next_convenes).toLocaleDateString("en-CA", { timeZone: "America/New_York" }), "short")}, ${time(s.day.next_convenes)} ET.`)
                : tr("Adjourned.", "Se levantó la sesión.")}
          </p>
          <ul className="today-list">
            {s.acts.map((a) => (
              <li key={a.unique_id}>
                <Link to={a.bill_type ? `/bill/${a.bill_congress}/${a.bill_type}/${a.bill_number}` : "/week"} className="today-row">
                  <BranchTag body="house" compact />
                  <span className="today-meta">{time(a.action_at)} ET · {a.item}</span>
                  <span className="today-topic floor-text" lang="en">{a.description}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="fine">{tr("As recorded by the ", "Según el registro de la ")}<a href={clerk}>{tr("Clerk of the House", "Secretaría de la Cámara")}</a>{tr(", every 15 minutes.", ", cada 15 minutos.")}</p>
        </>
      )}
    </Card>
  );
}
