// Electoral College page (/electoral-college): view and shading options in the URL, people per electoral
// vote, and its steps for map shading. Plain JS so tests can import it. Data: public/data/electoral.json.
// Colors live in styles.css (--dens-0 … --dens-5, the map page's single-hue ramp, light and dark).

export const VIEWS = ["geo", "sized"];        // geographic; sized by electoral votes (one hexagon per vote)
export const SHADES = ["none", "people"];     // no shading; people per electoral vote

// ?view=sized&shade=people. Defaults (geographic, no shading) are left out of the URL.
export function readParams(params) {
  const view = VIEWS.includes(params.get("view")) ? params.get("view") : "geo";
  const shade = SHADES.includes(params.get("shade")) ? params.get("shade") : "none";
  return { view, shade };
}
export function writeParams(params, { view, shade }) {
  const next = new URLSearchParams(params);
  if (view && view !== "geo") next.set("view", view); else next.delete("view");
  if (shade && shade !== "none") next.set("shade", shade); else next.delete("shade");
  return next;
}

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
