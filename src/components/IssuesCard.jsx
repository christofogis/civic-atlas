import { Link } from "react-router-dom";
import { tr } from "../lib/lang.js";
import { issueById, readPicks, MAX_PICKS } from "../lib/issues.js";

// A one-line way into /issues from the home page. Once issues are picked on this device, it names them.
export default function IssuesCard() {
  const picks = readPicks().map(issueById).filter(Boolean);
  return (
    <li className="more-row">
      <Link to="/issues">
        <strong>{picks.length ? tr("Your issues", "Sus temas") : tr("Pick the issues you care about", "Elija los temas que le importan")}</strong>
        <span>{picks.length ? picks.map((i) => tr(i.en, i.es)).join(" · ")
          : tr(`Up to ${MAX_PICKS}, like health care or jobs.`, `Hasta ${MAX_PICKS}, como salud o empleo.`)}</span>
      </Link>
    </li>
  );
}
