import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { tr } from "../lib/lang.js";
import { esClock } from "../lib/etClock.js";
import { date, ordinal, billLabel } from "../lib/format.js";
import { questionLang, shortQuestion, voteTally } from "../lib/voteMeaning.js";
import { outcomeLine } from "../lib/votePlain.js";
import { billTrack, trackSentence } from "../../lib/billTrack.js";
import { memberPath } from "../lib/paths.js";
import TextChangedNote, { TextChangedLine } from "../components/TextChangedNote.jsx";
import { useAmended, changedAfter } from "../lib/earlierText.js";
import { useLang } from "../lib/i18n.jsx";
import { usePlainSummaries, voteBill } from "../lib/plainSummaries.js";
import { PlainLead } from "../components/PlainSummary.jsx";
import { voteUrl } from "../lib/voteUrl.js";
import { areaName } from "../lib/policyAreas.js";
import { areaPath, billPath } from "../lib/paths.js";
import { parseVoteId, parseVoteParams, voteIdOf, votePath } from "../lib/votePaths.js";
import { latestIngest } from "../lib/cite.js";
import { billName } from "../../lib/billTitles.js";
import { KindLabel, VoteMeaning } from "../components/Explain.jsx";
import { VoteQuestion } from "../components/Terms.jsx";
import VoteResult from "../components/VoteResult.jsx";
import VoteBreakdown from "../components/VoteBreakdown.jsx";
import BillLink from "../components/BillLink.jsx";
import CiteThis from "../components/CiteThis.jsx";
import LearnLink from "../components/LearnLink.jsx";
import SectionCard from "../components/SectionCard.jsx";

const COLUMNS = "vote_id,vote_key,chamber,congress,session,roll_number,voted_at,question,description,document_name,vote_type,result,required,amendment_ref,amendment_author,amendment_purpose,yea_total,nay_total,present_total,not_voting_total,bill_congress,bill_type,bill_number,source_url,updated_at";

// The time of day in Washington, where the vote was taken. The House XML gives no time on some
// votes and the ingest stores noon for those, so a vote at exactly 12:00 shows its date only.
function timeET(ts) {
  const d = new Date(ts);
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit", hour12: false }).formatToParts(d).map((p) => [p.type, p.value]));
  if (parts.hour === "12" && parts.minute === "00") return null;
  return esClock(new Intl.DateTimeFormat(tr("en-US", "es-US"), { timeZone: "America/New_York", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(d));
}

const chamberName = (c) => (c === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara"));

// An old-style id in the address ("/vote/house-119-1-17") goes to the four-part address.
export function VoteRedirect() {
  const { id } = useParams();
  const p = parseVoteId(id);
  return <Navigate to={p ? votePath({ vote_id: id }) : "/votes"} replace />;
}

// One roll call on its own page: the clerk's wording as printed, the result, the tally overall and
// by party, and every member's recorded position, with a link to the House Clerk's or senate.gov's
// own record. The same page for every vote, party and chamber (/methods#vote-pages).
export default function Vote() {
  const p = parseVoteParams(useParams());
  const [state, setState] = useState({ status: "loading" });
  const voteId = p ? voteIdOf(p) : null;

  useEffect(() => {
    if (!voteId) { setState({ status: "missing" }); return; }
    let live = true;
    setState({ status: "loading" });
    (async () => {
      const one = await db.from("votes").select(COLUMNS).eq("vote_id", voteId).maybeSingle();
      if (one.error) throw one.error;
      if (!one.data) return { status: "missing" };
      const v = one.data;
      const [bill, sides, fresh, billVotes] = await Promise.all([
        v.bill_type ? db.from("bills").select("congress,bill_type,number,title,short_title,name,policy_area,introduced_date,reported_date,passed_house_date,passed_senate_date,failed_house_date,failed_senate_date,presented_date,vetoed_date,became_law_date,law_number").eq("congress", v.bill_congress).eq("bill_type", v.bill_type).eq("number", v.bill_number).maybeSingle() : null,
        db.from("vote_party_sides").select("d_yes,d_no,r_yes,r_no").eq("vote_key", v.vote_key).maybeSingle(),
        db.from("data_freshness").select("job,last_success_at"),
        v.bill_type ? db.from("votes").select("vote_id,chamber,voted_at,question,description,result,yea_total,nay_total,congress,session,roll_number").eq("bill_congress", v.bill_congress).eq("bill_type", v.bill_type).eq("bill_number", v.bill_number) : null,
      ]);
      return { status: "done", v, bill: bill?.data ?? null, billVotes: billVotes?.data ?? [], sides: sides.data ?? null, fresh: fresh.data ?? [] };
    })().then((s) => live && setState(s)).catch(() => live && setState({ status: "error" }));
    return () => { live = false; };
  }, [voteId]);

  const v = state.v;
  const amended = useAmended();
  const { lang } = useLang();
  const plain = usePlainSummaries(v ? [voteBill(v)].filter(Boolean) : []);
  useEffect(() => {
    if (v) document.title = `${chamberName(v.chamber)} ${tr("roll call", "votación")} ${v.roll_number} · ${date(v.voted_at)} · Civic Atlas`;
  }, [v]);

  if (state.status === "loading") return <main className="page"><p>{tr("Loading…", "Cargando…")}</p></main>;
  if (state.status === "error") return <main className="page"><p className="notice">{tr("Couldn't load this vote right now. Try again shortly.", "No se pudo cargar esta votación. Inténtelo de nuevo en un momento.")}</p></main>;
  if (state.status === "missing") return (
    <main className="page"><h1>{tr("Vote not found", "Votación no encontrada")}</h1>
      <p>{tr("Roll calls from the 118th Congress (2023) on are covered.", "Se incluyen las votaciones nominales desde el 118.º Congreso (2023).")} <Link to="/votes">{tr("All roll call votes", "Todas las votaciones nominales")}</Link></p></main>
  );

  const { bill, sides } = state;
  const later = changedAfter(v, amended);
  const time = timeET(v.voted_at);
  const tally = voteTally(v);
  // The bill's name or the Clerk's description, as printed (English); otherwise our wording of the question.
  const printed = later ? v.chamber === "house" && v.description : bill && billName(bill);
  const title = `${chamberName(v.chamber)} ${tr("roll call vote", "votación nominal")} ${v.roll_number}`;
  const when = `${date(v.voted_at)}${time ? `, ${time}` : ""}`;
  const dem = sides && (sides.d_yes > sides.d_no ? "yes" : "no");
  return (
    <main className="page wide vote-page">
      <p className="fine"><Link to="/votes">{tr("All roll call votes", "Todas las votaciones nominales")}</Link> · {ordinal(v.congress)} {tr("Congress", "Congreso")}, {tr(`session ${v.session}`, `sesión ${v.session}`)}</p>
      <h1><span lang={printed ? "en" : shortQuestion(v) ? questionLang(v) : undefined}>{printed || shortQuestion(v) || title}</span></h1>
      <p className="lede"><strong>{outcomeLine(v, lang).text}{outcomeLine(v, lang).need && ` (${outcomeLine(v, lang).need})`}</strong> · {title} · {when}</p>
      {!later && <PlainLead map={plain} bill={voteBill(v)} />}
      {later && <TextChangedLine v={v} as="p" className="notice" />}
      <VoteMeaning v={v} showFallback />
      {bill && <BillNow bill={bill} votes={state.billVotes} />}
      {bill && !later && <TextChangedNote bill={bill} votes={state.billVotes} />}
      {v.amendment_ref && <OfferedBy v={v} />}
      {v.chamber === "senate" && <Reconsider v={v} />}
      {/^On the Nomination PN\S+ and PN/i.test(v.question ?? "") && <GroupNominees v={v} />}
      <p className="fine">{tr("The sentence above is filled into a fixed template from the clerk's question, the result and the measure's number; it is not AI-written.", "La frase de arriba se completa en una plantilla fija con la pregunta del secretario, el resultado y el número de la medida; no la escribe una IA.")} <Link to="/methods#vote-sentences">{tr("How it's made", "Cómo se hace")}</Link></p>

      <SectionCard title={tr("As the clerk recorded it", "Tal como lo registró el secretario")}>
        <dl className="vote-facts">
          <dt>{tr("Question", "Pregunta")}</dt><dd><KindLabel v={v} /> <VoteQuestion v={v} /></dd>
          {v.description && <><dt>{tr("Description", "Descripción")}</dt><dd lang="en">{v.description}</dd></>}
          <dt>{tr("Result", "Resultado")}</dt><dd><VoteResult v={v} />{tally && <> <span className="fine">({tally})</span></>}</dd>
          <dt>{tr("Required to pass", "Mayoría requerida")}</dt><dd>{v.required ? <span lang="en">{v.required}</span> : <span className="fine">{tr("Not stated in the record", "No indicada en el registro")}</span>}</dd>
          {v.vote_type && <><dt>{tr("Type of vote", "Tipo de votación")}</dt><dd lang="en">{v.vote_type}</dd></>}
          <dt>{tr("Totals as printed", "Totales tal como se publicaron")}</dt>
          <dd>{[["Yea/Aye", v.yea_total], ["Nay/No", v.nay_total], ["Present", v.present_total], ["Not Voting", v.not_voting_total]].map(([k, n]) => `${k} ${n ?? "—"}`).join(" · ")}</dd>
          {v.document_name && <><dt>{tr("Measure", "Medida")}</dt><dd lang="en">{v.document_name}{v.amendment_ref && v.amendment_ref !== v.document_name ? ` · ${v.amendment_ref}` : ""}</dd></>}
          {!v.document_name && v.amendment_ref && <><dt>{tr("Amendment", "Enmienda")}</dt><dd lang="en">{v.amendment_ref}</dd></>}
          {v.bill_type && (
            <><dt>{tr("Bill", "Proyecto")}</dt>
              <dd><BillLink b={{ congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number }} />{bill && <> <span lang="en">{billName(bill)}</span></>}
                {bill?.policy_area && <> · <Link to={areaPath(bill.policy_area, v.bill_congress)}>{areaName(bill.policy_area)}</Link></>}</dd></>
          )}
        </dl>
        <p className="vote-links">
          <a href={voteUrl(v.source_url)}>{v.chamber === "house" ? tr("This vote at the House Clerk", "Esta votación en el Secretario de la Cámara") : tr("This vote at senate.gov", "Esta votación en senate.gov")}</a>
          {" · "}<a href={v.source_url}>{tr("Source data file (XML) as published", "Archivo de datos de origen (XML) tal como se publicó")}</a>
          {v.bill_type && <> · <Link to={billPath({ congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number })}>{tr(`All roll calls on ${billLabel({ bill_type: v.bill_type, number: v.bill_number })}`, `Todas las votaciones sobre ${billLabel({ bill_type: v.bill_type, number: v.bill_number })}`)}</Link></>}
        </p>
      </SectionCard>

      <SectionCard title={tr("How members voted", "Cómo votaron los miembros")}
        sub={tr("Every recorded position, by party at the time of the vote. Names are listed alphabetically under each position.", "Cada voto registrado, por partido al momento de la votación. Los nombres van en orden alfabético bajo cada voto.")}>
        {sides && (
          <p className="fine">{tr(`On this vote most voting Democrats and most voting Republicans took opposite sides (Democrats ${sides.d_yes} yes, ${sides.d_no} no; Republicans ${sides.r_yes} yes, ${sides.r_no} no).`,
            `En esta votación la mayoría de los demócratas que votaron y la mayoría de los republicanos que votaron estuvieron en lados opuestos (demócratas ${sides.d_yes} sí, ${sides.d_no} no; republicanos ${sides.r_yes} sí, ${sides.r_no} no).`)}{" "}
            <Link to="/methods#party-line">{tr("What counts as party-split", "Qué cuenta como dividida por partido")}</Link></p>
        )}
        <VoteBreakdown voteId={v.vote_id} csv={{ vote: v, filename: `vote-${v.vote_id}` }} />
        <LearnLink topic="how-to-read-a-vote" />
      </SectionCard>

      <p className="fine">{tr("Source: House Clerk and Senate.gov roll-call records, as published. Voice votes and votes in committee are not roll calls and have no page.", "Fuente: registros de votaciones nominales del Secretario de la Cámara y de Senate.gov, tal como se publicaron. Las votaciones a viva voz y en comité no son votaciones nominales y no tienen página.")}{" "}
        <Link to="/methods#vote-pages">{tr("What this page covers", "Qué cubre esta página")}</Link></p>
      <CiteThis title={`${title}, ${ordinal(v.congress)} Congress, ${date(v.voted_at)}: ${shortQuestion(v, "en")}`} path={votePath(v)} asOf={latestIngest(state.fresh, `votes-${v.congress}`)} />
    </main>
  );
}

// Where the bill stands now, one line under the result (#20), from the same rules as the bill page's
// "Where it stands". Says "now": an old vote's bill may have moved several steps since, and no wording
// ties the vote to what came after.
function BillNow({ bill, votes }) {
  const t = { ...billTrack(bill, { votes }), scheduleUnknown: true };
  const s = trackSentence(t, date);
  return (
    <p className="vote-bill-now"><strong>{tr(`Where ${billLabel(bill)} stands now`, `En qué etapa está ${billLabel(bill)} ahora`)}:</strong> {tr(s.en, s.es)}{" "}
      <Link to={`/bill/${bill.congress}/${bill.bill_type}/${bill.number}`}>{tr("Bill page", "Página del proyecto")}</Link></p>
  );
}

// A group ("en bloc") nomination vote (#55): every nomination it covered, by name and position as
// Congress.gov lists them, alphabetical, four in view and the rest one tap deeper.
function GroupNominees({ v }) {
  const [list, setList] = useState(null);
  useEffect(() => {
    const pns = String(v.question).replace(/^On the Nomination\s+/i, "").split(/\s+and\s+/);
    db.from("nomination_parts").select("document_name,ordinal,position_title,nominee_count,nominees").eq("congress", v.congress).in("document_name", pns)
      .then(({ data }) => {
        const rows = [];
        const got = new Set();
        for (const p of data ?? []) {
          got.add(p.document_name);
          if (p.nominees?.length) for (const n of p.nominees) rows.push({ name: [n.first, n.middle, n.last].filter(Boolean).join(" ") + (n.suffix ? `, ${n.suffix}` : ""), last: n.last ?? "", pos: p.position_title });
          else rows.push({ name: tr(`${p.nominee_count ?? "Several"} nominees`, `${p.nominee_count ?? "Varias"} personas nominadas`), last: "~", pos: p.position_title });
        }
        rows.sort((a, z) => a.last.localeCompare(z.last) || a.name.localeCompare(z.name));
        setList({ rows, total: pns.length, missing: pns.filter((x) => !got.has(x)) });
      }, () => setList({ rows: [], total: 0, missing: [] }));
  }, [v.vote_id]);
  if (!list) return null;
  const li = (r, i) => <li key={i}><strong>{r.name}</strong> · <span className="fine" lang="en">{r.pos}</span></li>;
  return (
    <SectionCard title={tr(`Nominations in this vote (${list.total})`, `Nominaciones en esta votación (${list.total})`)}>
      {list.rows.length > 0 && <ul className="plain">{list.rows.slice(0, 4).map(li)}</ul>}
      {list.rows.length > 4 && <details className="fold fold-inline"><summary><span className="fold-title">{tr(`All ${list.rows.length}`, `Los ${list.rows.length}`)}</span></summary><ul className="plain">{list.rows.slice(4).map(li)}</ul></details>}
      {list.missing.length > 0 && <p className="fine">{tr(`${list.missing.length} not loaded yet: `, `${list.missing.length} aún no cargadas: `)}{list.missing.join(", ")}.</p>}
      <p className="fine">{tr("Names and positions as printed by Congress.gov for each nomination number in the vote.", "Nombres y cargos tal como los publica Congress.gov para cada número de nominación de la votación.")}</p>
    </SectionCard>
  );
}

// Who offered the amendment voted on (#22), the same line for both chambers. The House Clerk prints the
// author on the roll call; the Senate's roll call doesn't, so for Senate amendments the sponsor comes
// from Congress.gov's record of the amendment. Names and purposes as printed.
function OfferedBy({ v }) {
  const [a, setA] = useState(null);
  const n = v.chamber === "senate" ? Number(String(v.amendment_ref).match(/S\.\s*Amdt\.\s*(\d+)/i)?.[1]) : null;
  useEffect(() => {
    if (!n) return;
    db.from("amendments").select("sponsor_bioguide_id,sponsor_name,purpose,latest_action_text").eq("congress", v.congress).eq("amendment_type", "samdt").eq("number", n).maybeSingle()
      .then(({ data }) => setA(data ?? false), () => setA(false));
  }, [v.vote_id]);
  const who = v.chamber === "house" ? v.amendment_author : a?.sponsor_name;
  if (!who) return null;
  const url = n ? `https://www.congress.gov/amendment/${v.congress}th-congress/senate-amendment/${n}` : null;
  return (
    <p className="vote-offered">
      <strong>{tr("Amendment offered by", "Enmienda presentada por")}:</strong>{" "}
      {a?.sponsor_bioguide_id ? <Link to={memberPath(a.sponsor_bioguide_id)} lang="en">{who}</Link> : <span lang="en">{who}</span>}
      {(a?.purpose || (v.chamber === "house" && v.amendment_purpose)) && <> · <span lang="en">{a?.purpose ?? v.amendment_purpose}</span></>}
      {" "}<span className="fine">({v.chamber === "house" ? tr("as the House Clerk printed it", "según lo publicó la Secretaría de la Cámara") : <>{tr("from ", "de ")}<a href={url}>Congress.gov</a></>})</span>
    </p>
  );
}

// A motion to reconsider this roll call, when a bill's actions record one (#19): who entered it and when,
// with the rule that says who may. Nothing about why.
const RULE_XIII = "https://www.govinfo.gov/content/pkg/SMAN-113/pdf/SMAN-113-pg11.pdf";
function Reconsider({ v }) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    db.from("vote_reconsider_motions").select("senator_printed,bioguide_id,action_date,action_text,bill_type,bill_number")
      .eq("congress", v.congress).eq("session", v.session).eq("roll_number", v.roll_number)
      .then(({ data }) => setRows(data ?? []), () => setRows([]));
  }, [v.vote_id]);
  if (!rows.length) return null;
  return rows.map((r) => (
    <p key={r.senator_printed + r.action_date} className="vote-reconsider">
      {r.bioguide_id ? <Link to={memberPath(r.bioguide_id)}>{tr(`Sen. ${r.senator_printed}`, `El senador ${r.senator_printed}`)}</Link> : tr(`Sen. ${r.senator_printed}`, `El senador ${r.senator_printed}`)}
      {tr(` entered a motion to reconsider this vote on ${date(r.action_date)}.`, ` presentó una moción para reconsiderar esta votación el ${date(r.action_date)}.`)}{" "}
      <span className="fine">{tr("Senate Rule XIII lets only a senator who voted on the winning side, or didn't vote, make this motion.", "La Regla XIII del Senado permite presentar esta moción solo a un senador que votó con el lado ganador o que no votó.")}{" "}
        <a href={RULE_XIII}>{tr("Rule XIII", "Regla XIII")}</a> · <span lang="en">{r.action_text}</span> ({tr("Senate action on", "acción del Senado sobre")} <Link to={`/bill/${v.congress}/${r.bill_type}/${r.bill_number}`}>{billLabel({ bill_type: r.bill_type, number: r.bill_number })}</Link>)</span>
    </p>
  ));
}
