import { NotesList, Ref } from "../components/Notes.jsx";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { ordinal, date } from "../lib/format.js";
import { areaFromSlug, areaName } from "../lib/policyAreas.js";
import { congressOn, congressYears } from "../../lib/congress.js";
import { KindLabel, VoteMeaning } from "../components/Explain.jsx";
import { tr } from "../lib/lang.js";
import Clamp from "../components/Clamp.jsx";
import { PlainLead } from "../components/PlainSummary.jsx";
import { usePlainSummaries } from "../lib/plainSummaries.js";
import { voteUrl } from "../lib/voteUrl.js";
import SectionCard, { Empty } from "../components/SectionCard.jsx";
import BillLink from "../components/BillLink.jsx";
import MemberLink from "../components/MemberLink.jsx";
import { VoteBreakdownToggle } from "../components/VoteBreakdown.jsx";
import { billsPath, parentCommitteePath } from "../lib/paths.js";

const CURRENT = congressOn();
const BILL = "congress,bill_type,number,title,short_title,latest_action_date,latest_action_text,became_law_date,law_number,passed_house_date,passed_senate_date";

// One subject across a Congress: what became law, what passed a chamber, the bills most
// organizations lobbied on, and recent roll-call votes. Lists only; no ranking of members.
export default function Topic() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const congress = Number(params.get("congress")) || CURRENT;
  const area = areaFromSlug(slug);
  const [state, setState] = useState({ status: "loading" });
  const plain = usePlainSummaries([...(state.laws ?? []), ...(state.passed ?? []), ...(state.lobbied ?? [])]);

  useEffect(() => {
    if (!area) { setState({ status: "missing" }); return; }
    setState({ status: "loading" });
    const base = () => db.from("bills").select(BILL).eq("congress", congress).eq("policy_area", area);
    Promise.all([
      db.from("topic_stats").select("*").eq("congress", congress).eq("policy_area", area).maybeSingle(),
      base().not("became_law_date", "is", null).order("became_law_date", { ascending: false }).limit(100),
      base().is("became_law_date", null).or("passed_house_date.not.is.null,passed_senate_date.not.is.null")
        .order("latest_action_date", { ascending: false }).limit(50),
      db.from("bill_list_lobbied").select("congress,bill_type,number,title,short_title,lobbying_clients")
        .eq("congress", congress).eq("policy_area", area).order("lobbying_clients", { ascending: false }).limit(10),
      db.from("vote_list").select("*").eq("congress", congress).eq("policy_area", area).order("voted_at", { ascending: false }).limit(25),
    ]).then(([stats, laws, passed, lobbied, votes]) => {
      const err = [stats, laws, passed, lobbied, votes].find((r) => r.error);
      setState(err ? { status: "error" } : { status: "done", stats: stats.data, laws: laws.data, passed: passed.data, lobbied: lobbied.data, votes: votes.data });
    });
  }, [area, congress]);

  if (state.status === "missing") return <main className="page"><h1>{tr("Topic not found", "Tema no encontrado")}</h1><p><Link to="/topics">{tr("All topics", "Todos los temas")}</Link></p></main>;
  if (state.status === "error") return <main className="page"><p className="notice">{tr("Couldn't load this topic right now.", "No se pudo cargar este tema en este momento.")}</p></main>;
  const link = (b) => <BillLink b={b} />;
  const s = state.stats;

  return (
    <main className="page wide">
      <p className="fine"><Link to="/topics">{tr("Topics", "Temas")}</Link></p>
      <h1>{areaName(area)}<Ref id="src" text={<>{tr("Sources: GovInfo Bill Status (Library of Congress); House Clerk and Senate.gov roll calls; LDA.gov.", "Fuentes: GovInfo Bill Status (Biblioteca del Congreso); votaciones del Secretario de la Cámara y de Senate.gov; LDA.gov.")}</>} /></h1>
      <div className="filters">
        <label>{tr("Congress", "Congreso")}{" "}
          <select value={congress} onChange={(e) => setParams({ congress: e.target.value })}>
            {Array.from({ length: CURRENT - 117 }, (_, i) => CURRENT - i).map((c) => <option key={c} value={c}>{ordinal(c)} ({congressYears(c)})</option>)}
          </select>
        </label>
      </div>
      {state.status === "loading" ? <p>{tr("Loading…", "Cargando…")}</p> : (
        <>
          <p className="lede">
            {s ? tr(`In the ${ordinal(congress)} Congress, ${s.bills.toLocaleString()} bills and resolutions on this topic were introduced; ${s.passed_any.toLocaleString()} passed at least one chamber and ${s.laws.toLocaleString()} became law.`,
                `En el ${ordinal(congress)} Congreso se presentaron ${s.bills.toLocaleString()} proyectos y resoluciones sobre este tema; ${s.passed_any.toLocaleString()} se aprobaron en al menos una cámara y ${s.laws.toLocaleString()} se convirtieron en ley.`)
              : tr(`No bills on this topic in the ${ordinal(congress)} Congress yet.`, `Todavía no hay proyectos sobre este tema en el ${ordinal(congress)} Congreso.`)}
          </p>
          <p><Link to={billsPath({ congress, issue: area })}>{tr("Browse every bill on this topic →", "Ver todos los proyectos sobre este tema →")}</Link></p>

          <SectionCard title={tr("Became law", "Se convirtieron en ley")}>
            {state.laws.length === 0 ? <Empty>{tr("No bills on this topic have become law yet.", "No hay proyectos sobre este tema que se hayan convertido en ley todavía.")}</Empty> : (
              <ul className="bare items">{state.laws.map((b) => <li key={b.number + b.bill_type} className="item"><span className="item-head">{link(b)} <span className="fine">· {b.law_number}, {date(b.became_law_date)}</span></span><Clamp lines={2}>{b.short_title ?? b.title}</Clamp><PlainLead map={plain} bill={b} /></li>)}</ul>
            )}
          </SectionCard>

          <SectionCard title={tr("Passed one chamber or more, not yet law", "Aprobados por una o más cámaras, todavía no son ley")}>
            {state.passed.length === 0 ? <Empty>{tr("No bills on this topic at this stage.", "No hay proyectos sobre este tema en esta etapa.")}</Empty> : (
              <ul className="plain">{state.passed.map((b) => (
                <li key={b.number + b.bill_type} className="item">{link(b)} <Clamp lines={2}>{b.short_title ?? b.title}</Clamp>
                  <PlainLead map={plain} bill={b} />
                  <div className="fine">{[b.passed_house_date && tr(`Passed House ${date(b.passed_house_date)}`, `Aprobado por la Cámara el ${date(b.passed_house_date)}`), b.passed_senate_date && tr(`Passed Senate ${date(b.passed_senate_date)}`, `Aprobado por el Senado el ${date(b.passed_senate_date)}`)].filter(Boolean).join(" · ")}</div></li>
              ))}</ul>
            )}
            {state.passed.length === 50 && <p className="fine">{tr("Showing the 50 with the most recent action.", "Se muestran los 50 con la acción más reciente.")}</p>}
          </SectionCard>

          <SectionCard title={tr("Bills the most organizations lobbied on", "Proyectos con más organizaciones haciendo cabildeo")}>
            {state.lobbied.length === 0 ? <Empty>{tr("No lobbying reports name bills on this topic yet.", "No hay informes de cabildeo que mencionen proyectos sobre este tema todavía.")}</Empty> : (
              <ul className="bare items">{state.lobbied.map((b) => <li key={b.number + b.bill_type} className="item"><span className="item-head">{link(b)} <span className="fine">· {b.lobbying_clients.toLocaleString()} {tr("organizations", "organizaciones")}</span></span><Clamp lines={2}>{b.short_title ?? b.title}</Clamp><PlainLead map={plain} bill={b} /></li>)}</ul>
            )}
            <p className="fine">{tr("From LD-2 lobbying reports that name the bill. A listing doesn't say whether the organization supported or opposed it. The Senate Office of Public Records can't vouch for data or analyses derived from these reports after they're retrieved.", "De informes de cabildeo LD-2 que mencionan el proyecto. La mención no dice si la organización lo apoyaba o se oponía. La Oficina de Registros Públicos del Senado no puede garantizar los datos ni los análisis derivados de estos informes después de obtenerlos.")}</p>
          </SectionCard>

          <SectionCard title={tr("Recent roll-call votes", "Votaciones nominales recientes")}>
            {state.votes.length === 0 ? <Empty>{tr("No roll-call votes on record on this topic.", "No hay votaciones nominales registradas sobre este tema.")}</Empty> : (
              <table>
                <thead><tr><th>{tr("Date", "Fecha")}</th><th>{tr("Vote", "Votación")}</th><th>{tr("Result", "Resultado")}</th></tr></thead>
                <tbody>
                  {state.votes.map((v) => (
                    <tr key={v.vote_id}>
                      <td>{date(v.voted_at)}<div className="fine">{v.chamber === "house" ? tr("House", "Cámara") : tr("Senate", "Senado")}</div></td>
                      <td><VoteMeaning v={v} /><KindLabel v={v} /> <a href={voteUrl(v.source_url)} lang="en">{v.question}</a>
                        <div className="fine">{link({ congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number })} {v.bill_title}</div>
                        <VoteBreakdownToggle voteId={v.vote_id} /></td>
                      <td>{v.result}<div className="fine">{v.yea_total}–{v.nay_total}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </SectionCard>

          <TopicRelated area={area} congress={congress} />
        </>
      )}
      <NotesList />
    </main>
  );
}

const SAMPLE = 300;

// Which committees the bills on this topic were referred to, and who sponsored them, counted over
// the SAMPLE bills on the topic with the most recent action (a count over every bill would mean
// reading thousands of rows in the browser). Ordered by count, then alphabetically; same for everyone.
function TopicRelated({ area, congress }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const [cb, bl] = await Promise.all([
        db.from("committee_bills").select("committee_id").eq("congress", congress).eq("policy_area", area).order("latest_action_date", { ascending: false, nullsFirst: false }).limit(SAMPLE),
        db.from("bill_list").select("sponsor_bioguide_id,sponsor_name,sponsor_party,sponsor_chamber,sponsor_state,sponsor_district").eq("congress", congress).eq("policy_area", area).not("sponsor_bioguide_id", "is", null)
          .order("latest_action_date", { ascending: false, nullsFirst: false }).limit(SAMPLE),
      ]);
      const tally = (rows, key) => rows.reduce((m, r) => m.set(r[key], (m.get(r[key]) ?? 0) + 1), new Map());
      const byCommittee = tally((cb.data ?? []).map((r) => ({ id: r.committee_id.slice(0, 4) })), "id");
      const ids = [...byCommittee.keys()];
      const names = ids.length ? (await db.from("committees").select("committee_id,name").in("committee_id", ids)).data ?? [] : [];
      const nameOf = new Map(names.map((c) => [c.committee_id, c.name]));
      const committees = [...byCommittee].filter(([id]) => nameOf.has(id)).map(([id, n]) => ({ id, name: nameOf.get(id), n }))
        .sort((a, z) => z.n - a.n || a.name.localeCompare(z.name)).slice(0, 6);
      const bySponsor = tally(bl.data ?? [], "sponsor_bioguide_id");
      const person = new Map((bl.data ?? []).map((r) => [r.sponsor_bioguide_id, r]));
      const sponsors = [...bySponsor].map(([id, n]) => ({ p: person.get(id), n }))
        .sort((a, z) => z.n - a.n || a.p.sponsor_name.localeCompare(z.p.sponsor_name)).slice(0, 6);
      if (live) setData({ committees, sponsors, sampled: Math.min(SAMPLE, bl.data?.length ?? 0) });
    })().catch(() => live && setData({ committees: [], sponsors: [], sampled: 0 }));
    return () => { live = false; };
  }, [area, congress]);
  if (!data || (!data.committees.length && !data.sponsors.length)) return null;
  return (
    <SectionCard title={tr("Related", "Relacionado")} sub={tr(`Counted over the ${SAMPLE} bills on this topic with the most recent action. Ordered by count, then alphabetically.`, `Contado entre los ${SAMPLE} proyectos de este tema con la acción más reciente. Ordenado por cantidad y luego alfabéticamente.`)}>
      {data.committees.length > 0 && (
        <>
          <h3 className="small">{tr("Committees these bills were referred to", "Comités a los que se remitieron estos proyectos")}</h3>
          <ul className="plain columns">{data.committees.map((c) => <li key={c.id}><Link to={parentCommitteePath(c.id)}>{c.name}</Link> <span className="fine">· {c.n}</span></li>)}</ul>
        </>
      )}
      {data.sponsors.length > 0 && (
        <>
          <h3 className="small">{tr("Sponsors of these bills", "Patrocinadores de estos proyectos")}</h3>
          <ul className="plain columns">{data.sponsors.map(({ p, n }) => (
            <li key={p.sponsor_bioguide_id}><MemberLink p={{ bioguide_id: p.sponsor_bioguide_id, name: p.sponsor_name, party: p.sponsor_party, chamber: p.sponsor_chamber, state: p.sponsor_state, district: p.sponsor_district }} withTag /> <span className="fine">· {n}</span></li>
          ))}</ul>
        </>
      )}
      <p><Link to="/issues">{tr("Pick the issues you care about", "Elija los temas que le importan")} →</Link></p>
    </SectionCard>
  );
}
