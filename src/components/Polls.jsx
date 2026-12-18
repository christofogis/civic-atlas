import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { tr } from "../lib/lang.js";
import { dateRange } from "../lib/format.js";
import { Empty } from "./SectionCard.jsx";
import { groupsOf, latestPerPollster, pollsterNamer } from "../../lib/polls.js";

// Approval polls (public/data/polls.json). Each qualifying pollster's latest result in the last 12
// months is shown on its own, side by side, with its dates, sample, margin, question and a link to
// the pollster's release. Never averaged or combined; ordered by pollster name, never by number.
// The same block, with the same wording, for every official (CLAUDE.md, "Approval polls").

let cache = null;
export function usePolls() {
  const [data, setData] = useState(cache);
  useEffect(() => {
    if (cache) return;
    let on = true;
    fetch("/data/polls.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { cache = d; if (on) setData(d); }).catch(() => on && setData(false));
    return () => { on = false; };
  }, []);
  return data;
}

// Today in Washington, YYYY-MM-DD: results drop off the day after their 12 months are up.
export const todayEastern = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());

const POP = {
  adults: ["adults", "adultos"],
  "registered voters": ["registered voters", "votantes inscritos"],
  "likely voters": ["likely voters", "votantes probables"],
};
export const population = (p) => tr(...(POP[p] ?? [p, p]));
const pct = (n) => `${n}%`;
const num = (n) => n.toLocaleString(tr("en-US", "es-US"));

// The results for one official, as of today.
export function useOfficialPolls(official) {
  const data = usePolls();
  if (!data) return { data, results: [] };
  return { data, results: latestPerPollster(data.results, official, todayEastern(), pollsterNamer(data)) };
}

// Sample and margin exactly as the pollster printed them: "not stated" when the release has none.
// A margin may carry the pollster's own term (e.g. "credibility interval").
export const sampleText = (g) => (g.sample_size == null ? null : num(g.sample_size));
export const marginText = (g) => (g.margin == null
  ? tr("margin not stated", "margen no indicado")
  : g.margin_note ? tr(`±${g.margin} points (${g.margin_note})`, `±${g.margin} puntos (${g.margin_note}, en inglés)`)
    : tr(`margin of error ±${g.margin} points`, `margen de error ±${g.margin} puntos`));
export const groupText = (g) => `${g.sample_size == null ? `${population(g.population)}, ${tr("sample not stated", "muestra no indicada")}` : `${sampleText(g)} ${population(g.population)}`} · ${marginText(g)}`;

// Approve and disapprove as one bar: approve from the left, disapprove from the right, the rest
// (unsure, no answer) in grey between. Colors are neutral (teal and amber), never party colors.
export function PollBar({ g, label }) {
  const rest = Math.max(0, 100 - g.approve - g.disapprove);
  return (
    <div className="poll-bar-wrap">
      {label && <span className="poll-bar-label">{label}</span>}
      <div className="poll-bar" role="img" aria-label={tr(`${g.approve}% approve, ${g.disapprove}% disapprove`, `${g.approve}% aprueba, ${g.disapprove}% desaprueba`)}>
        <span className="pb-approve" style={{ width: `${g.approve}%` }} />
        <span className="pb-rest" style={{ width: `${rest}%` }} />
        <span className="pb-disapprove" style={{ width: `${g.disapprove}%` }} />
      </div>
      <p className="poll-figures">
        <span className="pf-approve"><strong>{pct(g.approve)}</strong> {tr("approve", "aprueba")}</span>
        <span className="pf-disapprove"><strong>{pct(g.disapprove)}</strong> {tr("disapprove", "desaprueba")}</span>
      </p>
    </div>
  );
}

// One result: pollster and dates, then every group the release reports (adults, registered voters,
// likely voters) as a bar with approve and disapprove as published and its own sample and margin;
// how the poll was done (sponsor, mode, question) one tap deeper; then the release.
export function PollCard({ r, name }) {
  return (
    <li className="poll-card">
      <h4 className="poll-pollster">{name}</h4>
      <p className="fine poll-meta">{dateRange(r.fieldwork_start, r.fieldwork_end)}</p>
      {groupsOf(r).map((g) => (
        <div key={g.population} className="poll-group">
          <PollBar g={g} />
          <p className="fine poll-meta">{groupText(g)}</p>
        </div>
      ))}
      <details className="poll-how">
        <summary className="fine">{tr("How this poll was done", "Cómo se hizo esta encuesta")}</summary>
        {(r.sponsor || r.mode) && (
          <p className="fine poll-meta">
            {r.sponsor && <>{tr("Sponsor", "Patrocinador")}: {r.sponsor}</>}{r.sponsor && r.mode && " · "}
            {r.mode && <>{tr("Mode, as published", "Modo, tal como se publicó, en inglés")}: {r.mode}</>}
          </p>
        )}
        {r.note && <p className="fine poll-meta">{tr("Note", "Nota (en inglés)")}: {r.note}</p>}
        <p className="fine poll-question">{r.question
          ? <>{tr("Question as published", "Pregunta tal como se publicó, en inglés")}: “{r.question}”</>
          : tr("Question wording not published", "Redacción de la pregunta no publicada")}</p>
      </details>
      <p className="fine"><a href={r.url} rel="noopener">{tr(`${name}'s release`, `Publicación de ${name}`)}</a>
        {(r.extra_links ?? []).map((l) => <span key={l.url}> · <a href={l.url} rel="noopener">{tr(l.label_en, l.label_es)}</a></span>)}</p>
    </li>
  );
}

// Every pollster's latest result on one scale, one row each, by pollster name (never by number).
// Not an average: each bar is one poll, and the cards below give its details.
export function PollGlance({ results, data }) {
  const name = pollsterNamer(data);
  const rows = results.flatMap((r) => groupsOf(r).map((g) => ({ r, g })));
  if (rows.length < 2) return null;
  return (
    <figure className="poll-glance">
      <figcaption className="fine">{tr("Each pollster's latest result, one bar per poll. Not averaged.", "El resultado más reciente de cada encuestadora, una barra por encuesta. Sin promediar.")}
        {" "}<span className="pg-key"><i className="pb-approve" /> {tr("approve", "aprueba")} <i className="pb-rest" /> {tr("neither or unsure", "ninguna o no sabe")} <i className="pb-disapprove" /> {tr("disapprove", "desaprueba")}</span></figcaption>
      <ul>
        {rows.map(({ r, g }) => (
          <li key={`${r.pollster}-${g.population}`}>
            <PollBar g={g} label={<>{name(r.pollster)} <span className="fine">· {population(g.population)} · {dateRange(r.fieldwork_start, r.fieldwork_end)}</span></>} />
          </li>
        ))}
      </ul>
    </figure>
  );
}

export function PollCards({ results, data }) {
  const name = pollsterNamer(data);
  return <ul className="poll-cards">{results.map((r) => <PollCard key={`${r.pollster}-${r.fieldwork_end}`} r={r} name={name(r.pollster)} />)}</ul>;
}

// The fixed line under every polling block: what polls measure, and the rule.
export function PollNote() {
  return (
    <p className="fine poll-note">
      {tr("Polls measure opinion at the time of the survey, not the official's record. Results differ by pollster and method, so each is shown on its own and never averaged. ",
        "Las encuestas miden la opinión en el momento de la encuesta, no el historial del funcionario. Los resultados varían según la encuestadora y el método, así que cada uno se muestra por separado y nunca se promedian. ")}
      <Link to="/approval">{tr("All approval polls", "Todas las encuestas de aprobación")}</Link> · <Link to="/methods#polls">{tr("Which polls are shown", "Qué encuestas se muestran")}</Link>
    </p>
  );
}

// The polling block for one official: their results, or the same "none" sentence for everyone.
// `none` is the sentence to use when there's no result (it names the kind of official).
export function PollBlock({ official, none, note = true, glance = false }) {
  const { data, results } = useOfficialPolls(official);
  if (data === null) return <p className="fine">{tr("Loading…", "Cargando…")}</p>;
  if (data === false) return <p className="notice">{tr("Approval polls aren't available right now.", "Las encuestas de aprobación no están disponibles en este momento.")}</p>;
  return (
    <>
      {results.length ? <>{glance && <PollGlance results={results} data={data} />}<PollCards results={results} data={data} /></> : <Empty>{none}</Empty>}
      {note && <PollNote />}
    </>
  );
}

// A member page's "Public opinion polls" topic: one self-contained fold, the same for every member,
// placed with the other topics about the member and never beside a vote. It keeps its own open
// state so the page around it doesn't need to know it's there.
export function MemberPolls({ bioguide }) {
  const [open, setOpen] = useState(() => typeof window !== "undefined" && window.location.hash === "#polls");
  const { data, results } = useOfficialPolls(bioguide);
  const summary = data == null ? tr("Approval polls from qualifying pollsters", "Encuestas de aprobación de encuestadoras que cumplen la regla")
    : results.length ? tr(`${results.length} qualifying poll${results.length === 1 ? "" : "s"} in the last 12 months`, `${results.length} encuesta${results.length === 1 ? "" : "s"} que cumple${results.length === 1 ? "" : "n"} la regla en los últimos 12 meses`)
    : tr("No qualifying poll in the last 12 months", "Ninguna encuesta que cumpla la regla en los últimos 12 meses");
  return (
    <details className="fold" id="polls" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <h2>{tr("Public opinion polls", "Encuestas de opinión pública")}</h2>
        <span className="fold-summary">{summary}</span>
      </summary>
      {open && <div className="fold-body">
        <PollBlock official={bioguide} none={tr("No qualifying public poll of this member's approval in the last 12 months.", "No hay ninguna encuesta pública que cumpla la regla sobre la aprobación de este miembro en los últimos 12 meses.")} />
      </div>}
    </details>
  );
}

// One line for a leader's card on /leadership: each pollster's latest approve/disapprove, or the
// same "none" line for everyone, with a link to the member's full polling block.
export function PollLine({ bioguide }) {
  const { data, results } = useOfficialPolls(bioguide);
  if (!data) return null;
  const name = pollsterNamer(data);
  return (
    <p className="fine poll-line">
      {tr("Approval polls", "Encuestas de aprobación")}:{" "}
      {results.length
        ? results.map((r, i) => <span key={r.pollster}>{i ? "; " : ""}{name(r.pollster)}, {dateRange(r.fieldwork_start, r.fieldwork_end)}: {groupsOf(r).map((g, j) => <span key={g.population}>{j ? ", " : ""}{tr(`${g.approve}% approve, ${g.disapprove}% disapprove`, `${g.approve}% aprueba, ${g.disapprove}% desaprueba`)} ({population(g.population)})</span>)}</span>)
        : tr("none qualifying in the last 12 months", "ninguna que cumpla la regla en los últimos 12 meses")}
      {" "}<Link to={`/member/${bioguide}#polls`}>{tr("Details", "Detalles")}</Link>
    </p>
  );
}

// Gallup's Congress job approval since 1974: approve and disapprove as two lines over time, a
// legend, a readout for the point under the pointer, and the full table below for exact numbers.
function useNarrow() {
  const q = "(max-width: 640px)";
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setNarrow(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return narrow;
}

export function TrendChart({ series }) {
  const [hover, setHover] = useState(null);
  const narrow = useNarrow();
  const pts = series.points;
  // On a phone the drawing is narrower, so its labels stay readable at the screen's width.
  const W = narrow ? 360 : 640, H = narrow ? 220 : 260, L = 44, R = 10, Tp = 10, Bt = 24;
  const t = (d) => Date.parse(`${d}T12:00:00Z`);
  const t0 = t(pts[0].end), t1 = t(pts.at(-1).end);
  const x = (p) => L + ((t(p.end) - t0) / (t1 - t0)) * (W - L - R);
  const y = (v) => Tp + (H - Tp - Bt) * (1 - v / 100);
  const line = (k) => pts.map((p, i) => `${i ? "L" : "M"}${x(p).toFixed(1)},${y(p[k]).toFixed(1)}`).join("");
  const firstYear = Number(pts[0].end.slice(0, 4)), lastYear = Number(pts.at(-1).end.slice(0, 4));
  const ticks = [];
  const step = narrow ? 20 : 10;
  for (let yr = Math.ceil(firstYear / step) * step; yr <= lastYear; yr += step) ticks.push(yr);
  const h = hover != null ? pts[hover] : null;
  const A = "var(--chart-1)", D = "var(--chart-2)";
  return (
    <div className="trend poll-trend">
      <svg viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label={tr(`Gallup: share of adults who approve and disapprove of the way Congress is handling its job, ${firstYear} to ${lastYear}. The table below has every reading.`,
          `Gallup: porcentaje de adultos que aprueba y desaprueba cómo el Congreso hace su trabajo, de ${firstYear} a ${lastYear}. La tabla de abajo tiene cada medición.`)}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          let best = 0;
          pts.forEach((p, i) => { if (Math.abs(x(p) - px) < Math.abs(x(pts[best]) - px)) best = i; });
          setHover(best);
        }}>
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--border)" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" className="axis">{v}%</text>
          </g>
        ))}
        {ticks.map((yr) => {
          const xx = x({ end: `${yr}-01-01` });
          return <text key={yr} x={xx} y={H - 6} textAnchor="middle" className="axis">{yr}</text>;
        })}
        {h && <line x1={x(h)} x2={x(h)} y1={Tp} y2={H - Bt} stroke="var(--border-strong)" />}
        <path d={line("disapprove")} fill="none" style={{ stroke: D }} strokeWidth="1.75" />
        <path d={line("approve")} fill="none" style={{ stroke: A }} strokeWidth="1.75" />
        {h && [["approve", A], ["disapprove", D]].map(([k, c]) => (
          <circle key={k} cx={x(h)} cy={y(h[k])} r="4" style={{ fill: c, stroke: "var(--bg)" }} strokeWidth="2" />
        ))}
      </svg>
      <p className="legend fine">
        <span className="swatch" style={{ background: A }} /> {tr("Approve", "Aprueba")}
        <span className="swatch" style={{ background: D }} /> {tr("Disapprove", "Desaprueba")}
      </p>
      <p className="trend-tip fine" aria-live="polite">
        {h ? tr(`${h.label}: ${h.approve}% approve, ${h.disapprove}% disapprove, ${h.no_opinion}% no opinion`,
          `${h.label}: ${h.approve}% aprueba, ${h.disapprove}% desaprueba, ${h.no_opinion}% sin opinión`)
          : tr("Point at the chart to read a survey's figures.", "Señale la gráfica para leer las cifras de una encuesta.")}
      </p>
    </div>
  );
}
