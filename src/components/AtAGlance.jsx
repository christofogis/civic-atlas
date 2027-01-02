import { Explain } from "./Explain.jsx";
import { ordinal, money, date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import SectionCard, { Stat, Stats } from "./SectionCard.jsx";
import { Link } from "react-router-dom";
import { memberVotesPath } from "../lib/paths.js";
import { seeDifferedText, shareText } from "../lib/partySplit.js";
import { useStaticJson } from "../lib/useStaticJson.js";
import { serviceDays, yearsMonths } from "../../lib/memberMedians.js";
import { pickCampaign, campaignFigures } from "../../lib/moneyCompare.js";

const MIN_SPLIT_VOTES = 20;
const pct = shareText;
const rate = (x) => `${Math.round(100 * x)}%`;
const share = (x) => (x == null ? "—" : x > 0 && x < 0.005 ? tr("under 1%", "menos de 1%") : rate(x));
const count = (x) => (x == null ? "—" : (Math.round(x * 10) / 10).toLocaleString());
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const span = (d) => {
  const { years: y, months: m } = yearsMonths(d);
  // Spanish spells the units out: "5 a 11 m" reads as "5 to 11 m", because "a" is also the word for "to".
  return tr(`${y} yr ${m} mo`, spanLong(d));
};
// The same, for a tile: the numbers large, the units small.
const spanTile = (d) => {
  const { years: y, months: m } = yearsMonths(d);
  return <>{y}<small>{tr(" yr ", y === 1 ? " año " : " años ")}</small>{m}<small>{tr(" mo", m === 1 ? " mes" : " meses")}</small></>;
};
const spanLong = (d) => {
  const { years: y, months: m } = yearsMonths(d);
  return tr(`${y} year${y === 1 ? "" : "s"}, ${m} month${m === 1 ? "" : "s"}`, `${y} año${y === 1 ? "" : "s"} y ${m} mes${m === 1 ? "" : "es"}`);
};

// The top of a member page: the record's headline figures, each with the median member of the same
// chamber under it. Every figure is filled in by code from the records below, in the same words for
// every member; a figure is left out only when there's no record for it. Medians come from small
// files built from the database (public/data/member-medians.json, public/data/money/congress-medians.json);
// when a file is missing the figure is shown without its comparison. Nothing here is written by AI.
export default function AtAGlance({ terms, chamber, voteStats, medians, billStats, laws, finance, bySize, tradeSummary, delegate, note, bioguide, committees = null }) {
  const mm = useStaticJson("/data/member-medians.json");
  const money = useStaticJson("/data/money/congress-medians.json");
  const compare = !delegate;
  const median = chamber === "senate" ? tr("Senate median", "Mediana del Senado") : tr("House median", "Mediana de la Cámara");
  const vs = (text) => (compare && text != null ? `${median} ${text}` : null);
  const head = [];   // the four headline tiles
  const tiles = [];  // everything else, under "More numbers"
  const after = [];
  const med = (text) => (compare && text != null ? `${median}: ${text}` : null);

  // Time in Congress: every term, either chamber, to today.
  const first = terms.length ? terms.reduce((a, t) => (t.start_date < a ? t.start_date : a), terms[0].start_date) : null;
  if (first) {
    const d = serviceDays(terms, today());
    const svc = mm?.serving?.[chamber]?.service_days;
    head.push(<Tile key="time" q={tr("Time in Congress", "Tiempo en el Congreso")} n={<>{spanTile(d)}<span className="visually-hidden"> ({spanLong(d)})</span></>} vs={med(svc != null ? span(svc) : null)}
      what={tr("How long this member has served in Congress, in either chamber.", "Cuánto tiempo ha servido este miembro en el Congreso, en cualquiera de las cámaras.")} />);
    const here = terms.filter((t) => t.chamber === chamber);
    const since = here.length ? here.reduce((a, t) => (t.start_date < a ? t.start_date : a), here[0].start_date) : null;
    after.push(<li key="took">{tr("Took office", "Asumió el cargo")} <strong>{date(first)}</strong></li>);
    if (since && since !== first) after.push(<li key="since">{chamber === "senate" ? tr("In the Senate since", "En el Senado desde") : tr("In the House since", "En la Cámara desde")} <strong>{date(since)}</strong></li>);
  }

  const s = voteStats[0];
  if (s && s.roll_calls > 0) {
    const med_ = medians.find((x) => x.congress === s.congress && x.chamber === s.chamber);
    head.push(<Tile key="voted" q={<>{tr("Votes cast, ", "Votos emitidos, ")}{ordinal(s.congress)} {tr("Congress", "Congreso")}</>} n={<>{(s.roll_calls - s.missed).toLocaleString()} {tr("of", "de")} {s.roll_calls.toLocaleString()}</>}
      vs={med(med_ ? tr(`${Math.round((1 - med_.median_missed_rate) * s.roll_calls).toLocaleString()} of ${s.roll_calls.toLocaleString()}`, `${Math.round((1 - med_.median_missed_rate) * s.roll_calls).toLocaleString()} de ${s.roll_calls.toLocaleString()}`) : null)}
      what={<>{tr("The ", "Las ")}<Explain id="roll-call">{tr("roll calls", "votaciones nominales")}</Explain>{tr(" this member took part in, out of all that were held.", " en que participó este miembro, de todas las que hubo.")}</>} />);
    if (s.party_split_votes >= MIN_SPLIT_VOTES && ["Democrat", "Republican"].includes(s.scoring_party)) {
      const side = s.scoring_party === "Democrat" ? tr("Democratic", "demócrata") : tr("Republican", "republicano");
      tiles.push(<Stat key="split" n={pct(s.with_party, s.party_split_votes)}
        label={<>{tr(`with the ${side} side when most Democrats and most Republicans voted opposite ways (`, `con el lado ${side} cuando la mayoría de los demócratas y la mayoría de los republicanos votaron en sentidos opuestos (`)}<Explain id="party-split">{tr("what counts", "qué cuenta")}</Explain>)</>}
        note={vs(med_ ? rate(med_.median_party_line_rate) : null)} />);
      if (bioguide && s.with_party < s.party_split_votes) after.push(<li key="split"><Link to={memberVotesPath(bioguide, { filter: "split", congress: s.congress })}>{tr(seeDifferedText(s.with_party, s.party_split_votes, "en"), seeDifferedText(s.with_party, s.party_split_votes, "es"))}</Link></li>);
    }
  }

  const congress = billStats[0]?.congress;
  if (congress) {
    const sponsored = billStats.filter((b) => b.congress === congress).reduce((n, b) => n + b.sponsored, 0);
    const enacted = laws.filter((l) => l.congress === congress).length;
    const bm = mm?.bills?.find((b) => b.congress === congress && b.chamber === chamber);
    head.push(<Tile key="bills" q={tr(`Bills, ${ordinal(congress)} Congress`, `Proyectos de ley, ${ordinal(congress)} Congreso`)}
      n={<>{sponsored.toLocaleString()} <small>{tr("introduced", "presentados")}</small> · {enacted.toLocaleString()} <small>{tr("became law", "se hicieron ley")}</small></>}
      vs={med(bm ? `${count(bm.introduced)} ${tr("introduced", "presentados")} · ${count(bm.became_law)} ${tr("became law", "se hicieron ley")}` : null)}
      what={tr("Bills and resolutions this member introduced as the sponsor, and how many of them became law.", "Proyectos y resoluciones que este miembro presentó como patrocinador, y cuántos se hicieron ley.")} />);
  }

  if (committees != null) {
    head.push(<Tile key="committees" q={tr("Committees", "Comités")} n={<>{committees.toLocaleString()}</>} href="#committees"
      what={tr("Full committees this member serves on now. Committees are small groups of members who work on bills first.", "Comités completos en los que sirve este miembro ahora. Los comités son grupos pequeños de miembros que trabajan primero los proyectos.")} />);
  }

  // Money: the cycle on /money (the latest whose election has passed), the campaign for the member's
  // chamber, so the figure and its median measure the same thing. Without that file, the latest cycle.
  const cycle = money?.cycle;
  const f = cycle ? pickCampaign(finance.filter((x) => x.cycle === cycle), chamber).main : finance.find((x) => Number(x.receipts) > 0);
  if (f && Number(f.receipts) > 0) {
    const g = campaignFigures({ f, bySize: bySize.filter((r) => r.cycle === f.cycle && (!r.fec_candidate_id || r.fec_candidate_id === f.fec_candidate_id)), byState: [], outside: [], home: null, hasLoans: false });
    const mmed = cycle ? money.medians?.[chamber] : null;
    tiles.push(<Stat key="raised" n={money_(Number(f.receipts))} label={tr(`raised, ${f.cycle - 1}–${f.cycle} election cycle`, `recaudado, ciclo electoral ${f.cycle - 1}–${f.cycle}`)} note={vs(mmed?.receipts != null ? money_(mmed.receipts) : null)} />);
    if (g.smallShare != null) tiles.push(<Stat key="small" n={share(g.smallShare)} label={<>{tr("of it in gifts ", "de ello en donaciones ")}<Explain id="small-dollar">{tr("of $200 or less", "de $200 o menos")}</Explain></>} note={vs(mmed?.smallShare != null ? share(mmed.smallShare) : null)} />);
    if (f.coverage_end_date) after.push(<li key="through">{tr("Campaign reports through", "Informes de campaña hasta el")} {date(f.coverage_end_date)}</li>);
  }

  tiles.push(<Stat key="trades" n={(tradeSummary?.trades ?? 0).toLocaleString()}
    label={<>{tr("stock transactions ", "transacciones de acciones ")}<Explain id="ptr">{tr("reported", "informadas")}</Explain>{tr(" since 2023", " desde 2023")}{tradeSummary && tr(`, in ${tradeSummary.filings} report${tradeSummary.filings === 1 ? "" : "s"}`, `, en ${tradeSummary.filings} informe${tradeSummary.filings === 1 ? "" : "s"}`)}</>}
    note={vs(mm?.serving?.[chamber] ? count(mm.serving[chamber].trades_since_2025) : null)} />);

  return (
    <SectionCard className="glance" title={tr("At a glance", "En resumen")}>
      <div className="stats stats-head">{head}</div>
      {(tiles.length > 0 || after.length > 0) && (
        <details className="more-numbers">
          <summary>{tr("More numbers", "Más cifras")}</summary>
          <Stats>{tiles}</Stats>
          {after.length > 0 && <ul className="glance-facts">{after}</ul>}
        </details>
      )}
      <p className="fine">
        {note ?? tr("Filled in from the records below, in the same words for every member. ", "Redactado a partir de los registros de abajo, con las mismas palabras para cada miembro. ")}
        {compare
          ? <>{tr("A median is the middle value among voting members of the same chamber. ", "La mediana es el valor del medio entre los miembros con voto de la misma cámara. ")}<Link to="/methods#medians">{tr("How medians are figured", "Cómo se calculan las medianas")}</Link>.</>
          : tr("Delegates and the Resident Commissioner aren't compared with the chamber.", "Los delegados y el Comisionado Residente no se comparan con la cámara.")}
      </p>
    </SectionCard>
  );
}

// A headline tile: what it is, the figure with its chamber median on the same line at the same size,
// and one plain line on what it measures.
function Tile({ q, n, vs, what, href }) {
  const body = <><span className="stat-q">{q}</span><p className="stat-line"><strong>{n}</strong></p>{vs && <span className="stat-med">{vs}</span>}<span className="stat-what">{what}</span></>;
  return href ? <a className="stat stat-head-tile stat-link" href={href}>{body}</a> : <div className="stat stat-head-tile">{body}</div>;
}

// Dollars in short form for a tile: $2.0M, $850K.
function money_(v) {
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e4) return `$${Math.round(v / 1e3)}K`;
  return money(v);
}
