import { floorWeekLive } from "../../lib/floorWeek.js";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { loadBill } from "../lib/billPage.js";
import { loadWeeklyPicks, storyPath, weekSpan, tierText } from "../lib/weeklyBill.js";
import { isPassageVote } from "../../lib/weeklyBill.js";
import { positionMeaning } from "../lib/voteKind.js";
import { billLabel, date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { myRepresentatives } from "../lib/myReps.js";
import { Ref, NotesList } from "../components/Notes.jsx";
import SectionCard, { Empty } from "../components/SectionCard.jsx";
import StatusBar from "../components/StatusBar.jsx";
import VoteBreakdown from "../components/VoteBreakdown.jsx";
import VoteResult from "../components/VoteResult.jsx";
import Clamp from "../components/Clamp.jsx";
import LinkedText from "../components/LinkedText.jsx";
import { PlainSummary } from "../components/PlainSummary.jsx";
import { VoteMeaning, Explain } from "../components/Explain.jsx";
import { VoteQuestion } from "../components/Terms.jsx";
import MemberLink from "../components/MemberLink.jsx";
import { areaName } from "../lib/policyAreas.js";
import { areaPath, committeePath } from "../lib/paths.js";
import FloorDebate from "../components/FloorDebate.jsx";
import { useAmended, changedAfter } from "../lib/earlierText.js";
import { voteUrl } from "../lib/voteUrl.js";
import { votePath } from "../lib/votePaths.js";
import { LINK } from "../lib/linkText.js";
import { billName } from "../../lib/billTitles.js";
import LookupInline from "../components/LookupInline.jsx";

const TYPES = new Set(["hr", "s", "hjres", "sjres", "hres", "sres", "hconres", "sconres"]);
const filingUrl = (uuid) => `https://lda.gov/filings/public/filing/${uuid}/print/`;
const rollCallsText = (n) => (n === 1 ? tr("1 roll-call vote on it", "1 votación nominal sobre él")
  : tr(`${n} roll-call votes on it`, `${n} votaciones nominales sobre él`));

// Who reported lobbying on the bill: counts only. Reports name a bill; they don't say which side,
// and a report's income covers all its issues, so there's no amount per bill.
function Lobbying({ congress, type, number }) {
  const [s, setS] = useState(null);
  useEffect(() => {
    let live = true;
    const key = (q) => q.eq("congress", congress).eq("bill_type", type).eq("number", number);
    (async () => {
      const [{ count, error }, totals] = await Promise.all([
        key(db.from("lobbying_bill_mentions").select("filing_uuid", { count: "exact", head: true })),
        key(db.from("bill_lobbying_totals").select("clients")).maybeSingle(),
      ]);
      if (error) throw error;
      let top = [];
      let by = "reports";
      if (count > 0 && count <= 3000) {
        // Tally reports per client from the reports themselves.
        const rows = [];
        for (let from = 0; from < count; from += 1000) {
          const { data, error: e } = await key(db.from("lobbying_bill_mentions").select("filing_uuid,lobbying_filings(client_id,client_name)"))
            .order("filing_uuid").range(from, from + 999);
          if (e) throw e;
          rows.push(...(data ?? []));
        }
        const tally = new Map();
        for (const r of rows) {
          const f = r.lobbying_filings;
          if (!f) continue;
          const t = tally.get(f.client_id) ?? { name: f.client_name, n: 0, uuid: r.filing_uuid };
          t.n++;
          tally.set(f.client_id, t);
        }
        top = [...tally.values()].sort((a, z) => z.n - a.n || a.name.localeCompare(z.name)).slice(0, 5);
      } else if (count > 3000) {
        // Too many reports to tally in a browser: the clients with the most quarters reported, as on the bill page.
        by = "quarters";
        const { data } = await key(db.from("bill_lobbying_clients").select("client_name,quarters,latest_filing_uuid")).order("quarters", { ascending: false }).order("client_name").limit(5);
        top = (data ?? []).map((r) => ({ name: r.client_name, n: r.quarters, uuid: r.latest_filing_uuid }));
      }
      if (live) setS({ reports: count ?? 0, clients: totals.data?.clients ?? 0, top, by });
    })().catch(() => live && setS({ error: true }));
    return () => { live = false; };
  }, [congress, type, number]);

  const source = <>{tr("Quarterly lobbying reports (LD-2) filed under the Lobbying Disclosure Act, retrieved from LDA.gov. No dollar amounts are shown: a report's income covers every issue on it, not one bill. The Senate Office of Public Records can't vouch for data or analyses derived from these reports after they're retrieved.",
    "Informes trimestrales de cabildeo (LD-2) presentados según la Ley de Divulgación de Cabildeo, obtenidos de LDA.gov. No se muestran montos: los ingresos de un informe cubren todos sus temas, no un solo proyecto. La Oficina de Registros Públicos del Senado no puede garantizar los datos ni los análisis derivados de estos informes después de obtenerlos.")} <Link to="/methods#lobbying">{tr(...LINK.aboutData)}</Link>.</>;
  return (
    <SectionCard id="lobbying" title={<>{tr("Who lobbied on it", "Quién hizo cabildeo")}<Ref id="src-lobbying" text={source} /></>}
      sub={tr("A report lists the bill; it doesn't say whether the organization supported or opposed it.", "Un informe menciona el proyecto; no dice si la organización lo apoyaba o se oponía.")}>
      {!s ? <p className="fine">{tr("Loading…", "Cargando…")}</p>
        : s.error ? <p className="fine">{tr("Lobbying reports didn't load.", "Los informes de cabildeo no se cargaron.")}</p>
        : s.reports === 0 ? <Empty>{tr("No lobbying reports on file name this bill.", "No hay informes de cabildeo registrados que mencionen este proyecto.")}</Empty>
        : <>
          <p>{tr(`${s.reports.toLocaleString()} report${s.reports === 1 ? "" : "s"} for ${s.clients.toLocaleString()} client${s.clients === 1 ? "" : "s"} name this bill.`,
            `${s.reports.toLocaleString()} informe${s.reports === 1 ? "" : "s"} de ${s.clients.toLocaleString()} cliente${s.clients === 1 ? "" : "s"} mencionan este proyecto.`)}</p>
          {s.top.length > 0 && <>
            <p className="fine">{s.by === "reports" ? tr("Clients with the most reports naming it:", "Clientes con más informes que lo mencionan:") : tr("Clients with the most quarters reported:", "Clientes con más trimestres informados:")}</p>
            <ul className="plain">
              {s.top.map((c) => <li key={c.name}>{c.name} <span className="fine">· {s.by === "reports" ? tr(`${c.n} report${c.n === 1 ? "" : "s"}`, `${c.n} informe${c.n === 1 ? "" : "s"}`) : tr(`${c.n} quarter${c.n === 1 ? "" : "s"}`, `${c.n} trimestre${c.n === 1 ? "" : "s"}`)} · <a href={filingUrl(c.uuid)}>{tr("a report", "un informe")}</a></span></li>)}
            </ul>
          </>}
        </>}
    </SectionCard>
  );
}

// The visitor's own members (from a remembered lookup) on this bill's passage roll calls.
function YourMembers({ votes, mainVote }) {
  const mine = useMemo(() => myRepresentatives(), []);
  const [rows, setRows] = useState(null);
  const amended = useAmended();
  const passage = amended ? votes.filter((v) => isPassageVote(v) && !changedAfter(v, amended)) : [];
  const ids = passage.map((v) => v.vote_id);
  useEffect(() => {
    if (!mine.size) return;
    Promise.all([
      db.from("member_directory").select("bioguide_id,name,chamber,state,district,party").in("bioguide_id", [...mine]),
      ids.length ? db.from("vote_position_details").select("vote_id,bioguide_id,position").in("vote_id", ids).in("bioguide_id", [...mine]) : Promise.resolve({ data: [] }),
    ]).then(([m, p]) => setRows({ people: m.data ?? [], positions: p.data ?? [] })).catch(() => setRows({ people: [], positions: [] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, ids.join(",")]);
  if (!mine.size) return <div className="fine"><LookupInline /> {tr("to see how your own members voted.", "para ver cómo votaron sus propios miembros.")}</div>;
  if (!rows) return null;
  const chamberName = (ch) => (ch === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara"));
  return (
    <div className="story-mine">
      <h3 className="small">{tr("Your members", "Sus miembros")}</h3>
      <ul className="plain">
        {rows.people.sort((a, z) => (a.chamber === z.chamber ? a.name.localeCompare(z.name) : a.chamber === "senate" ? -1 : 1)).map((m) => {
          // Their chamber's passage roll call: the one asked about if it was theirs, else the latest.
          const v = mainVote?.chamber === m.chamber ? mainVote : passage.filter((x) => x.chamber === m.chamber).sort((a, z) => z.voted_at.localeCompare(a.voted_at))[0];
          const p = v && rows.positions.find((r) => r.vote_id === v.vote_id && r.bioguide_id === m.bioguide_id);
          return (
            <li key={m.bioguide_id}>
              <MemberLink p={m} withTag />:{" "}
              {!v ? <span className="fine">{tr(`no ${chamberName(m.chamber)} roll call on its passage`, `sin votación nominal de ${chamberName(m.chamber).toLowerCase()} sobre su aprobación`)}</span>
                : p ? <><strong>{p.position}</strong> <span className="fine">· {chamberName(m.chamber)}, {date(v.voted_at)} · <Link to={votePath(v)}>{tr("vote page", "página de la votación")}</Link> · <a href={voteUrl(v.source_url)}>{tr("record", "registro")}</a></span></>
                : <span className="fine">{tr(`not on the ${chamberName(m.chamber)} roll call of ${date(v.voted_at)}`, `no figura en la votación de ${chamberName(m.chamber).toLowerCase()} del ${date(v.voted_at)}`)}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// "How would you have voted?": the visitor answers first (kept only in this page; nothing is sent
// or saved), then sees the recorded result and how each party voted.
function YourVote({ vote, votes }) {
  const [answer, setAnswer] = useState(null);
  useEffect(() => setAnswer(null), [vote?.vote_id]);
  if (!vote) return (
    <SectionCard id="vote" title={tr("How would you have voted?", "¿Cómo habría votado usted?")}>
      <p>{tr("No roll-call vote on this bill's passage is on record, so there's no recorded vote to compare with. Many bills pass by voice vote or unanimous consent.", "No hay una votación nominal registrada sobre la aprobación de este proyecto, así que no hay un voto registrado con qué comparar. Muchos proyectos se aprueban a viva voz o por consentimiento unánime.")}</p>
    </SectionCard>
  );
  const ch = vote.chamber === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara");
  const label = { yes: tr("Yes", "Sí"), no: tr("No", "No"), unsure: tr("Not sure", "No estoy seguro") };
  return (
    <SectionCard id="vote" title={<>{tr("How would you have voted?", "¿Cómo habría votado usted?")}<Ref id="src-votes" text={tr("Sources: House Clerk and Senate.gov roll-call records; party and state as the clerk recorded them at the time of the vote.", "Fuentes: registros de votaciones del Secretario de la Cámara y de Senate.gov; partido y estado tal como los registró el secretario al momento de la votación.")} /></>}
      sub={tr("Choose before you see the result. Your answer stays on this page; it isn't sent or saved.", "Elija antes de ver el resultado. Su respuesta se queda en esta página; no se envía ni se guarda.")}>
      <p className="fine">{ch} · {date(vote.voted_at)}</p>
      <p><VoteQuestion v={vote} /></p>
      {/* What a Yes meant, without the result: the sentence that gives the result waits for the answer. */}
      {!answer && positionMeaning(vote, "Yea") && <p>{tr("A Yes vote was", "Un voto a favor era para")} {positionMeaning(vote, "Yea")}.</p>}
      {!answer && (
        <div className="quiz-buttons" role="group" aria-label={tr("Your vote", "Su voto")}>
          <button type="button" onClick={() => setAnswer("yes")}>{label.yes}</button>
          <button type="button" onClick={() => setAnswer("no")}>{label.no}</button>
          <button type="button" onClick={() => setAnswer("unsure")}>{label.unsure}</button>
        </div>
      )}
      {!answer && <p><button type="button" className="link" onClick={() => setAnswer("skip")}>{tr("Skip to the result", "Ir al resultado")}</button></p>}
      {answer && (
        <div className="story-result" aria-live="polite">
          <VoteMeaning v={vote} />
          {answer !== "skip" && <p>{tr("Your answer", "Su respuesta")}: <strong>{label[answer]}</strong> <button type="button" className="link fine" onClick={() => setAnswer(null)}>{tr("change", "cambiar")}</button></p>}
          <p>{tr("Recorded result", "Resultado registrado")}: <strong><VoteResult v={vote} /></strong> <span className="fine">({tr("Yea", "Sí")} {vote.yea_total} – {tr("Nay", "No")} {vote.nay_total})</span></p>
          <YourMembers votes={votes} mainVote={vote} />
          <h3 className="small">{tr("How each party voted", "Cómo votó cada partido")}</h3>
          <VoteBreakdown voteId={vote.vote_id} showMine={false} />
        </div>
      )}
    </SectionCard>
  );
}

// Earlier weeks' picks, newest first: the last twelve, then all on request.
const ARCHIVE_PREVIEW = 12;
function Archive({ picks }) {
  const [all, setAll] = useState(false);
  const withPick = picks.filter((p) => p.pick);
  const shown = all ? withPick : withPick.slice(0, ARCHIVE_PREVIEW);
  return (
    <SectionCard id="earlier" title={tr("Earlier weeks", "Semanas anteriores")}
      sub={tr("Each week's pick by the same rule. Weeks when no bill met the rule are left out.", "La selección de cada semana con la misma regla. Se omiten las semanas en que ningún proyecto cumplió la regla.")}>
      <ul className="dots">
        {shown.map((p) => (
          <li key={p.week}>
            <span className="fine">{weekSpan(p.week)}</span>{" "}
            <Link to={storyPath(p.pick.bill)}>{billLabel(p.pick.bill)}</Link> <span lang="en">{billName(p.pick.bill)}</span>
            <span className="fine item-meta">{tierText(p.pick)}</span>
          </li>
        ))}
      </ul>
      {!all && withPick.length > ARCHIVE_PREVIEW && <p><button type="button" className="link" onClick={() => setAll(true)}>{tr(`Show all ${withPick.length} weeks since January 2023`, `Mostrar las ${withPick.length} semanas desde enero de 2023`)}</button></p>}
    </SectionCard>
  );
}

export default function WeeklyBill() {
  const params = useParams();
  const asked = params.congress ? { congress: Number(params.congress), bill_type: String(params.type ?? "").toLowerCase(), number: Number(params.number) } : null;
  const valid = !asked || (Number.isInteger(asked.congress) && TYPES.has(asked.bill_type) && Number.isInteger(asked.number) && asked.number > 0);
  const [picks, setPicks] = useState(null);       // { latest, picks }
  const [state, setState] = useState({ status: "loading" });
  const amended = useAmended();

  useEffect(() => {
    let live = true;
    setState({ status: "loading" });
    (async () => {
      // A named bill's story doesn't need the picks file; it then just isn't marked as a pick.
      const r = await loadWeeklyPicks().catch((e) => { if (asked) return { latest: null, picks: [], current: null }; throw e; });
      if (!live) return;
      setPicks({ latest: r.latest, picks: r.picks });
      const target = asked ?? r.current?.pick.bill;
      if (!target) { setState({ status: "none" }); return; }
      const data = await loadBill(target.congress, target.bill_type, target.number);
      if (!live) return;
      setState(data.bill ? { status: "done", data } : { status: "missing" });
    })().catch(() => live && setState({ status: "error" }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.congress, params.type, params.number]);

  const b = state.data?.bill;
  useEffect(() => { if (b) document.title = `${tr("This week's bill", "El proyecto de la semana")}: ${billLabel(b)} · Civic Atlas`; }, [b]);

  const heading = tr("This week's bill", "El proyecto de la semana");
  if (!valid || state.status === "missing") return <main className="page"><h1>{heading}</h1><p>{tr("That bill isn't in our records.", "Ese proyecto no está en nuestros registros.")} <Link to="/bill-of-the-week">{tr("This week's bill", "El proyecto de la semana")}</Link></p></main>;
  if (state.status === "error") return <main className="page"><h1>{heading}</h1><p className="notice">{tr("Couldn't load this right now. Try again shortly.", "No se pudo cargar en este momento. Inténtelo de nuevo en un momento.")}</p></main>;
  if (state.status === "none") return <main className="page"><h1>{heading}</h1><Empty>{tr("No bill has met the rule yet.", "Ningún proyecto ha cumplido la regla todavía.")} <Link to="/methods#weekly-bill">{tr("How bills are picked", "Cómo se eligen los proyectos")}</Link></Empty></main>;
  if (state.status === "loading" || !amended) return <main className="page"><h1>{heading}</h1><p>{tr("Loading…", "Cargando…")}</p></main>;

  const { votes, plain, simple, referrals, scheduled, sponsor } = state.data;
  // The week this bill was picked for, if it was (newest first).
  const entry = picks?.picks.find((p) => p.pick && p.pick.bill.congress === b.congress && p.pick.bill.bill_type === b.bill_type && p.pick.bill.number === b.number) ?? null;
  const newest = picks?.picks.find((p) => p.pick) ?? null;
  const isCurrent = entry && newest && entry.week === newest.week;
  const vote = (entry && votes.find((v) => v.vote_id === entry.pick.vote_id && !changedAfter(v, amended)))
    ?? votes.filter((v) => isPassageVote(v) && !changedAfter(v, amended)).sort((a, z) => z.voted_at.localeCompare(a.voted_at))[0] ?? null;
  const today = new Date().toISOString().slice(0, 10);
  const ahead = scheduled.filter((e) => (e.kind === "floor" && floorWeekLive(e.event_date, today)) || (e.kind !== "floor" && e.event_date >= today));

  return (
    <main className="page story-page">
      <header className="page-head">
        <p className="fine story-kicker">
          {entry ? <>{isCurrent ? heading : tr("Weekly bill", "Proyecto semanal")} · {tr("week of", "semana del")} {weekSpan(entry.week)}</> : tr("Bill story", "La historia de un proyecto")}
        </p>
        <h1 className="bill-title" lang="en">{billName(b)}</h1>
        <p className="fine">{billLabel(b)}</p>
        {/* Two titles from the same record (GovInfo Bill Status): the heading is a short title, the other is
            the record's title. We don't store which text version each came from, so each is labeled by its
            source and Congress.gov's list gives the stage of every title. */}
        {b.short_title && b.short_title !== b.title && (
          <p className="fine story-titles">
            {tr("The heading is a short title listed in the bill's GovInfo Bill Status record. Title in the same record:", "El encabezado es un título corto que figura en el registro GovInfo Bill Status del proyecto. Título en el mismo registro:")}{" "}
            <span lang="en">{b.title}</span>.{" "}
            <a href={`${b.source_url}/titles`}>{tr("Every title, with the stage it was given, at Congress.gov", "Todos los títulos, con la etapa en que se dieron, en Congress.gov (en inglés)")}</a>
          </p>
        )}
        <p className="fine story-facts">
          {sponsor && <>{tr("Sponsor", "Patrocinador")}: <MemberLink p={sponsor} withTag /></>}
          {b.policy_area && <>{sponsor ? " · " : ""}{tr("Topic", "Tema")}: <Link to={areaPath(b.policy_area, b.congress)}>{areaName(b.policy_area)}</Link></>}
          {referrals.length > 0 && <>{sponsor || b.policy_area ? " · " : ""}{tr("Referred to", "Remitido a")}: {referrals.map((r, i) => <span key={r.committee_id}>{i ? "; " : ""}<Link to={committeePath(r.committee_id)}>{r.committees?.name ?? r.committee_id}</Link></span>)}</>}
        </p>
        {entry ? (
          <p className="story-why">
            {tr(`Picked by a fixed rule, not by an editor: that week it ${tierText(entry.pick)}, with ${rollCallsText(entry.pick.rollCalls)}.`,
              `Elegido con una regla fija, no por un editor: esa semana ${tierText(entry.pick)}, con ${rollCallsText(entry.pick.rollCalls)}.`)}{" "}
            <Link to="/methods#weekly-bill">{tr("How bills are picked", "Cómo se eligen los proyectos")}</Link>
          </p>
        ) : <p className="story-why fine">{tr("This bill hasn't been a weekly pick; its story is told the same way.", "Este proyecto no ha sido el proyecto de la semana; su historia se cuenta de la misma forma.")}</p>}
        {isCurrent && picks.latest !== entry.week && (
          <p className="notice">{tr(`No bill met the rule in the week of ${weekSpan(picks.latest)}, so this is the most recent pick.`, `Ningún proyecto cumplió la regla en la semana del ${weekSpan(picks.latest)}, así que esta es la selección más reciente.`)}</p>
        )}
      </header>

      <SectionCard id="what-it-does" title={tr("What it does", "Qué hace")}>
        {plain && b.crs_summary && <PlainSummary row={plain} simple={simple} bill={b} />}
        <div id="crs-summary">
          <h3 className="small">{tr("Official summary (CRS)", "Resumen oficial (CRS)")}<Ref id="src-crs" text={<>{tr("Source: Congressional Research Service, via GovInfo Bill Status.", "Fuente: Servicio de Investigación del Congreso, vía GovInfo Bill Status. Los resúmenes se publican solo en inglés.")} <Explain id="crs-summary">{tr("About these summaries", "Sobre estos resúmenes")}</Explain></>} /></h3>
          {b.crs_summary
            ? <p lang="en"><Clamp lines={plain ? 4 : 8}><LinkedText text={b.crs_summary} congress={b.congress} terms /></Clamp></p>
            : <p>{tr("The Congressional Research Service hasn't published a summary of this bill yet.", "El Servicio de Investigación del Congreso todavía no ha publicado un resumen de este proyecto.")}</p>}
          <p className="fine"><a href={`${b.source_url}/text`}>{tr("Official text at Congress.gov", "Texto oficial en Congress.gov (en inglés)")}</a></p>
        </div>
      </SectionCard>

      <FloorDebate congress={b.congress} type={b.bill_type} number={b.number} level={2} />

      <div className="story-track section sec-card">
        <StatusBar bill={b} referrals={referrals} votes={votes} scheduled={ahead} />
        <p className="fine">{tr("Dates from GovInfo Bill Status (Library of Congress).", "Fechas de GovInfo Bill Status (Biblioteca del Congreso).")} <a href={`${b.source_url}/all-actions`}>{tr("Every action at Congress.gov", "Todas las acciones en Congress.gov (en inglés)")}</a></p>
      </div>

      <div className="story-pair">
        <YourVote vote={vote} votes={votes} />
        <Lobbying congress={b.congress} type={b.bill_type} number={b.number} />
      </div>

      <p className="story-more">
        <Link to={`/bill/${b.congress}/${b.bill_type}/${b.number}`}>{tr("The full bill page: every part, text versions, cosponsors, all votes and lobbying", "La página completa del proyecto: cada parte, versiones del texto, copatrocinadores, todas las votaciones y el cabildeo")}</Link>
      </p>

      {picks && <Archive picks={picks.picks} />}
      <NotesList />
    </main>
  );
}
