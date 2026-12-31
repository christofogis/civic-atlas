import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { billLabel, date, ordinal } from "../lib/format.js";
import { congressOn } from "../../lib/congress.js";
import { tr } from "../lib/lang.js";
import { memberPath, memberVotesPath } from "../lib/paths.js";
import { votePath } from "../lib/votePaths.js";
import { finalQuestionFilter } from "../lib/finalVotes.js";
import { loadAmended, loadConcurrence } from "../lib/earlierText.js";
import { usePlainSummaries } from "../lib/plainSummaries.js";
import { billName } from "../../lib/billTitles.js";
import { lawVotes, sponsored, stepOf } from "../../lib/memberCongress.js";
import Portrait from "../components/Portrait.jsx";
import { PartyTag } from "../components/PartyTag.jsx";
import { PlainLead } from "../components/PlainSummary.jsx";
import { PositionChip } from "../components/VoteLine.jsx";
import TextReplaced from "../components/TextReplaced.jsx";
import SectionCard, { Empty } from "../components/SectionCard.jsx";

// One member, one Congress, one page (/member/:id/congress/:n, Dec 31, 2026): how they voted on what became
// law, what became of the bills they introduced, and how many votes they took part in. Same sections, order
// and words for every member; counts and dates only (lib/memberCongress.js; Methods "A member's Congress").
const N = (n) => Number(n).toLocaleString();
const SIDES = { yes: ["Voted Yes", "Votó Sí"], no: ["Voted No", "Votó No"], none: ["Didn't vote", "No votó"], present: ["Present", "Presente"] };
const STEPS = [["Not passed by either chamber", "Sin aprobación en ninguna cámara"], ["Passed one chamber", "Aprobado por una cámara"], ["Passed both chambers", "Aprobado por ambas cámaras"], ["Became law", "Se convirtió en ley"]];
const SHOW = 10, BILL_COLS = "congress,bill_type,number,title,short_title,name,introduced_date,passed_house_date,passed_senate_date,became_law_date,vetoed_date,summary_text_replaced";
const VOTE_COLS = "vote_id,chamber,voted_at,question,description,result,position,yea_total,nay_total,bill_congress,bill_type,bill_number";
const one = (q) => q.then(({ data, error }) => { if (error) throw error; return data; });

async function load(id, n) {
  const [member, summary, votes, bills, stats, medians, amended] = await Promise.all([
    one(db.from("member_directory").select("bioguide_id,name,chamber,state,district,party,start_date,end_date,serving").eq("bioguide_id", id).maybeSingle()),
    fetch(`/data/congress/${n}.json`).then((r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "") ? r.json() : null))
      // The first days of a new Congress, before its first summary file is built.
      .then((d) => d ?? (n === congressOn() ? { laws: [], law: 0, over: false, as_of: new Date().toISOString().slice(0, 10) } : null)),
    one(db.from("member_votes").select(VOTE_COLS).eq("bioguide_id", id).eq("congress", n).or(finalQuestionFilter()).order("voted_at", { ascending: false }).limit(1000)),
    one(db.from("bills").select(BILL_COLS).eq("sponsor_bioguide_id", id).eq("congress", n).order("introduced_date", { ascending: false }).limit(1000)),
    one(db.from("member_vote_stats").select("congress,chamber,roll_calls,missed").eq("bioguide_id", id).eq("congress", n)),
    one(db.from("chamber_vote_medians").select("*").eq("congress", n)),
    loadAmended(), loadConcurrence(),
  ]);
  return { member, summary, stats, medians, made: sponsored(bills), laws: summary ? lawVotes(summary.laws, votes, amended) : [] };
}

function Bars({ rows, label }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="rp-bars cg-bars" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key}><Link className={`rp-bar${r.on ? " on" : ""}`} to={r.to} aria-current={r.on || undefined} preventScrollReset>
          <span className="rp-name">{r.name}</span>
          <span className="rp-track"><span className="rp-fill" style={{ width: `${r.value ? Math.max((100 * r.value) / max, 1) : 0}%`, background: "var(--chart-1)" }} /></span>
          <span className="rp-num">{N(r.value)}</span><span aria-hidden="true">›</span>
        </Link></li>
      ))}
    </ul>
  );
}

function More({ total, shown, onClick }) {
  return total > shown && <button type="button" className="button-secondary no-print" onClick={onClick}>{tr(`Show all ${N(total)}`, `Mostrar ${total === 1 ? "el" : "los"} ${N(total)}`)}</button>;
}

export default function MemberCongress() {
  const { bioguide: id, n: raw } = useParams();
  const n = Number(raw), ord = ordinal(n);
  const [params] = useSearchParams();
  const [s, setS] = useState({ status: "loading" });
  const [allLaws, setAllLaws] = useState(false), [allBills, setAllBills] = useState(false);
  const vote = SIDES[params.get("vote")] ? params.get("vote") : null;
  const step = /^[1-3]$/.test(params.get("step") ?? "") ? Number(params.get("step")) : 0;
  useEffect(() => {
    let live = true;
    setS({ status: "loading" });
    if (!/^[A-Z]\d{6}$/.test(id) || !Number.isInteger(n)) { setS({ status: "missing" }); return undefined; }
    load(id, n).then((d) => live && setS(d.member && d.summary ? { status: "done", ...d } : { status: "missing" }), () => live && setS({ status: "error" }));
    return () => { live = false; };
  }, [id, n]);
  useEffect(() => { setAllLaws(false); }, [vote]);
  useEffect(() => { setAllBills(false); }, [step]);
  const m = s.member;
  useEffect(() => { if (m) document.title = `${m.name}, ${tr(`${ord} Congress`, `${ord} Congreso`)} · Civic Atlas`; }, [m, ord]);
  const laws = (s.laws ?? []).filter((x) => !vote || x.side === vote), shownLaws = allLaws ? laws : laws.slice(0, SHOW);
  const bills = (s.made?.bills ?? []).filter((b) => stepOf(b) >= step), shownBills = allBills ? bills : bills.slice(0, SHOW);
  const plain = usePlainSummaries([...shownLaws.map((x) => ({ congress: n, bill_type: x.law.t, number: x.law.n })), ...shownBills]);

  if (s.status === "loading") return <main className="page"><p>{tr("Loading…", "Cargando…")}</p></main>;
  if (s.status === "error") return <main className="page"><h1>{tr("Couldn't load this right now", "No se pudo cargar en este momento")}</h1><p>{tr("Try again shortly.", "Inténtelo de nuevo en un momento.")} <Link to={memberPath(id)}>{tr("The member's page", "La página del miembro")}</Link></p></main>;
  if (s.status === "missing") return <main className="page"><h1>{tr("Not found", "No encontrado")}</h1><p>{tr("This site's records start with the 118th Congress (2023).", "Los registros de este sitio empiezan con el 118.º Congreso (2023).")} <Link to="/members">{tr("Find a member", "Buscar un miembro")}</Link></p></main>;

  const base = `${memberPath(id)}/congress/${n}`, y = 1787 + 2 * n, over = s.summary.over;
  const count = (k) => s.laws.filter((x) => x.side === k).length, made = s.made;
  const total = s.laws.length, calls = s.stats.reduce((a, r) => a + r.roll_calls, 0), missed = s.stats.reduce((a, r) => a + r.missed, 0);
  const other = [n + 1, n - 1].filter((c) => c >= 118 && c <= congressOn());
  const delegate = ["DC", "PR", "GU", "VI", "AS", "MP"].includes(m.state);
  const med = s.stats.length === 1 && !delegate ? s.medians.find((x) => x.chamber === s.stats[0].chamber)?.median_missed_rate : null;
  const pct = (a) => `${(100 * a).toFixed(1).replace(/\.0$/, "")}%`;
  const link = (k, v) => (v ? `${base}?${k}=${v}#${k === "vote" ? "laws" : "bills"}` : base);
  return (
    <main className="page wide member-congress">
      <header className="mc-head">
        <Portrait size="large" party={m.party} src={`https://unitedstates.github.io/images/congress/225x275/${id}.jpg`} alt={m.name} width="90" height="110" />
        <div>
          <p className="fine"><Link to={memberPath(id)}>{m.name}</Link> <PartyTag p={m} /></p>
          <h1>{tr(`What ${m.name} did in the ${ord} Congress`, `Qué hizo ${m.name} en el ${ord} Congreso`)}</h1>
          <p className="fine">{tr(`Jan 3, ${y}, to Jan 3, ${y + 2}`, `Del 3 de enero de ${y} al 3 de enero de ${y + 2}`)}{!over && <> · {tr(`so far, as of ${date(s.summary.as_of)}`, `hasta ahora, al ${date(s.summary.as_of)}`)}</>}
            {other.map((c) => <span key={c}> · <Link to={`${memberPath(id)}/congress/${c}`}>{tr(`${ordinal(c)} Congress`, `${ordinal(c)} Congreso`)}</Link></span>)}</p>
        </div>
      </header>

      <ul className="mc-facts">
        <li><Link to="#laws"><strong>{total ? N(count("yes")) : "—"}</strong><span>{!total ? (delegate ? tr("Delegates can't vote on passing bills", "Los delegados no pueden votar para aprobar proyectos") : tr("no recorded votes on bills that became law", "sin votos registrados sobre proyectos que se convirtieron en ley")) : tr(`Yes votes on the ${N(total)} laws they had a recorded vote on`, `votos Sí en las ${N(total)} leyes en las que tuvo votación registrada`)}</span></Link></li>
        <li><Link to="#bills"><strong>{N(made.introduced)}</strong><span>{tr(`${made.introduced === 1 ? "bill" : "bills"} introduced; ${N(made.law)} became law`, `${made.introduced === 1 ? "proyecto presentado" : "proyectos presentados"}; ${N(made.law)} ${made.law === 1 ? "se convirtió" : "se convirtieron"} en ley`)}</span></Link></li>
        <li><Link to={memberVotesPath(id, { congress: n, final: 0 })}><strong>{calls ? pct(1 - missed / calls) : "—"}</strong><span>{calls ? tr(`of ${N(calls)} recorded votes ${delegate ? "open to them " : ""}taken part in${med != null ? `; chamber median ${pct(1 - med)}` : ""}`, `de ${N(calls)} votaciones registradas ${delegate ? "abiertas a su cargo " : ""}en las que participó${med != null ? `; mediana de la cámara ${pct(1 - med)}` : ""}`) : tr("no recorded votes in this Congress", "sin votaciones registradas en este Congreso")}</span></Link></li>
      </ul>

      <div className="mc-cols">
        <SectionCard id="laws" title={tr("How they voted on what became law", "Cómo votó sobre lo que se convirtió en ley")}
          sub={tr(`${N(s.summary.law)} laws in all. Most passed without a recorded vote, so there is no list of who was for or against them.`, `${N(s.summary.law)} leyes en total. La mayoría se aprobó sin votación registrada, así que no hay lista de quién estuvo a favor o en contra.`)}>
          {total === 0 ? <Empty>{tr("No recorded vote by this member on a bill that became law in this Congress.", "Este miembro no tiene votos registrados sobre proyectos que se convirtieron en ley en este Congreso.")}</Empty> : <>
            <Bars label={tr("Laws by this member's vote", "Leyes según el voto de este miembro")} rows={Object.keys(SIDES).filter((k) => k !== "present" || count(k)).map((k) => ({ key: k, name: tr(...SIDES[k]), value: count(k), on: vote === k, to: link("vote", vote === k ? null : k) }))} />
            <p className="fine">{vote ? <>{tr(...SIDES[vote])}: {N(laws.length)} · <Link to={base} preventScrollReset>{tr("Show every vote", "Mostrar todos los votos")}</Link></> : tr("Newest law first", "Leyes más recientes primero")}</p>
            {laws.length === 0 ? <Empty>{tr("None.", "Ninguna.")}</Empty> : <ul className="bg-list">
              {shownLaws.map(({ law, vote: v }) => {
                const b = { congress: n, bill_type: law.t, number: law.n };
                return (
                  <li key={`${law.t}${law.n}`} className="bg-row mc-row">
                    <span className="mc-pos"><PositionChip position={v.position} /></span>
                    <span className="mc-what">
                      <Link className="bg-name" lang="en" to={`/bill/${n}/${law.t}/${law.n}`}>{law.name}</Link>
                      {plain.size > 0 && <span className="bg-lead"><PlainLead map={plain} bill={b} /></span>}
                      <TextReplaced bill={{ ...b, summary_text_replaced: law.replaced }} />
                      <span className="bg-meta">{billLabel(b)} · {tr("law", "ley")} {date(law.date)} · <Link to={votePath(v)}>{tr("vote", "votación")} {v.yea_total}–{v.nay_total}, {date(v.voted_at)}</Link></span>
                    </span>
                  </li>
                );
              })}
            </ul>}
            <More total={laws.length} shown={shownLaws.length} onClick={() => setAllLaws(true)} />
          </>}
        </SectionCard>

        <div>
        <SectionCard id="bills" title={tr("What happened to the bills they introduced", "Qué pasó con los proyectos que presentó")}
          sub={made.resolutions > 0 ? tr(`Plus ${N(made.resolutions)} resolution${made.resolutions === 1 ? "" : "s"}, which can't become law.`, `Además de ${N(made.resolutions)} resoluci${made.resolutions === 1 ? "ón, que no puede" : "ones, que no pueden"} convertirse en ley.`) : undefined}>
          {made.introduced === 0 ? <Empty>{tr("No bills introduced as the sponsor in this Congress.", "No presentó proyectos como patrocinador en este Congreso.")}</Empty> : <>
            <Bars label={tr("Bills by the furthest step reached", "Proyectos por el paso más avanzado")} rows={[
              { key: 0, name: tr("Introduced", "Presentados"), value: made.introduced }, { key: 1, name: tr("Passed at least one chamber", "Aprobados por al menos una cámara"), value: made.one },
              { key: 2, name: tr("Passed both chambers", "Aprobados por ambas cámaras"), value: made.both }, { key: 3, name: tr("Became law", "Se convirtieron en ley"), value: made.law }].map((r) => ({ ...r, on: r.key > 0 && step === r.key, to: link("step", step === r.key ? null : r.key) }))} />
            <p className="fine">{step ? <Link to={base} preventScrollReset>{tr("Show every bill", "Mostrar todos los proyectos")}</Link> : tr("Furthest along first", "Primero los que más avanzaron")}{" · "}{tr("A bill folded into a larger law counts as not enacted.", "Un proyecto incorporado a una ley más grande cuenta como no promulgado.")}</p>
            {bills.length === 0 ? <Empty>{tr("None.", "Ninguno.")}</Empty> : <ul className="bg-list">
              {shownBills.map((b) => (
                <li key={`${b.bill_type}${b.number}`} className="bg-row">
                  <Link className="bg-name" lang="en" to={`/bill/${n}/${b.bill_type}/${b.number}`}>{billName(b)}</Link>
                  {plain.size > 0 && <span className="bg-lead"><PlainLead map={plain} bill={b} /></span>}
                  <TextReplaced bill={b} />
                  <span className="bg-meta">{billLabel(b)} · {b.vetoed_date && !b.became_law_date ? tr("Vetoed", "Vetado") : tr(...STEPS[stepOf(b)])} · {tr("introduced", "presentado el")} {date(b.introduced_date)}</span>
                </li>
              ))}
            </ul>}
            <More total={bills.length} shown={shownBills.length} onClick={() => setAllBills(true)} />
          </>}
        </SectionCard>
      <SectionCard title={tr("More of this record", "Más de este registro")}>
        <ul className="mc-more">
          <li><Link to={memberVotesPath(id, { congress: n })}>{tr("Every final vote, including bills that failed", "Todos los votos finales, incluidos proyectos rechazados")}</Link></li>
          <li><Link to={memberVotesPath(id, { congress: n, filter: "split" })}>{tr("Votes where they differed from most of their party", "Votos en los que difirió de la mayoría de su partido")}</Link></li>
          <li><Link to={`/congress/${n}`}>{tr(`What the whole ${ord} Congress did`, `Qué hizo todo el ${ord} Congreso`)}</Link></li>
          <li><Link to={memberPath(id)}>{tr("Contact, committees and campaign money", "Contacto, comités y dinero de campaña")}</Link></li>
        </ul>
        <button type="button" className="button-secondary no-print" onClick={() => window.print()}>{tr("Print or save this page", "Imprimir o guardar esta página")}</button>
      </SectionCard>
        </div>
      </div>

      <p className="fine sources">{tr("Sources: ", "Fuentes: ")}<a href="https://clerk.house.gov/Votes" rel="noopener">{tr("House Clerk", "Secretaría de la Cámara")}</a>, <a href="https://www.senate.gov/legislative/votes_new.htm" rel="noopener">Senate.gov</a>, <a href="https://www.govinfo.gov/bulkdata/BILLSTATUS" rel="noopener">GovInfo</a>. <Link to="/methods#member-congress">{tr("How this is counted", "Cómo se cuenta")}</Link></p>
    </main>
  );
}
