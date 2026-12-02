import { Link } from "react-router-dom";
import { tr } from "../lib/lang.js";
import { LINK } from "../lib/linkText.js";

export default function NotFound() {
  return (
    <main className="page">
      <h1>{tr("Page not found", "Página no encontrada")}</h1>
      <p>{tr("Try one of these:", "Pruebe uno de estos:")}</p>
      <ul className="plain">
        <li><Link to="/search">{tr(...LINK.search)}</Link></li>
        <li><Link to="/members">{tr("Members of Congress", "Miembros del Congreso")}</Link></li>
        <li><Link to="/bills">{tr("Bills", "Proyectos de ley")}</Link></li>
        <li><Link to="/week">{tr(...LINK.week)}</Link></li>
        <li><Link to="/">{tr(...LINK.home)}</Link></li>
      </ul>
    </main>
  );
}
