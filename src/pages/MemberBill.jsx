import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { getLang, tr } from "../lib/lang.js";
import { date, billLabel, ordinal } from "../lib/format.js";
import { memberPath, memberVotesPath, billPath, committeePath } from "../lib/paths.js";
import { parseMemberBillParams, votePath } from "../lib/votePaths.js";
import { buildLedger } from "../lib/memberBill.js";
import { shortQuestion } from "../lib/voteMeaning.js";
import { excerpt } from "../../lib/wordsVotes.js";
import { billName } from "../../lib/billTitles.js";
import { TextChangedLine } from "../components/TextChangedNote.jsx";
import { KindLabel, Position } from "../components/Explain.jsx";
import VoteResult from "../components/VoteResult.jsx";
import MemberLink from "../components/MemberLink.jsx";
import { voteUrl } from "../lib/voteUrl.js";

const chamberName = (c) => (c === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara"));

async function load({ bioguide, congress, bill_type, number }) {
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  const key = (q) => q.eq("congress", congress).eq("bill_type", bill_type).eq("number", number);
  const [member, bill, sponsor, cosponsor, referrals, turns, stmts, votes, positions] = await Promise.all([
    db.from("member_directory").select("bioguide_id,name,chamber,state,district,party").eq("bioguide_id", bioguide).maybeSingle().then(ok),
    key(db.from("bills").select("congress,bill_type,number,title,short_title,name,introduced_date,sponsor_bioguide_id,reported_date,source_url")).maybeSingle().then(ok),
    key(db.from("bill_sponsor_details").select("bioguide_id,name,party,state,district,chamber")).maybeSingle().then(ok).catch(() => null),
    key(db.from("bill_cosponsors").select("sponsored_date,withdrawn_date,is_original")).eq("bioguide_id", bioguide).maybeSingle().then(ok),
    key(db.from("bill_committees").select("committee_id,first_activity_date,activities,committees(name)")).order("first_activity_date").then(ok).catch(() => []),
    key(db.from("floor_turns").select("granule_id,seq,record_date,chamber,page,source_url,word_count,excerpt")).eq("bioguide_id", bioguide).order("record_date").then(ok).catch(() => []),
    key(db.from("floor_statements").select("granule_id,record_date,chamber,page,source_url,word_count,text")).eq("bioguide_id", bioguide).order("record_date").then(ok).catch(() => []),
    db.from("votes").select("vote_id,chamber,congress,session,roll_number,voted_at,question,description,document_name,result,required,amendment_ref,yea_total,nay_total,present_total,not_voting_total,source_url")
      .eq("bill_congress", congress).eq("bill_type", bill_type).eq("bill_number", number).order("voted_at").then(ok),
    db.from("member_votes").select("vote_id,position").eq("bioguide_id", bioguide)
      .eq("bill_congress", congress).eq("bill_type", bill_type).eq("bill_number", number).limit(1000).then(ok),
  ]);
  // Opening statements chosen for bill pages are turns too; they fill in where the turn index has no row for the same remark.
  const have = new Set(turns.map((t) => `${t.granule_id}|${t.page}`));
  const extra = stmts.filter((s) => !have.has(`${s.granule_id}|${s.page}`)).map(({ text, ...s }) => ({ ...s, seq: null, excerpt: excerpt(text) }));
  return { member, bill, sponsor, cosponsor, referrals, turns: [...turns, ...extra], votes, positions: new Map(positions.map((p) => [p.vote_id, p.position])) };
}

// One row's wording. Same words for every member; a row says what the record says and when.
function Row({ e, who, bill }) {
  const d = e.data;
  const label = billLabel(bill);
  switch (e.kind) {
    case "introduced": return <>{tr(`${label} introduced.`, `Se presentó ${label}.`)}{d.sponsor && <> {tr("Sponsor", "Patrocinador")}: <MemberLink p={d.sponsor} withTag />.</>}</>;
    case "referred": return <>{tr("Referred to", "Remitido a")} <Link to={committeePath(d.committee_id)}>{d.committees?.name ?? d.committee_id}</Link>.
      {d.activities?.length > 0 && <span className="fine"> {tr("Activity as recorded", "Actividad registrada")}: <span lang="en">{d.activities.join(", ")}</span>.</span>}</>;
    case "reported": return <>{tr("Reported by a committee (first date on record).", "Informado por un comité (primera fecha registrada).")}</>;
    case "sponsor": return <>{tr(`${who} is the sponsor of ${label}.`, `${who} es patrocinador(a) de ${label}.`)}</>;
    case "cosponsored": return <>{tr(`${who} became a cosponsor${d.original ? " (original cosponsor)" : ""}.`, `${who} se sumó como copatrocinador(a)${d.original ? " (copatrocinador original)" : ""}.`)}</>;
    case "withdrawn": return <>{tr(`${who} withdrew as a cosponsor.`, `${who} se retiró como copatrocinador(a).`)}</>;
    case "remarks": return (
      <>
        {tr("Spoke on the floor", "Habló en el pleno")} ({chamberName(d.chamber)}): <a href={d.source_url}>{tr("Congressional Record", "Registro del Congreso")}{d.page ? `${tr(", p. ", ", pág. ")}${d.page}` : ""}</a>
        <span className="fine"> · {tr(`${d.word_count.toLocaleString("en-US")} words`, `${d.word_count.toLocaleString("es-US")} palabras`)}</span>
        {d.excerpt && (
          <details className="wv-excerpt">
            <summary>{tr("Opening words, as printed", "Primeras palabras, tal como se publicaron (en inglés)")}</summary>
            <blockquote lang="en">{d.excerpt}</blockquote>
          </details>
        )}
      </>
    );
    case "vote": return (
      <>
        {chamberName(d.chamber)}: <KindLabel v={d} /><Link to={votePath(d)} lang="en">{d.question}</Link>
        {" "}· {tr("Recorded position", "Voto registrado")}: <Position v={d} position={d.position} />
        <TextChangedLine v={{ ...d, bill_congress: bill.congress, bill_type: bill.bill_type, bill_number: bill.number }} />
        <span className="fine"> · {tr("Result", "Resultado")}: <VoteResult v={d} /> · <a href={voteUrl(d.source_url)}>{tr("Official record", "Registro oficial")}</a></span>
        {d.description && shortQuestion(d) !== d.question && <div className="fine" lang="en">{d.description}</div>}
      </>
    );
    default: return null;
  }
}

// Everything one member did on one bill, in date order: sponsorship or cosponsorship, floor remarks,
// every roll call (amendments and procedural motions included) with their recorded position, and the
// bill's own committee dates. One template for every member (/methods#member-on-bill).
export default function MemberBill() {
  const p = parseMemberBillParams(useParams());
  const [state, setState] = useState({ status: "loading" });
  const k = p ? `${p.bioguide}-${p.congress}-${p.bill_type}-${p.number}` : null;
  useEffect(() => {
    if (!p) { setState({ status: "missing" }); return; }
    let live = true;
    setState({ status: "loading" });
    load(p).then((d) => live && setState(d.member && d.bill ? { status: "done", ...d } : { status: "missing" }))
      .catch(() => live && setState({ status: "error" }));
    return () => { live = false; };
  }, [k]);

  const ledger = useMemo(() => state.status !== "done" ? null : buildLedger({
    memberId: p.bioguide,
    bill: state.bill,
    cosponsor: state.cosponsor,
    referrals: state.referrals,
    turns: state.turns,
    votes: state.votes,
    positions: state.positions,
  }), [state]);

  useEffect(() => {
    if (state.status === "done") document.title = `${state.member.name} · ${billLabel(state.bill)} · Civic Atlas`;
  }, [state]);

  if (state.status === "loading") return <main className="page"><p>{tr("Loading…", "Cargando…")}</p></main>;
  if (state.status === "error") return <main className="page"><p className="notice">{tr("Couldn't load this page right now. Try again shortly.", "No se pudo cargar esta página. Inténtelo de nuevo en un momento.")}</p></main>;
  if (state.status === "missing") return <main className="page"><h1>{tr("Not found", "No encontrado")}</h1><p>{tr("This member or bill isn't in the record. Bills from the 118th Congress (2023) on are covered.", "Este miembro o proyecto no está en el registro. Se incluyen los proyectos desde el 118.º Congreso (2023).")} <Link to="/search">{tr("Search members and bills", "Buscar miembros y proyectos")}</Link></p></main>;

  const { member, bill, sponsor } = state;
  const label = billLabel(bill);
  const memberRows = ledger.entries.filter((e) => e.scope === "member");
  const entries = ledger.entries.map((e) => (e.kind === "introduced" ? { ...e, data: { sponsor } } : e));
  return (
    <main className="page wide">
      <p className="fine"><Link to={memberPath(member.bioguide_id)}>{member.name}</Link> · <Link to={memberVotesPath(member.bioguide_id)}>{tr("All votes", "Todos los votos")}</Link> · <Link to={billPath(bill)}>{label}</Link></p>
      <h1>{tr(`Everything ${member.name} did on ${label}`, `Todo lo que hizo ${member.name} sobre ${label}`)}</h1>
      <p className="lede" lang="en">{billName(bill)}{" "}
        <span className="fine" lang={getLang()}>({ordinal(bill.congress)} {tr("Congress", "Congreso")})</span></p>
      <p className="fine">
        {tr("A dated list of this member's recorded actions on this bill and the bill's own committee dates, oldest first. The same list is built for every member from the same records; rows of the member's own are marked with a filled dot. Nothing here is summarized or compared.",
          "Una lista con fechas de los actos registrados de este miembro sobre este proyecto y las fechas del propio proyecto en comités, de la más antigua a la más reciente. La misma lista se arma para todos los miembros con los mismos registros; las filas del propio miembro llevan un punto relleno. Nada aquí se resume ni se compara.")}{" "}
        <Link to="/methods#member-on-bill">{tr("What's included", "Qué se incluye")}</Link>
      </p>

      <ol className="ledger">
        {entries.map((e) => (
          <li key={e.id} id={e.id} className={`scope-${e.scope}`}>
            <span className="led-date">{e.date ? (e.kind === "vote" ? date(e.data.voted_at) : date(e.date)) : tr("No date on file", "Sin fecha registrada")}</span>
            <span className="led-scope">{e.scope === "bill" ? tr("The bill", "El proyecto") : tr("This member", "Este miembro")}</span>
            <Row e={e} who={member.name} bill={bill} />
            <a href={`#${e.id}`} className="led-anchor" aria-label={tr("Link to this row", "Enlace a esta fila")}>#</a>
          </li>
        ))}
      </ol>
      {memberRows.length === 0 && (
        <p>{tr(`No sponsorship, cosponsorship, floor remarks or recorded roll-call positions by ${member.name} on ${label} are in the sources listed here.`, `No hay patrocinio, copatrocinio, intervenciones en el pleno ni votos nominales de ${member.name} sobre ${label} en las fuentes indicadas aquí.`)}</p>
      )}

      <div className="ledger-end">
        <p><strong>{tr("Not in this record: voice votes and committee votes are not recorded by name.", "No figura en este registro: las votaciones a viva voz y las votaciones en comité no se registran por nombre.")}</strong></p>
        <p className="fine">
          {ledger.noPosition > 0 && <>{tr(`${ledger.noPosition} roll call${ledger.noPosition === 1 ? "" : "s"} on this bill ${ledger.noPosition === 1 ? "has" : "have"} no recorded position for this member (taken in the other chamber or outside their time in office) and ${ledger.noPosition === 1 ? "isn't" : "aren't"} listed. `, `${ledger.noPosition} votaci${ledger.noPosition === 1 ? "ón" : "ones"} sobre este proyecto no tiene${ledger.noPosition === 1 ? "" : "n"} voto registrado de este miembro (se hicieron en la otra cámara o fuera de su tiempo en el cargo) y no aparece${ledger.noPosition === 1 ? "" : "n"}. `)}</>}
          {tr("Floor remarks are listed from the 119th Congress on, for the debate before a vote to pass the bill, and only turns of 100 words or more. Dates for committee steps are the first date in the Library of Congress's record.", "Las intervenciones en el pleno se enumeran desde el 119.º Congreso, para el debate previo a una votación para aprobar el proyecto, y solo las de 100 palabras o más. Las fechas de los pasos en comités son la primera fecha del registro de la Biblioteca del Congreso.")}
        </p>
        <p className="fine">
          {tr("Sources: GovInfo Bill Status (bill, sponsors, committees), House Clerk and Senate.gov roll calls, GovInfo Congressional Record.", "Fuentes: GovInfo Bill Status (proyecto, patrocinadores, comités), votaciones nominales del Secretario de la Cámara y de Senate.gov, Registro del Congreso de GovInfo.")}{" "}
          {bill.source_url && <a href={bill.source_url}>{tr("This bill at Congress.gov", "Este proyecto en Congress.gov (en inglés)")}</a>}
        </p>
      </div>
    </main>
  );
}
