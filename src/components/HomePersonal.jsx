import { useMemo } from "react";
import { Link } from "react-router-dom";
import { stateName } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import HomeMembers from "./home/HomeMembers.jsx";

// The top of the home page for someone who has looked up an address on this device: their members of Congress,
// each with the latest final vote. Built from saved member IDs and district numbers, never an address.
export default function HomePersonal({ saved, mine, onForget }) {
  const params = useMemo(() => new URLSearchParams(saved), [saved]);
  const where = [params.get("pl"), stateName(params.get("st"))].filter(Boolean).join(", ");
  return (
    <section className="home-personal" aria-labelledby="hp-h">
      <div className="hp-head">
        <h2 id="hp-h">{tr("Your members of Congress", "Sus miembros del Congreso")}{where && <span className="hp-where"> {where}</span>}</h2>
        <Link to={`/officials?${saved}`}>{tr("All your officials: federal, state and local", "Todos sus funcionarios: federales, estatales y locales")}</Link>
      </div>
      <HomeMembers ids={mine} />
      <p className="note">
        {tr("Remembered on this device from your last lookup (district numbers only, never your address). ", "Guardado en este dispositivo desde su última búsqueda (solo números de distrito, nunca su dirección). ")}
        <button type="button" className="link" onClick={onForget}>{tr("Forget it", "Olvidarlo")}</button>
      </p>
    </section>
  );
}
