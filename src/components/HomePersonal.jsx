import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { date, stateName } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { rest } from "../../lib/rest.js";
import { weekItems } from "../../lib/yourWeek.js";
import { PartyTag } from "./PartyTag.jsx";
import MoreWays, { Line } from "./HomeDashboard.jsx";

// The top of the home page for someone who has looked up an address on this device: their members
// of Congress first, then the one hook (passed in), then "More ways to explore" with the next thing
// coming up for them at every level. The same template for everyone; built from saved district
// numbers, never an address.
export default function HomePersonal({ saved, onForget, hook, part = "all" }) {
  const params = useMemo(() => new URLSearchParams(saved), [saved]);
  const [result, setResult] = useState(null);
  const [items, setItems] = useState(null);

  useEffect(() => {
    fetch(`/api/officials?${saved}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setResult).catch(() => setResult(false));
  }, [saved]);
  useEffect(() => {
    if (!result) return;
    const json = (path) => fetch(path).then((r) => (r.ok ? r.json() : Promise.reject(new Error(path))));
    weekItems({ result, params, deps: { rest, json, tr } }).then(setItems).catch(() => setItems([]));
  }, [result, params]);

  const where = [params.get("pl"), stateName(params.get("st"))].filter(Boolean).join(", ");
  const people = result ? result.officials.filter((o) => o.seat_status !== "pending_update") : [];
  const next = (items ?? [])[0];

  return (
    <>
      <div className="home-personal">
        {where && <p className="note">{tr(`For ${where}`, `Para ${where}`)}</p>}
        <h1>{tr("Your officials", "Sus funcionarios")}</h1>
        {result === null && <p className="note">{tr("Loading…", "Cargando…")}</p>}
        {people.length > 0 && (
          <ul className="bare rep-chips">
            {people.map((o) => (
              <li key={o.bioguide_id}>
                <Link to={`/member/${o.bioguide_id}`}>{o.name}</Link> <PartyTag p={o} />
                <span className="note"> {o.chamber === "senate" ? tr("Senator", "Senado") : tr("Representative", "Representante")}</span>
              </li>
            ))}
          </ul>
        )}
        <p><Link to={`/officials?${saved}`}>{tr("All your officials: federal, state and local", "Todos sus funcionarios: federales, estatales y locales")}</Link></p>
        <p className="note">
          {tr("Remembered on this device from your last lookup (district numbers only, never your address). ", "Guardado en este dispositivo desde su última búsqueda (solo números de distrito, nunca su dirección). ")}
          <button type="button" className="link" onClick={onForget}>{tr("Forget it", "Olvidarlo")}</button>
        </p>
      </div>
      {part === "all" && hook}
      {part === "all" && <MoreWays first={
        <Line to="/your-week" title={tr("Your week", "Su semana")}>
          {items === null ? tr("Loading…", "Cargando…")
            : next ? tr(`Next: ${date(next.date)}: ${next.text}`, `Próximo: ${date(next.date)}: ${next.text}`)
            : tr("No events scheduled in the next few weeks.", "No hay eventos programados en las próximas semanas.")}
        </Line>
      } />}
    </>
  );
}
