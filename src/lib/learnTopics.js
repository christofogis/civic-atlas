// The Learn section's explainers, in reading order: slug, title and one-line description in
// English and Spanish. Plain JS so the sitemap and link-preview tags (lib/) can read it too.
// Each explainer's text lives in src/pages/learn/topics.jsx; data pages link back to it with
// <LearnLink topic="slug" /> (src/components/LearnLink.jsx).
export const LEARN_TOPICS = [
  { slug: "who-represents-you", title: ["Who represents you, and at which level", "Quién le representa y en qué nivel"],
    line: ["Federal, state, county and city: four governments, each with its own officials.", "Federal, estatal, de condado y municipal: cuatro gobiernos, cada uno con sus funcionarios."] },
  { slug: "congress-day-to-day", title: ["What Congress does day to day", "Qué hace el Congreso cada día"],
    line: ["Committees, the floor and votes.", "Los comités, el pleno y las votaciones."] },
  { slug: "how-a-bill-becomes-law", title: ["How a bill becomes law", "Cómo un proyecto se convierte en ley"],
    line: ["The steps, and where most bills stop.", "Los pasos, y dónde se detiene la mayoría de los proyectos."] },
  { slug: "how-to-read-a-vote", title: ["How to read a vote", "Cómo leer una votación"],
    line: ["Roll calls and voice votes, and when a majority, 60 votes or two-thirds is needed.", "Votaciones nominales y a viva voz, y cuándo se necesita mayoría, 60 votos o dos tercios."] },
  { slug: "parties-and-leadership", title: ["Parties and leadership", "Partidos y liderazgo"],
    line: ["The Speaker, floor leaders and whips.", "El Presidente de la Cámara, los líderes y los whips."] },
  { slug: "budget-and-spending", title: ["The federal budget and spending", "El presupuesto y el gasto federal"],
    line: ["Appropriations, shutdowns and the debt limit.", "Asignaciones, cierres del gobierno y el límite de la deuda."] },
  { slug: "money-in-politics", title: ["How campaigns are funded", "Cómo se financian las campañas"],
    line: ["Contribution limits, PACs, super PACs and what is disclosed.", "Límites de contribución, PAC, super PAC y lo que se divulga."] },
  { slug: "lobbying", title: ["Lobbying", "Cabildeo"],
    line: ["What lobbyists must report, and what the reports don't say.", "Lo que los cabilderos deben informar y lo que los informes no dicen."] },
  { slug: "the-courts", title: ["The courts and the Supreme Court", "Los tribunales y la Corte Suprema"],
    line: ["How federal courts are organized and how judges are chosen.", "Cómo se organizan los tribunales federales y cómo se elige a los jueces."] },
  { slug: "elections-and-voting", title: ["Elections and voting", "Elecciones y votación"],
    line: ["Registering, primaries and general elections, and district lines.", "La inscripción, las primarias y las elecciones generales, y los distritos."] },
  { slug: "state-and-local", title: ["State and local government", "Gobierno estatal y local"],
    line: ["Legislature, governor, county supervisors and city council.", "Legislatura, gobernador, supervisores del condado y concejo municipal."] },
];

export const LEARN_SLUGS = LEARN_TOPICS.map((x) => x.slug);
export const learnTopic = (slug) => LEARN_TOPICS.find((x) => x.slug === slug) ?? null;
