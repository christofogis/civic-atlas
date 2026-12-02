import { useMemo, useRef } from "react";
import { tr } from "../lib/lang.js";
import { dotRadius, resultClass } from "../lib/electoral.js";

// County dot map ("Votes, not land"): one circle per county (Alaska: the dataset's election districts), with
// AREA in proportion to the votes cast there, at the county's point, over faint state outlines. Neutral grey by
// default; optional color by the county's winner, and optional margin steps. Built by scripts/maps/electoral.mjs
// (public/maps/county-dots-{year}.json). Tap or click picks the smallest circle under the pointer.
export const DOT_K = 190;   // radius of a circle holding every vote cast, in SVG units

export default function CountyDots({ geo, dots, color, margin, picked, onPick }) {
  const svg = useRef(null);
  const circles = useMemo(() => (dots ? dots.rows.map((r) => ({ x: r[0], y: r[1], votes: r[2], winner: r[3], margin: r[4], fips: r[5], st: r[6], name: r[7], r: dotRadius(r[2], dots.national_total, DOT_K) })) : []), [dots]);
  if (!geo || !dots) return null;
  const cls = (c) => (color === "winner" ? `cd-dot cd-colored ${margin ? resultClass(c.winner, c.margin) : `cd-${c.winner}`}` : "cd-dot");

  const pick = (e) => {
    const s = svg.current;
    const pt = s.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(s.getScreenCTM().inverse());
    // Smallest circle containing the point; otherwise the nearest edge within about 8 screen pixels.
    const slack = 8 * (geo.width / s.getBoundingClientRect().width);
    let best = null;
    for (const c of circles) {
      const d = Math.hypot(c.x - p.x, c.y - p.y) - c.r;
      if (d > slack) continue;
      const score = d <= 0 ? c.r - 1e6 : d;
      if (!best || score < best.score) best = { c, score };
    }
    onPick(best ? best.c : null);
  };
  const sel = picked && circles.find((c) => c.fips === picked);

  return (
    <svg ref={svg} className="cd-map" viewBox={`0 0 ${geo.width} ${geo.height}`} onClick={pick} role="img"
      aria-label={tr(`Map with one circle per county; each circle's area is in proportion to the ballots cast there in ${dots.year}.${color === "winner" ? " Circles are colored by the county's winner." : ""} The figures for each state are in the table above.`,
        `Mapa con un círculo por condado; el área de cada círculo es proporcional a las boletas emitidas allí en ${dots.year}.${color === "winner" ? " Los círculos se colorean según el ganador del condado." : ""} Las cifras de cada estado están en la tabla de arriba.`)}>
      {Object.entries(geo.states).map(([st, s]) => <path key={st} className="cd-state" d={s.d} />)}
      {circles.map((c) => <circle key={c.fips} className={cls(c)} cx={c.x} cy={c.y} r={c.r.toFixed(2)} />)}
      {sel && <circle className="cd-picked" cx={sel.x} cy={sel.y} r={Math.max(sel.r, 3).toFixed(2)} />}
    </svg>
  );
}
