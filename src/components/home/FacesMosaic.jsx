import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../../lib/db.js";
import { tr } from "../../lib/lang.js";
import { memberPath } from "../../lib/paths.js";

// Every serving member of Congress as a small official portrait, alphabetical by last name, so a
// first-time visitor sees at once that these are real people they can open. Every tile is the same
// size with no party color or rank.
//
// Pictures come only from the one sprite built by scripts/data/portrait-sprite.mjs
// (public/data/portraits.json + public/img/portraits.*). If it doesn't exist, nothing is drawn: the
// page never loads 535 separate images. A member the unitedstates/images project has no photo for
// (listed under "missing" in the manifest), or who joined after the last build, shows initials.

// undefined while loading, null when there is no sprite, else the manifest.
let cached;
export function usePortraitSprite() {
  const [s, setS] = useState(cached);
  useEffect(() => {
    if (cached !== undefined) return;
    let live = true;
    fetch("/data/portraits.json")
      .then((r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "") ? r.json() : null))
      .then((j) => { cached = j?.ids?.length ? j : null; if (live) setS(cached); })
      .catch(() => { cached = null; if (live) setS(null); });
    return () => { live = false; };
  }, []);
  return s;
}

const initials = (name) => name.split(/\s+/).filter((w) => /^\p{L}/u.test(w)).map((w) => w[0]).filter((_, k, a) => k === 0 || k === a.length - 1).join("").toUpperCase();
const useWide = () => {
  const q = "(min-width: 40rem)";
  const [w, setW] = useState(() => typeof matchMedia === "function" && matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q); const f = () => setW(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  return w;
};
const STRIP = 96; // on a phone: about six rows until "See all" is pressed

function Tile({ m, sprite, at }) {
  const label = `${m.name}, ${m.state}`;
  let face;
  if (at != null) {
    const col = at % sprite.cols, row = Math.floor(at / sprite.cols);
    face = <span className="face-img" aria-hidden="true" style={{ backgroundImage: `url(${sprite.file})`, backgroundSize: `${sprite.cols * 100}% ${sprite.rows * 100}%`, backgroundPosition: `${sprite.cols > 1 ? (100 * col) / (sprite.cols - 1) : 0}% ${sprite.rows > 1 ? (100 * row) / (sprite.rows - 1) : 0}%` }} />;
  } else face = <span className="face-initials" aria-hidden="true">{initials(m.name)}</span>;
  return <li><Link to={memberPath(m.bioguide_id)} className="face" aria-label={label} title={label}>{face}</Link></li>;
}

export default function FacesMosaic({ sprite }) {
  const [rows, setRows] = useState(null);
  const [all, setAll] = useState(false);
  const wide = useWide();
  useEffect(() => {
    let live = true;
    db.from("member_directory").select("bioguide_id,name,last_name,state").eq("serving", true).limit(1000)
      .then(({ data }) => live && setRows((data ?? []).sort((a, z) => (a.last_name ?? "").localeCompare(z.last_name ?? "") || a.name.localeCompare(z.name))));
    return () => { live = false; };
  }, []);
  const at = useMemo(() => new Map(sprite.ids.map((id, k) => [id, k])), [sprite]);
  const shown = rows && (wide || all ? rows : rows.slice(0, STRIP));
  return (
    <div className="faces-wrap">
      {!rows ? (
        <ul className="faces" aria-hidden="true">{Array.from({ length: wide ? 535 : STRIP }, (_, k) => <li key={k}><span className="face"><span className="face-initials" /></span></li>)}</ul>
      ) : (
        <ul className="faces" aria-label={tr(`${rows.length} members of Congress, alphabetical by last name`, `${rows.length} miembros del Congreso, en orden alfabético por apellido`)}>
          {shown.map((m) => <Tile key={m.bioguide_id} m={m} sprite={sprite} at={at.get(m.bioguide_id)} />)}
        </ul>
      )}
      {rows && !wide && !all && rows.length > STRIP && (
        <p className="faces-more"><button type="button" className="button-secondary" onClick={() => setAll(true)}>{tr(`See all ${rows.length} members`, `Ver los ${rows.length} miembros`)}</button></p>
      )}
      <p className="fine faces-note">
        {tr("Official portraits from the ", "Retratos oficiales del proyecto ")}<a href="https://github.com/unitedstates/images" rel="noopener">unitedstates/images</a>{tr(" project. A member without one shows their initials.", ". Un miembro sin retrato muestra sus iniciales.")}{" "}
        <Link to="/members">{tr("All members", "Todos los miembros")}</Link>
      </p>
    </div>
  );
}
