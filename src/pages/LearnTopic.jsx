import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useLang } from "../lib/i18n.jsx";
import { LEARN_TOPICS, learnTopic } from "../lib/learnTopics.js";
import { TOPIC_BODIES } from "./learn/topics.jsx";
import { useJson } from "./learn/parts.jsx";
import NotFound from "./NotFound.jsx";

// One Learn explainer (/learn/:slug): the concept in plain language, real examples from our
// records ("See it live"), and links to go deeper. Text in src/pages/learn/topics.jsx.
export default function LearnTopic() {
  const { slug } = useParams();
  const { t, lang } = useLang();
  const topic = learnTopic(slug);
  const ex = useJson("/data/learn-examples.json");
  useEffect(() => {
    if (topic) document.title = `${t(...topic.title)} · ${t("Learn", "Aprender")} · Civic Atlas`;
  }, [slug, lang]);
  if (!topic) return <NotFound />;
  const Body = TOPIC_BODIES[topic.slug];
  const i = LEARN_TOPICS.indexOf(topic);
  const prev = LEARN_TOPICS[i - 1], next = LEARN_TOPICS[i + 1];
  return (
    <main className="page learn-topic">
      <p className="fine learn-crumb"><Link to="/learn">{t("Learn", "Aprender")}</Link> · {t(`${i + 1} of ${LEARN_TOPICS.length}`, `${i + 1} de ${LEARN_TOPICS.length}`)}</p>
      <h1>{t(...topic.title)}</h1>
      <div className="learn-body">
        <Body ex={ex} />
      </div>
      <nav className="learn-next" aria-label={t("More explainers", "Más explicaciones")}>
        {prev ? <Link to={`/learn/${prev.slug}`} rel="prev"><span className="fine">{t("Previous", "Anterior")}</span>{t(...prev.title)}</Link> : <span />}
        {next ? <Link to={`/learn/${next.slug}`} rel="next"><span className="fine">{t("Next", "Siguiente")}</span>{t(...next.title)}</Link> : <Link to="/learn"><span className="fine">{t("Done", "Listo")}</span>{t("All explainers", "Todas las explicaciones")}</Link>}
      </nav>
    </main>
  );
}
