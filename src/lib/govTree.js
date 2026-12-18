// The "family tree" of government for one place (/my-government): five levels, each split into the
// three branches, from the widest area to the closest. Offices with a checked entry in offices.js use
// its words and sources; the others say only what holds everywhere ("varies by state") and cite the
// U.S. Constitution where it applies. Each office says how it's filled: by your vote, by electors,
// by appointment, or in a way that varies by state.
import { OFFICES, officeInfo, LEVEL_ROWS } from "./offices.js";

const T = (en, es) => [en, es];
const src = (en, es, url) => ({ label: [en, es], url });
const ART2 = src("U.S. Constitution, Article II", "Constitución de EE. UU., Artículo II", "https://constitution.congress.gov/constitution/article-2/");
const ART3 = src("U.S. Constitution, Article III", "Constitución de EE. UU., Artículo III", "https://constitution.congress.gov/constitution/article-3/");
const VARIES = T("Varies by state and place", "Varía según el estado y el lugar");

// Offices with no entry in offices.js: titles and only what the cited text says.
const EXTRA = {
  cabinet: { title: T("Cabinet secretaries", "Secretarios del gabinete"), line: T("Run the executive departments under the President.", "Dirigen los departamentos ejecutivos bajo el Presidente."),
    chosen: T("Nominated by the President; take office with the Senate's consent", "Nominados por el Presidente; asumen con el consentimiento del Senado"), how: "appointed", sources: [ART2] },
  scotus: { title: T("Supreme Court justices", "Jueces de la Corte Suprema"), line: T("Decide cases under the Constitution and federal law; the final court of appeal.", "Deciden casos según la Constitución y la ley federal; el último tribunal de apelación."),
    chosen: T("Nominated by the President; take office with the Senate's consent; serve during good behavior", "Nominados por el Presidente; asumen con el consentimiento del Senado; sirven mientras mantengan buena conducta"), how: "appointed", sources: [ART2, ART3] },
  state_officers: { title: T("Other statewide officers", "Otros cargos estatales"), line: T("Such as attorney general and secretary of state. Which ones exist, and how they're filled, is set by each state.", "Como fiscal general y secretario de estado. Cada estado fija cuáles existen y cómo se ocupan."), how: "varies" },
  state_courts: { title: T("State judges", "Jueces estatales"), line: T("Decide cases under state law, up to the state's highest court.", "Deciden casos según la ley estatal, hasta el tribunal más alto del estado."), how: "varies" },
  county_board: { title: T("County governing board", "Órgano de gobierno del condado"), line: T("Often called supervisors or commissioners; sets the county budget and local rules.", "Suelen llamarse supervisores o comisionados; fijan el presupuesto y las normas del condado."), how: "varies" },
  county_officers: { title: T("Sheriff, district attorney and other county officers", "Alguacil, fiscal de distrito y otros cargos del condado"), line: T("Which officers a county has, and how they're filled, is set by the state.", "El estado fija qué cargos tiene un condado y cómo se ocupan."), how: "varies" },
  local_courts: { title: T("Local trial courts", "Tribunales locales de primera instancia"), line: T("Hear cases first; part of the state's court system in many states.", "Ven los casos en primera instancia; en muchos estados forman parte del sistema judicial estatal."), how: "varies" },
  mayor: { title: T("Mayor", "Alcalde(sa)"), line: T("Some cities elect a mayor; in others the council picks one of its members.", "Algunas ciudades eligen a un alcalde; en otras, el concejo elige a uno de sus miembros."), how: "varies" },
  school_board: { title: T("School board", "Junta escolar"), line: T("Oversees the local public schools.", "Supervisa las escuelas públicas locales."), how: "varies" },
  special: { title: T("Special district boards", "Juntas de distritos especiales"), line: T("Water, fire, transit, parks and similar districts, each with its own board.", "Distritos de agua, bomberos, transporte, parques y similares, cada uno con su propia junta."), how: "varies" },
};

const howOf = (key, e) => {
  if (EXTRA[key]) return EXTRA[key].how;
  if (key === "president" || key === "vice_president") return "electors";
  return /^Voters|^City voters/.test(e?.chosen?.[0] ?? "") ? "you" : "varies";
};

// One office as a node: words from offices.js when it has a checked entry for this place.
export function node(key, place, generic) {
  if (EXTRA[key]) return { key, ...EXTRA[key], chosen: EXTRA[key].chosen ?? VARIES, sources: EXTRA[key].sources ?? [] };
  const e = officeInfo(key, generic ? {} : place);
  if (!e) return null;
  // Generic view: state and city offices keep only the wording that holds everywhere.
  const chosen = generic && OFFICES[key].level !== "federal" && !["state_senator", "state_rep", "governor", "council"].includes(key) ? VARIES : e.chosen;
  return { key, title: e.title, line: e.line, chosen, how: howOf(key, e), sources: e.sources ?? [] };
}

// The tree. place: { state, city, county } from a lookup (county: the county id when Civic Atlas
// covers it). generic: true for the typical-place view.
export function govTree({ place = {}, generic = false, covered = {} } = {}) {
  const n = (k) => node(k, place, generic);
  const caExec = LEVEL_ROWS.stateCA.filter((k) => !["state_senator", "state_rep", "boe_member"].includes(k));
  const stateExec = !generic && place.state === "CA" ? caExec.map(n) : [n("governor"), n("state_officers")];
  const countyCovered = !generic && covered.county;
  return [
    { id: "federal", name: T("Federal", "Federal"), area: T("The whole country", "Todo el país"),
      branches: { executive: [n("president"), n("vice_president"), n("cabinet")], legislative: [n("us_senator"), n("us_representative")], judicial: [n("scotus")] } },
    { id: "state", name: T("State", "Estatal"), area: T("Your state", "Su estado"),
      branches: { executive: stateExec, legislative: [n("state_senator"), n("state_rep")], judicial: [n("state_courts")] } },
    { id: "county", name: T("County", "Condado"), area: T("Your county", "Su condado"),
      branches: countyCovered
        ? { executive: LEVEL_ROWS.county.filter((k) => k !== "supervisor").map(n), legislative: [n("supervisor")], judicial: [n("local_courts")] }
        : { executive: [n("county_officers")], legislative: [n("county_board")], judicial: [n("local_courts")] } },
    { id: "city", name: T("City", "Ciudad"), area: T("Your city, if you live in one", "Su ciudad, si vive en una"),
      branches: { executive: [n("mayor")], legislative: [n("council")], judicial: [] } },
    { id: "district", name: T("School and special districts", "Distritos escolares y especiales"), area: T("Districts that serve your address", "Distritos que sirven a su dirección"),
      branches: { executive: [], legislative: [n("school_board"), n("special")], judicial: [] } },
  ].map((l) => ({ ...l, branches: Object.fromEntries(Object.entries(l.branches).map(([b, ns]) => [b, ns.filter(Boolean)])) }));
}

export const HOW = {
  you: T("You vote", "Usted vota"),
  electors: T("Chosen by electors; your state's voters pick them", "Lo eligen electores que escogen los votantes de su estado"),
  appointed: T("Appointed", "Designado"),
  varies: T("Varies by state", "Varía según el estado"),
};
