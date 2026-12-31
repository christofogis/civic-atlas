// Everyday names for the Library of Congress policy areas, for the Topics pages. Where one issue on /issues
// covers exactly one area, its name is reused, so a topic is never called two things. A name describes the
// subject only; the official name is shown on the topic's page and in the comparison table.
import { POLICY_AREAS } from "./policyAreas.js";
import { ISSUES } from "./issues.js";
import { getLang } from "./lang.js";

const OTHER = {
  "Animals": ["Animals", "Animales"],
  "Arts, Culture, Religion": ["Arts, culture and religion", "Artes, cultura y religión"],
  "Commerce": ["Business and consumers", "Empresas y consumidores"],
  "Congress": ["How Congress runs itself", "Cómo se organiza el Congreso"],
  "Emergency Management": ["Disasters and emergencies", "Desastres y emergencias"],
  "Energy": ["Energy", "Energía"],
  "Environmental Protection": ["Environment and pollution", "Medio ambiente y contaminación"],
  "Families": ["Families", "Familias"],
  "Finance and Financial Sector": ["Banks, credit and investing", "Bancos, crédito e inversiones"],
  "Foreign Trade and International Finance": ["Trade with other countries", "Comercio con otros países"],
  "Geographic Areas, Entities, and Committees": ["Places, organizations and committees", "Lugares, organizaciones y comités"],
  "Government Operations and Politics": ["Government operations and elections", "Funcionamiento del gobierno y elecciones"],
  "International Affairs": ["Foreign policy", "Política exterior"],
  "Law": ["Courts and the legal system", "Tribunales y sistema legal"],
  "Native Americans": ["Native Americans", "Pueblos nativos americanos"],
  "Private Legislation": ["Bills for one person or group", "Proyectos para una persona o grupo"],
  "Public Lands and Natural Resources": ["Public lands, parks and nature", "Tierras públicas, parques y naturaleza"],
  "Social Sciences and History": ["History and social sciences", "Historia y ciencias sociales"],
  "Sports and Recreation": ["Sports and recreation", "Deportes y recreación"],
  "Water Resources Development": ["Dams, rivers and water projects", "Represas, ríos y obras hidráulicas"],
};
export const TOPIC_NAMES = new Map(POLICY_AREAS.map((a) => {
  const issue = ISSUES.find((i) => i.areas.length === 1 && i.areas[0] === a);
  return [a, issue ? [issue.en, issue.es] : OTHER[a]];
}));
export const topicName = (area, lang = getLang()) => TOPIC_NAMES.get(area)?.[lang === "es" ? 1 : 0] ?? area;

// The name inside a sentence ("12 laws on health care"): lower case, except names that are proper nouns.
const PROPER = /^(Social Security|Native Americans|Seguro Social)/;
export function topicInSentence(area, lang = getLang()) {
  const n = topicName(area, lang);
  return PROPER.test(n) ? n : n[0].toLowerCase() + n.slice(1);
}

// Words typed in "Find a topic", against the everyday and the official name; accents and case don't matter.
const fold = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function matchesTopic(area, q, officialShown = area) {
  const text = fold([...(TOPIC_NAMES.get(area) ?? []), area, officialShown].join(" "));
  return fold(q).split(/\s+/).filter(Boolean).every((w) => text.includes(w));
}

// Topic orders: alphabetical by the name shown (the default), or most laws first, ties alphabetical.
export function sortTopics(rows, order, lang = getLang()) {
  const az = (a, z) => topicName(a.policy_area, lang).localeCompare(topicName(z.policy_area, lang), lang);
  return [...rows].sort(order === "laws" ? (a, z) => z.laws - a.laws || az(a, z) : az);
}
