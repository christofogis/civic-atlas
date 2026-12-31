import { Link } from "react-router-dom";
import { congressBand, lawsByArea } from "../../../lib/congressBand.js";
import { ordinal } from "../../lib/format.js";
import { tr } from "../../lib/lang.js";
import { areaName, topicSlug } from "../../lib/policyAreas.js";
import { useStaticJson } from "../../lib/useStaticJson.js";
import { congressFile } from "./CongressBand.jsx";

// Laws by subject for the same Congress as the band above it: one bar per subject, each opening the topic page
// for that Congress, whose own count it matches. The pale end of a bar is laws that only name something or
// mint a coin or medal. Ordered by the rest, then by name (lawsByArea).
const SHOW = 8;
export default function LawsBySubject({ now = new Date() }) {
  const c = congressBand(now).congress;
  const d = useStaticJson(congressFile(c));
  const rows = lawsByArea(d?.laws);
  if (!rows.length) return null;
  const shown = rows.slice(0, SHOW), max = Math.max(...shown.map((r) => r.total)), o = ordinal(c);
  const w = (n) => `${(100 * n) / max}%`;
  return (
    <section className="home-card-box ls" aria-labelledby="ls-h">
      <h2 id="ls-h">{tr("What the new laws are about", "De qué tratan las leyes nuevas")}</h2>
      <p className="ls-key">{tr(`Laws of the ${o} Congress.`, `Leyes del ${o} Congreso.`)}{" "}
        <span className="ls-swatch" aria-hidden="true" /> {tr("Pale: only names something, or mints a coin or medal. Longest dark bar first.", "Claro: solo da un nombre o crea una moneda o medalla. Primero la barra oscura más larga.")}</p>
      <ul className="ls-list">
        {shown.map((r) => (
          <li key={r.area}>
            <Link to={`/topic/${topicSlug(r.area)}?congress=${c}`}>
              <span className="ls-name">{areaName(r.area)}</span>
              <span className="ls-num">{r.total}<span className="visually-hidden"> {tr("laws", "leyes")}{r.naming > 0 && tr(`, ${r.naming} of them names, coins or medals`, `, ${r.naming} de ellas nombres, monedas o medallas`)}</span></span>
              <span className="ls-track" aria-hidden="true"><span className="ls-main" style={{ width: w(r.total - r.naming) }} /><span className="ls-pale" style={{ width: w(r.naming) }} /></span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="fine">{tr("Subjects are assigned by the Congressional Research Service, one per bill.", "El Servicio de Investigación del Congreso asigna un tema a cada proyecto.")}{" "}
        <Link to={`/congress/${c}`}>{tr(`All ${rows.length} subjects`, `Los ${rows.length} temas`)}</Link></p>
    </section>
  );
}
