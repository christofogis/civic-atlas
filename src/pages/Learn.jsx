import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useLang } from "../lib/i18n.jsx";
import { LEARN_TOPICS } from "../lib/learnTopics.js";
import RecordPictures from "../components/home/RecordPictures.jsx";

// /learn: how government works, in short explainers. Each explains one idea in plain language,
// then shows it with real, current records from this site, and the site's data pages link back
// to the explainer for what they show. Reference pages that already exist are linked, not repeated.
export default function Learn() {
  const { t, lang } = useLang();
  useEffect(() => { document.title = t("Learn how government works · Civic Atlas", "Aprenda cómo funciona el gobierno · Civic Atlas"); }, [lang]);
  return (
    <main className="page learn-hub">
      <h1>{t("Learn how government works", "Aprenda cómo funciona el gobierno")}</h1>
      <p className="lede">{t("Short explanations, each a few minutes long. Every one ends with real, current examples from the public record, so you can see how it works today.",
        "Explicaciones cortas, de unos minutos cada una. Todas terminan con ejemplos reales y actuales del registro público, para que vea cómo funciona hoy.")}</p>
      <ol className="learn-list">
        {LEARN_TOPICS.map((x) => (
          <li key={x.slug}>
            <Link to={`/learn/${x.slug}`}><strong>{t(...x.title)}</strong></Link>
            <span>{t(...x.line)}</span>
          </li>
        ))}
      </ol>
      <section aria-labelledby="pictures-h">
        <h2 id="pictures-h">{t("The record in pictures", "El registro en imágenes")}</h2>
        <RecordPictures row />
      </section>
      <section className="learn-ref" aria-labelledby="learn-ref-h">
        <h2 id="learn-ref-h">{t("Reference", "Consulta")}</h2>
        <ul className="plain">
          <li><Link to="/who-does-what">{t("Who does what", "Quién hace qué")}</Link>: {t("every office, from President to city council, compared", "todos los cargos, del Presidente al concejo municipal, comparados")}</li>
          <li><Link to="/government">{t("Three branches", "Los tres poderes")}</Link>: {t("what each branch does and who serves now", "qué hace cada poder y quién sirve ahora")}</li>
          <li><Link to="/constitution">{t("The Constitution", "La Constitución")}</Link>: {t("the full text, part by part", "el texto completo, parte por parte")}</li>
          <li><Link to="/electoral-college">{t("The Electoral College", "El Colegio Electoral")}</Link>: {t("each state's electoral votes, on two maps, and people per electoral vote", "los votos electorales de cada estado, en dos mapas, y personas por voto electoral")}</li>
          <li><Link to="/glossary">{t("Glossary", "Glosario")}</Link>: {t("the terms used on this site", "los términos que usa este sitio")}</li>
          <li><Link to="/first-time-voter">{t("First time voting?", "¿Va a votar por primera vez?")}</Link>: {t("three steps to get ready", "tres pasos para prepararse")}</li>
          <li><Link to="/quiz">{t("Quiz", "Cuestionario")}</Link>: {t("answer 10 recent bills and compare with how members voted", "responda sobre 10 proyectos recientes y compare con cómo votaron los miembros")}</li>
        </ul>
      </section>
      <p className="fine">{t("How the examples are chosen: each one is the most recent record of its kind, by a fixed rule shown with it, the same for every party. ", "Cómo se eligen los ejemplos: cada uno es el registro más reciente de su tipo, con una regla fija que se muestra con él, igual para todos los partidos. ")}
        <Link to="/methods#learn">{t("How this site works", "Cómo funciona este sitio")}</Link></p>
    </main>
  );
}
