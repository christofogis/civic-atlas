import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../../lib/db.js";
import { tr } from "../../lib/lang.js";
import { memberPath } from "../../lib/paths.js";

// Home variant C, "Faces": every serving member of Congress as a small official portrait, in
// alphabetical order by last name, so a first-time visitor sees at once that these are real people
// they can open. Nothing on the mosaic carries party color or rank; every tile is the same size.
//
// Pictures: when public/data/portraits.json exists (scripts/data/portrait-sprite.mjs), all portraits
// come from one image. Otherwise, each tile loads its own 225x275 picture from unitedstates/images
// as it nears the screen. A member without a picture shows their initials.
const PHOTO = (id) => `https://unitedstates.github.io/images/congress/225x275/${id}.jpg`;
const initials = (name) => name.split(/\s+/).filter((w) => /^\p{L}/u.test(w)).map((w) => w[0]).filter((_, k, a) => k === 0 || k === a.length - 1).join("").toUpperCase();

function Tile({ m, sprite, at }) {
  const [broke, setBroke] = useState(false);
  const label = `${m.name}, ${m.state}`;
  let face;
  if (sprite && at != null) {
    const col = at % sprite.cols, row = Math.floor(at / sprite.cols);
    face = <span className="face-img" aria-hidden="true" style={{ backgroundImage: `url(${sprite.file})`, backgroundSize: `${sprite.cols * 100}% ${sprite.rows * 100}%`, backgroundPosition: `${sprite.cols > 1 ? (100 * col) / (sprite.cols - 1) : 0}% ${sprite.rows > 1 ? (100 * row) / (sprite.rows - 1) : 0}%` }} />;
  } else if (!broke) {
    face = <img className="face-img" src={PHOTO(m.bioguide_id)} alt="" loading="lazy" decoding="async" width="54" height="66" onError={() => setBroke(true)} />;
  } else {
    face = <span className="face-initials" aria-hidden="true">{initials(m.name)}</span>;
  }
  return <li><Link to={memberPath(m.bioguide_id)} className="face" aria-label={label} title={label}>{face}</Link></li>;
}

export default function FacesMosaic() {
  const [rows, setRows] = useState(null);
  const [sprite, setSprite] = useState(null);
  useEffect(() => {
    let live = true;
    db.from("member_directory").select("bioguide_id,name,last_name,state").eq("serving", true).limit(1000)
      .then(({ data }) => live && setRows((data ?? []).sort((a, z) => (a.last_name ?? "").localeCompare(z.last_name ?? "") || a.name.localeCompare(z.name))));
    fetch("/data/portraits.json").then((r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "") ? r.json() : null)).then((j) => live && j?.ids && setSprite(j)).catch(() => {});
    return () => { live = false; };
  }, []);
  const at = useMemo(() => new Map((sprite?.ids ?? []).map((id, k) => [id, k])), [sprite]);
  // Same-size placeholders while the list loads, so the page doesn't move.
  if (!rows) return <ul className="faces" aria-hidden="true">{Array.from({ length: 120 }, (_, k) => <li key={k}><span className="face"><span className="face-initials" /></span></li>)}</ul>;
  return (
    <ul className="faces" aria-label={tr(`${rows.length} members of Congress, alphabetical by last name`, `${rows.length} miembros del Congreso, en orden alfabético por apellido`)}>
      {rows.map((m) => <Tile key={m.bioguide_id} m={m} sprite={sprite} at={at.get(m.bioguide_id)} />)}
    </ul>
  );
}
