import { tr } from "./lang.js";
import { ordinal } from "./format.js";
import { loadBillFunnel, loadBudget, loadElectoralTiles, loadMapMeta, loadRollCalls, trillions } from "./homeData.js";

// The home page's "Guess first" questions (variant B). Fixed list, fixed order; the one shown is
// chosen by the date alone (day of the year, Eastern time, modulo the list length), the same for every
// visitor. Each is a fact computed from data the site already holds, with its source and a page to
// learn more. No opinion questions, none about a member or a party, no scoring.
//
// A question is { id, load(), ask(d), kind: "slider" | "choice", ... } where ask(d) returns plain
// text for the question and, once loaded, `answer` (a number for a slider; the index of the right
// option for a choice), `shown` (the recorded figure as written) and `fact` (a sentence that puts it
// in context). Choices and slider ranges are fixed by the question, never built from the answer.
const N = (n) => n.toLocaleString(tr("en-US", "es-US"));
const MTS = "https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-and-outlays-of-the-u-s-government";
const GOVINFO = { label: "GovInfo bill status", href: "https://www.govinfo.gov/bulkdata/BILLSTATUS" };
const lastYear = async () => (await loadBudget()).years.at(-1);
const line = (y, label) => y.outlays.find((o) => o.label === label)?.amount ?? 0;

export const QUESTIONS = [
  { id: "introduced", kind: "slider", min: 0, max: 30000, step: 500, unit: () => "",
    load: loadBillFunnel,
    q: (d) => tr(`How many bills and resolutions were introduced in the ${ordinal(d.congress)} Congress?`, `¿Cuántos proyectos y resoluciones se presentaron en el ${ordinal(d.congress)} Congreso?`),
    q0: () => tr("How many bills and resolutions were introduced in this Congress?", "¿Cuántos proyectos y resoluciones se presentaron en este Congreso?"),
    value: (d) => d.introduced, show: (v) => N(v),
    fact: (d) => tr(`${N(d.introduced)} were introduced in the ${ordinal(d.congress)} Congress so far; ${N(d.oneChamber)} passed at least one chamber.`, `Se presentaron ${N(d.introduced)} en el ${ordinal(d.congress)} Congreso hasta ahora; ${N(d.oneChamber)} fueron aprobados por al menos una cámara.`),
    source: GOVINFO, more: { to: "/bills", label: ["Browse the bills", "Ver los proyectos"] } },

  { id: "law", kind: "choice", options: [[0, 100], [100, 250], [250, 500], [500, Infinity]],
    load: loadBillFunnel,
    q: (d) => tr(`How many bills became law in the ${ordinal(d.congress)} Congress?`, `¿Cuántos proyectos se hicieron ley en el ${ordinal(d.congress)} Congreso?`),
    q0: () => tr("How many bills became law in this Congress?", "¿Cuántos proyectos se hicieron ley en este Congreso?"),
    value: (d) => d.law, show: (v) => N(v),
    fact: (d) => tr(`${N(d.law)} of ${N(d.introduced)} introduced became law so far.`, `${N(d.law)} de ${N(d.introduced)} presentados se hicieron ley hasta ahora.`),
    source: GOVINFO, more: { to: "/learn/how-a-bill-becomes-law", label: ["How a bill becomes law", "Cómo un proyecto se vuelve ley"] } },

  { id: "senate-votes", kind: "slider", min: 0, max: 1000, step: 10,
    load: loadRollCalls,
    q: (d) => tr(`How many roll-call votes has the Senate held in ${d.year}?`, `¿Cuántas votaciones nominales ha realizado el Senado en ${d.year}?`),
    q0: () => tr("How many roll-call votes has the Senate held this year?", "¿Cuántas votaciones nominales ha realizado el Senado este año?"),
    value: (d) => d.senate, show: (v) => N(v),
    fact: (d) => tr(`The Senate has held ${N(d.senate)} roll-call votes in ${d.year} so far; the House, ${N(d.house)}.`, `El Senado ha realizado ${N(d.senate)} votaciones nominales en ${d.year} hasta ahora; la Cámara, ${N(d.house)}.`),
    source: { label: "senate.gov roll-call votes", href: "https://www.senate.gov/legislative/votes_new.htm" }, more: { to: "/votes", label: ["Recent votes", "Votaciones recientes"] } },

  { id: "more-votes", kind: "choice", options: "chambers",
    load: loadRollCalls,
    q: (d) => tr(`Which chamber has held more roll-call votes in ${d.year}?`, `¿Qué cámara ha realizado más votaciones nominales en ${d.year}?`),
    q0: () => tr("Which chamber has held more roll-call votes this year?", "¿Qué cámara ha realizado más votaciones nominales este año?"),
    value: (d) => (d.house >= d.senate ? 0 : 1), show: (v, d) => (v === 0 ? tr("The House", "La Cámara") : tr("The Senate", "El Senado")),
    fact: (d) => tr(`So far in ${d.year}: House ${N(d.house)}, Senate ${N(d.senate)}.`, `Hasta ahora en ${d.year}: Cámara ${N(d.house)}, Senado ${N(d.senate)}.`),
    source: { label: "House Clerk and senate.gov", href: "https://clerk.house.gov/Votes" }, more: { to: "/votes", label: ["Recent votes", "Votaciones recientes"] } },

  { id: "interest", kind: "slider", min: 0, max: 40, step: 1, unit: () => "%",
    load: lastYear,
    q: (y) => tr(`Out of everything the federal government spent in fiscal year ${y.fiscal_year}, what share went to interest on the national debt?`, `De todo lo que gastó el gobierno federal en el año fiscal ${y.fiscal_year}, ¿qué parte fue a intereses de la deuda nacional?`),
    q0: () => tr("What share of federal spending goes to interest on the national debt?", "¿Qué parte del gasto federal va a intereses de la deuda nacional?"),
    value: (y) => Math.round((100 * line(y, "Net Interest")) / y.outlays_total), show: (v) => `${v}%`,
    fact: (y) => tr(`Net interest was ${trillions(line(y, "Net Interest"), tr)} of ${trillions(y.outlays_total, tr)} spent in fiscal year ${y.fiscal_year}.`, `Los intereses netos fueron ${trillions(line(y, "Net Interest"), tr)} de ${trillions(y.outlays_total, tr)} gastados en el año fiscal ${y.fiscal_year}.`),
    source: { label: "Treasury Monthly Statement", href: MTS }, more: { to: "/budget", label: ["Where the money went", "En qué se gastó"] } },

  { id: "per-dollar", kind: "slider", min: 0.5, max: 2, step: 0.05, unit: () => "",
    load: lastYear,
    q: (y) => tr(`In fiscal year ${y.fiscal_year}, how many dollars did the government spend for every $1 it took in?`, `En el año fiscal ${y.fiscal_year}, ¿cuántos dólares gastó el gobierno por cada $1 que recaudó?`),
    q0: () => tr("For every $1 the government takes in, how many dollars does it spend?", "Por cada $1 que recauda el gobierno, ¿cuántos dólares gasta?"),
    value: (y) => y.outlays_total / y.receipts_total, show: (v) => `$${v.toFixed(2)}`,
    fact: (y) => tr(`It spent ${trillions(y.outlays_total, tr)} and took in ${trillions(y.receipts_total, tr)}.`, `Gastó ${trillions(y.outlays_total, tr)} y recaudó ${trillions(y.receipts_total, tr)}.`),
    source: { label: "Treasury Monthly Statement", href: MTS }, more: { to: "/budget", label: ["Where the money went", "En qué se gastó"] } },

  { id: "largest", kind: "choice", options: ["Social Security", "National Defense", "Medicare", "Net Interest"],
    load: lastYear,
    q: (y) => tr(`Which of these was the biggest single line of federal spending in fiscal year ${y.fiscal_year}?`, `¿Cuál de estas fue la mayor partida de gasto federal en el año fiscal ${y.fiscal_year}?`),
    q0: () => tr("Which is the biggest single line of federal spending?", "¿Cuál es la mayor partida de gasto federal?"),
    value: (y) => y.outlays.reduce((a, o) => (o.amount > a.amount ? o : a)).label, show: (v) => v,
    fact: (y) => { const top = y.outlays.reduce((a, o) => (o.amount > a.amount ? o : a)); return tr(`${top.label}: ${trillions(top.amount, tr)} of ${trillions(y.outlays_total, tr)} spent.`, `${top.label}: ${trillions(top.amount, tr)} de ${trillions(y.outlays_total, tr)} gastados.`); },
    source: { label: "Treasury Monthly Statement", href: MTS }, more: { to: "/budget", label: ["Where the money went", "En qué se gastó"] } },

  { id: "deficit", kind: "slider", min: 0, max: 4, step: 0.1, unit: () => "",
    load: lastYear,
    q: (y) => tr(`In fiscal year ${y.fiscal_year}, how many trillion dollars more did the government spend than it took in?`, `En el año fiscal ${y.fiscal_year}, ¿cuántos billones de dólares más gastó el gobierno de lo que recaudó?`),
    q0: () => tr("How many trillion dollars more does the government spend than it takes in?", "¿Cuántos billones de dólares más gasta el gobierno de lo que recauda?"),
    value: (y) => (y.outlays_total - y.receipts_total) / 1e12, show: (v) => trillions(v * 1e12, tr, 1),
    fact: (y) => tr(`Spent ${trillions(y.outlays_total, tr)}, took in ${trillions(y.receipts_total, tr)}.`, `Gastó ${trillions(y.outlays_total, tr)}, recaudó ${trillions(y.receipts_total, tr)}.`),
    source: { label: "Treasury Monthly Statement", href: MTS }, more: { to: "/budget", label: ["Where the money went", "En qué se gastó"] } },

  { id: "to-win", kind: "choice", options: [218, 270, 300, 435],
    load: loadElectoralTiles,
    q: () => tr("How many electoral votes does a presidential candidate need to win?", "¿Cuántos votos electorales necesita un candidato presidencial para ganar?"),
    q0: () => tr("How many electoral votes does a presidential candidate need to win?", "¿Cuántos votos electorales necesita un candidato presidencial para ganar?"),
    value: (t) => Math.floor(t.tiles.length / 2) + 1, show: (v) => N(v),
    fact: (t) => tr(`A majority of ${N(t.tiles.length)} electoral votes is ${Math.floor(t.tiles.length / 2) + 1}.`, `La mayoría de ${N(t.tiles.length)} votos electorales es ${Math.floor(t.tiles.length / 2) + 1}.`),
    source: { label: "National Archives", href: "https://www.archives.gov/electoral-college/allocation" }, more: { to: "/electoral-college", label: ["Electoral College", "Colegio Electoral"] } },

  { id: "redrawn", kind: "slider", min: 0, max: 50, step: 1,
    load: loadMapMeta,
    q: () => tr("For the 120th Congress, in how many states were House district lines redrawn?", "Para el 120.º Congreso, ¿en cuántos estados se redibujaron los distritos de la Cámara?"),
    q0: () => tr("In how many states were House district lines redrawn for the 120th Congress?", "¿En cuántos estados se redibujaron los distritos de la Cámara para el 120.º Congreso?"),
    value: (m) => m.changed120.length, show: (v) => N(v),
    fact: (m) => tr(`Lines changed in ${m.changed120.length} states: ${m.changed120.join(", ")}.`, `Los distritos cambiaron en ${m.changed120.length} estados: ${m.changed120.join(", ")}.`),
    source: { label: "U.S. Census Bureau boundary files", href: "https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.html" }, more: { to: "/map", label: ["District map", "Mapa de distritos"] } },
];

// Day of the year (1-366) in Eastern time, the zone the site uses for the congressional calendar.
export function dayOfYear(now = new Date()) {
  const [y, m, d] = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" }).split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 864e5);
}
export const questionOfTheDay = (now = new Date()) => dayOfYear(now) % QUESTIONS.length;

// The choices of a choice question, as text. Ranges read "Fewer than 100", "100 to 249", "500 or more".
export function optionLabels(Q) {
  if (Q.options === "chambers") return [tr("The House", "La Cámara"), tr("The Senate", "El Senado")];
  if (typeof Q.options[0] !== "object") return Q.options.map((o) => (typeof o === "number" ? N(o) : o));
  return Q.options.map(([lo, hi]) => (lo === 0 ? tr(`Fewer than ${N(hi)}`, `Menos de ${N(hi)}`) : hi === Infinity ? tr(`${N(lo)} or more`, `${N(lo)} o más`) : tr(`${N(lo)} to ${N(hi - 1)}`, `${N(lo)} a ${N(hi - 1)}`)));
}
// Which choice holds the recorded figure.
export function answerIndex(Q, v) {
  if (Q.options === "chambers") return v;
  if (typeof Q.options[0] === "object") return Q.options.findIndex(([lo, hi]) => v >= lo && v < hi);
  return Q.options.indexOf(v);
}
