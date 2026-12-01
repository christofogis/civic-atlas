import { Link } from "react-router-dom";
import { useLang } from "../lib/i18n.jsx";
import { learnTopic } from "../lib/learnTopics.js";

// "How this works: <explainer>": one line on a data page pointing to the Learn page that explains
// the concept it shows (src/lib/learnTopics.js). The same wording and look everywhere.
export default function LearnLink({ topic, className = "" }) {
  const { t } = useLang();
  const x = learnTopic(topic);
  if (!x) return null;
  return (
    <p className={`learn-link ${className}`.trim()}>
      <span>{t("How this works: ", "Cómo funciona: ")}</span>
      <Link to={`/learn/${x.slug}`}>{t(...x.title)}</Link>
    </p>
  );
}
