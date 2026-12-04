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
  return tr(`${y} yr ${m} mo`, `${y} a ${m} m`);
};
// The same, for a tile: the numbers large, the units small.
const spanTile = (d) => {
  const { years: y, months: m } = yearsMonths(d);
  return <>{y}<small>{tr(" yr ", " a ")}</small>{m}<small>{tr(" mo", " m")}</small></>;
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
export default function AtAGlance({ terms, chamber, voteStats, medians, billStats, laws, finance, bySize, tradeSummary, delegate, note, bioguide }) {
  const mm = useStaticJson("/data/member-medians.json");
  const money = useStaticJson("/data/money/congress-medians.json");
  const compare = !delegate;
  const median = chamber === "senate" ? tr("Senate median", "Mediana del Senado") : tr("House median", "Mediana de la Cámara");
  const vs = (text) => (compare && text != null ? `${median} ${text}` : null);
  const tiles = [];
  const after = [];

  // Time in Congress: every term, either chamber, to today.
  const first = terms.length ? terms.reduce((a, t) => (t.start_date < a ? t.start_date : a), terms[0].start_date) : null;
  if (first) {
    const d = serviceDays(terms, today());
    const svc = mm?.serving?.[chamber]?.service_days;
    tiles.push(<Stat key="time" n={spanTile(d)} label={<>{tr("in Congress", "en el Congreso")}<span className="visually-hidden"> ({spanLong(d)})</span></>} note={vs(svc != null ? span(svc) : null)} />);
    const here = terms.filter((t) => t.chamber === chamber);
    const since = here.length ? here.reduce((a, t) => (t.start_date < a ? t.start_date : a), here[0].start_date) : null;
    after.push(<li key="took">{tr("Took office", "Asumió el cargo")} <strong>{date(first)}</strong></li>);
    if (since && since !== first) after.push(<li key="since">{chamber === "senate" ? tr("In the Senate since", "En el Senado desde") : tr("In the House since", "En la Cámara desde")} <strong>{date(since)}</strong></li>);
  }

  const s = voteStats[0];
  if (s && s.roll_calls > 0) {
    const med = medians.find((x) => x.congress === s.congress && x.chamber === s.chamber);
    tiles.push(<Stat key="voted" n={pct(s.roll_calls - s.missed, s.roll_calls)}
      label={<>{tr(`of `, `de las `)}<Explain id="roll-call">{tr("roll calls", "votaciones nominales")}</Explain>{tr(` voted on, ${ordinal(s.congress)} Congress`, ` con voto, ${ordinal(s.congress)} Congreso`)}</>}
      note={vs(med ? rate(1 - med.median_missed_rate) : null)} />);
    if (s.party_split_votes >= MIN_SPLIT_VOTES && ["Democrat", "Republican"].includes(s.scoring_party)) {
      const side = s.scoring_party === "Democrat" ? tr("Democratic", "demócrata") : tr("Republican", "republicano");
      tiles.push(<Stat key="split" n={pct(s.with_party, s.party_split_votes)}
        label={<>{tr(`with the ${side} side on `, `con el lado ${side} en `)}<Explain id="party-split">{tr("party-split votes", "votaciones divididas por partido")}</Explain></>}
        note={vs(med ? rate(med.median_party_line_rate) : null)} />);
      if (bioguide && s.with_party < s.party_split_votes) after.push(<li key="split"><Link to={memberVotesPath(bioguide, { filter: "split", congress: s.congress })}>{tr(seeDifferedText(s.with_party, s.party_split_votes, "en"), seeDifferedText(s.with_party, s.party_split_votes, "es"))}</Link></li>);
    }
  }

  const congress = billStats[0]?.congress;
  if (congress) {
    const sponsored = billStats.filter((b) => b.congress === congress).reduce((n, b) => n + b.sponsored, 0);
    const enacted = laws.filter((l) => l.congress === congress).length;
    const bm = mm?.bills?.find((b) => b.congress === congress && b.chamber === chamber);
    tiles.push(<Stat key="bills" n={sponsored.toLocaleString()} label={tr(`bills and resolutions introduced, ${ordinal(congress)} Congress`, `proyectos y resoluciones presentados, ${ordinal(congress)} Congreso`)} note={vs(bm ? count(bm.introduced) : null)} />);
    tiles.push(<Stat key="laws" n={enacted.toLocaleString()} label={tr(`became law, ${ordinal(congress)} Congress`, `se convirtieron en ley, ${ordinal(congress)} Congreso`)} note={vs(bm ? count(bm.became_law) : null)} />);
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
    label={<>{tr("stock transactions ", "transacciones de acciones ")}<Explain id="ptr">{tr("reported", "informadas")}</Explain>{tr(" since 2025", " desde 2025")}{tradeSummary && tr(`, in ${tradeSummary.filings} report${tradeSummary.filings === 1 ? "" : "s"}`, `, en ${tradeSummary.filings} informe${tradeSummary.filings === 1 ? "" : "s"}`)}</>}
    note={vs(mm?.serving?.[chamber] ? count(mm.serving[chamber].trades_since_2025) : null)} />);

  return (
    <SectionCard className="glance" title={tr("At a glance", "En resumen")}>
      <Stats>{tiles}</Stats>
      {after.length > 0 && <ul className="glance-facts">{after}</ul>}
      <p className="fine">
        {note ?? tr("Filled in from the records below, in the same words for every member. ", "Redactado a partir de los registros de abajo, con las mismas palabras para cada miembro. ")}
        {compare
          ? <>{tr("Each figure's median is the middle value among voting members of the same chamber. ", "La mediana de cada cifra es el valor del medio entre los miembros con voto de la misma cámara. ")}<Link to="/methods#medians">{tr("How medians are figured", "Cómo se calculan las medianas")}</Link>.</>
          : tr("Delegates and the Resident Commissioner aren't compared with the chamber.", "Los delegados y el Comisionado Residente no se comparan con la cámara.")}
      </p>
    </SectionCard>
  );
}

// Dollars in short form for a tile: $2.0M, $850K.
function money_(v) {
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e4) return `$${Math.round(v / 1e3)}K`;
  return money(v);
}
