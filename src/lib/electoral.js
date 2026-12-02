// Electoral College page (/electoral-college): view and shading options in the URL, people per electoral
// vote, and its steps for map shading. Plain JS so tests can import it. Data: public/data/electoral.json.
// Colors live in styles.css (--dens-0 … --dens-5, the map page's single-hue ramp, light and dark).

export const VIEWS = ["geo", "sized"];        // geographic; sized by electoral votes (one hexagon per vote)
export const SHADES = ["none", "people", "results"];   // no shading; people per electoral vote; presidential results
export const RESULT_YEARS = [2024, 2020, 2016];
export const DOT_COLORS = ["none", "winner"];          // county dots: neutral (default) or by winner

// ?view=sized&shade=results&year=2020&dots=winner. Defaults (geographic, no shading, latest year, neutral dots)
// are left out of the URL.
export function readParams(params) {
  const view = VIEWS.includes(params.get("view")) ? params.get("view") : "geo";
  const shade = SHADES.includes(params.get("shade")) ? params.get("shade") : "none";
  const y = Number(params.get("year"));
  const year = RESULT_YEARS.includes(y) ? y : RESULT_YEARS[0];
  const dots = DOT_COLORS.includes(params.get("dots")) ? params.get("dots") : "none";
  const margin = params.get("margin") === "1";
  return { view, shade, year, dots, margin };
}
export function writeParams(params, { view, shade, year, dots, margin }) {
  const next = new URLSearchParams(params);
  if (view && view !== "geo") next.set("view", view); else next.delete("view");
  if (shade && shade !== "none") next.set("shade", shade); else next.delete("shade");
  if (year && year !== RESULT_YEARS[0]) next.set("year", String(year)); else next.delete("year");
  if (dots && dots !== "none") next.set("dots", dots); else next.delete("dots");
  if (margin) next.set("margin", "1"); else next.delete("margin");
  return next;
}

// Results shading: the winner's party (D or R; anyone else "O") and the margin between the two leading
// candidates in points, in four steps per side, lighter for closer results. The letter is always printed
// with the color.
export const MARGIN_BREAKS = [5, 10, 20];
export const marginStep = (m) => (Number.isFinite(m) && m >= 0 ? MARGIN_BREAKS.filter((b) => m >= b).length : null);
export function marginLabels(words = { under: "Under", more: "or more", points: "points" }) {
  const b = MARGIN_BREAKS;
  return [`${words.under} ${b[0]}`, ...b.slice(0, -1).map((x, i) => `${x}–${b[i + 1]}`), `${b[b.length - 1]} ${words.more}`].map((x) => `${x} ${words.points}`);
}
// "R+14", "D+0.6": whole points, or one decimal under 1.
export const marginText = (winner, m) => `${winner}+${m < 1 ? m.toFixed(1) : Math.round(m)}`;
export const resultClass = (winner, m) => (winner === "D" || winner === "R" ? `ec-${winner.toLowerCase()}${marginStep(m)}` : "ec-o");

// County dots: circle area in proportion to votes cast (radius = k × √(votes ÷ national total)).
export const dotRadius = (votes, national, k) => k * Math.sqrt(votes / national);

// National figure: everyone counted (the 50 states' apportionment population plus DC's resident population)
// divided by all 538 electoral votes.
export function nationalAverage(states) {
  const people = states.reduce((a, s) => a + s.population, 0);
  const votes = states.reduce((a, s) => a + s.electoral_votes, 0);
  return people / votes;
}

// One row per state: people per electoral vote, that figure relative to the national average, and its rank
// (1 = fewest people per electoral vote; equal figures share a rank).
export function electoralRows(states) {
  const avg = nationalAverage(states);
  const rows = states.map((s) => {
    const perVote = s.population / s.electoral_votes;
    return { ...s, perVote, ratio: perVote / avg };
  });
  const order = [...rows].sort((a, b) => a.perVote - b.perVote);
  order.forEach((r, i) => { r.rank = i > 0 && order[i - 1].perVote === r.perVote ? order[i - 1].rank : i + 1; });
  return rows;
}

// "1.19" for 1.188…: two decimals, so neighbors that differ show it.
export const ratioText = (r) => r.toFixed(2);

// Sorting the table: by state name (default, A to Z) or a number column. Ties fall back to the name.
export const SORT_KEYS = ["name", "electoral_votes", "population", "perVote", "rank"];
export function sortRows(rows, key = "name", dir = "asc", nameOf = (r) => r.name) {
  const k = SORT_KEYS.includes(key) ? key : "name";
  const sign = dir === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const byName = nameOf(a).localeCompare(nameOf(b));
    if (k === "name") return sign * byName;
    return sign * (a[k] - b[k]) || byName;
  });
}

// Shading steps: 100,000 people per electoral vote each, six classes.
export const PEOPLE_BREAKS = [300000, 400000, 500000, 600000, 700000];
export const peopleClass = (v) => (Number.isFinite(v) && v >= 0 ? PEOPLE_BREAKS.filter((b) => v >= b).length : null);
export function peopleLabels(fmt = (n) => n.toLocaleString("en-US"), words = { under: "Under", more: "or more" }) {
  const b = PEOPLE_BREAKS;
  return [`${words.under} ${fmt(b[0])}`, ...b.slice(0, -1).map((x, i) => `${fmt(x)}–${fmt(b[i + 1])}`), `${fmt(b[b.length - 1])} ${words.more}`];
}
