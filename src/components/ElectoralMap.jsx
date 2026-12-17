import { useMemo, useRef, useState } from "react";
import { tr } from "../lib/lang.js";
import { districtTiles } from "../lib/electoral.js";

// Electoral College map (/electoral-college), drawn as SVG from files built by scripts/maps/electoral.mjs:
// - "geo": state outlines (public/maps/electoral-geo.json), each labeled with its electoral votes; states
//   too small for a label inside get a line out to a label in a column east of the coast.
// - "sized": one same-size hexagon per electoral vote (public/maps/electoral-tiles.json), grouped into a
//   block per state placed roughly where the state is, labeled with its count.
// Shading (optional) is a class from 0 to 5 per state, given by the page; colors are CSS variables, so light
// and dark themes each have their own. No party colors here.
// Keyboard: Tab reaches the map once; arrow keys move to the nearest state in that direction; Enter or
// Space shows the state's figures, as a click does. The table under the map has every figure too.
const R = 10;                       // hexagon radius
const W = Math.sqrt(3) * R;
const PAD = 4;
const hexPos = (col, row) => [PAD + W / 2 + W * (col + 0.5 * (row & 1)), PAD + R + 1.5 * R * row];
const corner = (x, y, i) => { const a = ((60 * i - 30) * Math.PI) / 180; return [x + R * Math.cos(a), y + R * Math.sin(a)]; };
const hexPath = (x, y) => `M${[0, 1, 2, 3, 4, 5].map((i) => corner(x, y, i).map((v) => v.toFixed(2)).join(",")).join("L")}Z`;
// Neighbor across edge i (between corners i and i+1), odd-r offset grid.
const across = (c, r, i) => {
  const odd = r & 1;
  return [[c + 1, r], odd ? [c + 1, r + 1] : [c, r + 1], odd ? [c, r + 1] : [c - 1, r + 1], [c - 1, r], odd ? [c, r - 1] : [c - 1, r - 1], odd ? [c + 1, r - 1] : [c, r - 1]][i];
};

export default function ElectoralMap({ view, geo, tiles, byState, look, label, selected, onSelect }) {
  const [focusSt, setFocusSt] = useState(null);
  // On phones the whole sized map fits the width; "Larger map" switches to bigger tiles that scroll sideways.
  const [zoomed, setZoomed] = useState(false);
  const refs = useRef(new Map());

  // Sized view: tiles by state, state outlines (tile edges whose neighbor is another state or empty).
  const sized = useMemo(() => {
    if (!tiles) return null;
    const at = new Map(tiles.tiles.map((t) => [`${t.col},${t.row}`, t]));
    const byStTiles = {}, edges = {};
    for (const t of tiles.tiles) {
      const [x, y] = hexPos(t.col, t.row);
      (byStTiles[t.st] ??= []).push({ d: hexPath(x, y), col: t.col, row: t.row, x, y });
      for (let i = 0; i < 6; i++) {
        const n = at.get(across(t.col, t.row, i).join(","));
        if (n && n.st === t.st) continue;
        const [a, b] = [corner(x, y, i), corner(x, y, (i + 1) % 6)];
        edges[t.st] = (edges[t.st] ?? "") + `M${a[0].toFixed(2)},${a[1].toFixed(2)}L${b[0].toFixed(2)},${b[1].toFixed(2)}`;
      }
    }
    const labels = Object.fromEntries(Object.entries(tiles.labels).map(([st, [c, r]]) => [st, hexPos(c, r)]));
    return { byStTiles, edges, borders: Object.values(edges).join(""), labels, width: PAD * 2 + W * (tiles.cols + 0.5), height: PAD * 2 + 2 * R + 1.5 * R * (tiles.rows - 1) };
  }, [tiles]);

  const isGeo = view === "geo";
  if (isGeo ? !geo : !sized) return null;
  const states = Object.keys(byState).filter((st) => (isGeo ? geo.states[st] : sized.byStTiles[st]));
  const anchor = (st) => (isGeo ? geo.states[st].callout ?? geo.states[st].label : sized.labels[st]);
  const active = focusSt ?? selected ?? [...states].sort((a, b) => anchor(a)[1] - anchor(b)[1] || anchor(a)[0] - anchor(b)[0])[0];

  // Arrow keys: the nearest state in that direction, by label position.
  const move = (st, dx, dy) => {
    const [x0, y0] = anchor(st);
    let best = null;
    for (const u of states) {
      if (u === st) continue;
      const [x, y] = anchor(u);
      const along = (x - x0) * dx + (y - y0) * dy;
      if (along <= 1) continue;
      const score = along + 2.5 * Math.abs((x - x0) * dy - (y - y0) * dx);
      if (!best || score < best.score) best = { u, score };
    }
    if (best) { setFocusSt(best.u); refs.current.get(best.u)?.focus(); }
  };
  const onKey = (e, st) => {
    const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    if (dir) { e.preventDefault(); move(st, ...dir); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(st); }
  };
  const cls = (st) => `ec-state ${look(st).cls}${st === selected ? " ec-selected" : ""}`;
  // Two lines: state and electoral votes; with results shading, "TX 40" and the margin ("R+14").
  // On the sized map the tile count already shows the electoral votes, so results labels are "TX" and "R+14".
  const lines = (st) => { const { sub, ev: evThen } = look(st); const ev = evThen ?? byState[st].electoral_votes; return sub ? [isGeo ? `${st} ${ev}` : st, sub] : [st, String(ev)]; };
  // The words drawn on the state, as they appear: its accessible name starts with them (WCAG 2.5.3,
  // label in name), so a voice user can say what they see; the full description follows. The two
  // drawn lines are separate tspans, so a space between them keeps "TX 40" from reading as "TX40".
  const shown = (st) => {
    if (isGeo && geo.states[st].callout) { const { ev, sub } = look(st); return `${st} ${ev ?? byState[st].electoral_votes}${sub ? ` ${sub}` : ""}`; }
    return lines(st).join(" ");
  };
  const common = (st) => ({
    ref: (el) => (el ? refs.current.set(st, el) : refs.current.delete(st)),
    className: cls(st), role: "button", tabIndex: st === active ? 0 : -1, "aria-label": `${shown(st)}. ${label(st)}`, "aria-pressed": st === selected,
    onClick: () => { setFocusSt(st); onSelect(st); }, onKeyDown: (e) => onKey(e, st), onFocus: () => setFocusSt(st),
  });
  const aria = tr("Use the arrow keys to move between states and Enter to show a state's figures. The table below lists every state.",
    "Use las flechas para moverse entre estados y Enter para ver las cifras de un estado. La tabla de abajo enumera todos los estados.");

  if (isGeo) {
    return (
      <svg className="ec-map ec-geo" viewBox={`0 0 ${geo.width} ${geo.height}`} role="group"
        aria-label={tr(`Map of the states, each labeled with its electoral votes. ${aria}`, `Mapa de los estados, cada uno con sus votos electorales. ${aria}`)}>
        {states.map((st) => {
          const s = geo.states[st];
          const ev = byState[st].electoral_votes;
          return (
            <g key={st} {...common(st)}>
              <title>{label(st)}</title>
              <path className="ec-shape" d={s.d} />
              {s.callout ? (
                <>
                  <line className="ec-leader" x1={s.label[0]} y1={s.label[1]} x2={s.callout[0] - 6} y2={s.callout[1] - 4} />
                  <circle className="ec-dot" cx={s.label[0]} cy={s.label[1]} r="2.2" />
                  <text className="ec-callout" x={s.callout[0]} y={s.callout[1]}><tspan className="ec-st">{st}</tspan> <tspan className="ec-n">{look(st).ev ?? ev}{look(st).sub ? ` ${look(st).sub}` : ""}</tspan></text>
                </>
              ) : (
                <text className="ec-label" x={s.label[0]} y={s.label[1]}>
                  <tspan className="ec-st" x={s.label[0]} dy="-0.15em">{lines(st)[0]}</tspan>{" "}
                  <tspan className="ec-n" x={s.label[0]} dy="1.05em">{lines(st)[1]}</tspan>
                </text>
              )}
            </g>
          );
        })}
        {selected && geo.states[selected] && <path className="ec-outline" d={geo.states[selected].d} />}
      </svg>
    );
  }
  return (
    <>
    <p className="ec-zoom"><button type="button" className="link fine" aria-pressed={zoomed} onClick={() => setZoomed((z) => !z)}>
      {zoomed ? tr("Fit the whole map on screen", "Ajustar todo el mapa a la pantalla") : tr("Larger map (scroll sideways)", "Mapa más grande (desplácese hacia los lados)")}
    </button></p>
    <div className={`ec-scroll-x${zoomed ? " zoomed" : ""}`}>
    <svg className="ec-map ec-sized" viewBox={`0 0 ${sized.width.toFixed(1)} ${sized.height.toFixed(1)}`} role="group"
      aria-label={tr(`Map with one same-size hexagon per electoral vote, 538 in all, grouped by state. ${aria}`, `Mapa con un hexágono del mismo tamaño por cada voto electoral, 538 en total, agrupados por estado. ${aria}`)}>
      {states.map((st) => {
        const [x, y] = sized.labels[st];
        const own = sized.byStTiles[st];
        const district = districtTiles(st, own, look(st).districts);
        const small = own.length <= 4;
        return (
          <g key={st} {...common(st)}>
            <title>{label(st)}</title>
            {own.map((t, i) => <path key={i} className={`ec-shape ec-hex${district.has(t) ? ` ec-district ${district.get(t).cls}` : ""}`} d={t.d} />)}
            {[...district].map(([t, d]) => <text key={`d${d.cd}`} aria-hidden="true" className={`ec-district-letter ${d.cls}`} x={t.x} y={t.y + 3}>{d.party}</text>)}
            <text className={`ec-label${small ? " ec-small" : ""}`} x={x} y={y}>
              <tspan className="ec-st" x={x} dy="-0.15em">{lines(st)[0]}</tspan>{" "}
              <tspan className="ec-n" x={x} dy="1.05em">{lines(st)[1]}</tspan>
            </text>
          </g>
        );
      })}
      <path className="ec-borders" d={sized.borders} />
      {selected && sized.byStTiles[selected] && <path className="ec-outline" d={sized.edges[selected]} />}
    </svg>
    </div>
    </>
  );
}
