import { useMemo, useRef, useState } from "react";
import { tr } from "../lib/lang.js";

// Equal-population view: one same-size hexagon per House district (public/maps/tiles.json, built by
// scripts/maps/tiles.mjs), so each tile stands for about the same number of people. Tiles are grouped
// into state blocks with a heavier outline. Keyboard: Tab reaches the tiles once; arrow keys move between
// them; Enter or Space opens the district, as a click does.
const R = 16;                       // hexagon radius in drawing units
const W = Math.sqrt(3) * R;
const PAD = 6;
const pos = (col, row) => [PAD + W / 2 + W * (col + 0.5 * (row & 1)), PAD + R + 1.5 * R * row];
const corner = (x, y, i) => { const a = ((60 * i - 30) * Math.PI) / 180; return [x + R * Math.cos(a), y + R * Math.sin(a)]; };
const hexPath = (x, y) => `M${[0, 1, 2, 3, 4, 5].map((i) => corner(x, y, i).map((v) => v.toFixed(2)).join(",")).join("L")}Z`;
// Neighbor across edge i (between corners i and i+1), odd-r offset grid.
const across = (c, r, i) => {
  const odd = r & 1;
  return [[c + 1, r], odd ? [c + 1, r + 1] : [c, r + 1], odd ? [c, r + 1] : [c - 1, r + 1], [c - 1, r], odd ? [c, r - 1] : [c - 1, r - 1], odd ? [c + 1, r - 1] : [c, r - 1]][i];
};

export default function EqualPopMap({ layout, congress, style, label, selected, mine, onSelect }) {
  const set = layout?.congresses?.[congress];
  const [focusKey, setFocusKey] = useState(null);
  // On narrow screens the whole country fits the width (tiles too small for labels); "Larger tiles"
  // switches to labeled tiles that scroll sideways.
  const [zoomed, setZoomed] = useState(false);
  const refs = useRef(new Map());
  const tiles = useMemo(() => (set ? [...set.tiles, ...set.delegates.map((d) => ({ ...d, delegate: true }))] : []), [set]);
  const at = useMemo(() => new Map(tiles.filter((t) => !t.delegate).map((t) => [`${t.col},${t.row}`, t])), [tiles]);
  // State outlines: every tile edge whose neighbor is another state or empty.
  const borders = useMemo(() => {
    let d = "";
    for (const t of tiles) {
      const [x, y] = pos(t.col, t.row);
      for (let i = 0; i < 6; i++) {
        const n = t.delegate ? null : at.get(across(t.col, t.row, i).join(","));
        if (n && n.st === t.st) continue;
        const [a, b] = [corner(x, y, i), corner(x, y, (i + 1) % 6)];
        d += `M${a[0].toFixed(2)},${a[1].toFixed(2)}L${b[0].toFixed(2)},${b[1].toFixed(2)}`;
      }
    }
    return d;
  }, [tiles, at]);
  if (!set) return null;

  const width = PAD * 2 + W * (layout.cols + 0.5);
  const height = PAD * 2 + 2 * R + 1.5 * R * layout.delegateRow;
  const keyOf = (t) => `${t.st}-${t.cd}`;
  const active = focusKey ?? (selected ? `${selected.st}-${selected.cd}` : null) ?? keyOf(tiles[0]);
  // Arrow keys: the nearest tile in that direction.
  const move = (t, dx, dy) => {
    const [x0, y0] = pos(t.col, t.row);
    let best = null;
    for (const u of tiles) {
      if (u === t) continue;
      const [x, y] = pos(u.col, u.row);
      const along = (x - x0) * dx + (y - y0) * dy;
      if (along <= 1) continue;
      const side = Math.abs((x - x0) * dy - (y - y0) * dx);
      const score = along + 2.5 * side;
      if (!best || score < best.score) best = { u, score };
    }
    if (best) { const k = keyOf(best.u); setFocusKey(k); refs.current.get(k)?.focus(); }
  };
  const onKey = (e, t) => {
    const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    if (dir) { e.preventDefault(); move(t, ...dir); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(t); }
  };
  const delegateLabelY = pos(0, set.delegates[0]?.row ?? layout.delegateRow)[1] - R - 3;

  return (
    <>
    <div className="hexmap-zoom">
      <button type="button" className="link fine" aria-pressed={zoomed} onClick={() => setZoomed((z) => !z)}>
        {zoomed ? tr("Fit the whole map on screen", "Ajustar todo el mapa a la pantalla") : tr("Larger tiles with labels (scroll sideways)", "Casillas más grandes con etiquetas (desplácese hacia los lados)")}
      </button>
    </div>
    <div className={`hexmap-scroll${zoomed ? " zoomed" : ""}`}>
      <svg className="hexmap" viewBox={`0 0 ${width.toFixed(1)} ${height.toFixed(1)}`} role="group"
        aria-label={tr("Equal-population map: one tile per House district. Use the arrow keys to move between districts and Enter to open one.",
          "Mapa de población igual: una casilla por distrito de la Cámara. Use las flechas para moverse entre distritos y Enter para abrir uno.")}>
        {tiles.map((t) => {
          const k = keyOf(t);
          const [x, y] = pos(t.col, t.row);
          const s = style(t);
          const isSel = selected && selected.st === t.st && selected.cd === t.cd;
          const isMine = mine && mine.st === t.st && mine.cd === t.cd;
          return (
            <g key={k} ref={(el) => (el ? refs.current.set(k, el) : refs.current.delete(k))} className={`hex${isSel ? " hex-selected" : ""}${isMine ? " hex-mine" : ""}`}
              role="button" tabIndex={k === active ? 0 : -1} aria-label={label(t)} aria-pressed={Boolean(isSel)}
              onClick={() => { setFocusKey(k); onSelect(t); }} onKeyDown={(e) => onKey(e, t)} onFocus={() => setFocusKey(k)}>
              <title>{label(t)}</title>
              <path className="hex-shape" d={hexPath(x, y)} style={{ fill: s.fill }} />
              <text x={x} y={t.cd || s.tag ? y - 2.5 : y + 3} className="hex-st" style={{ fill: s.ink }}>{t.st}</text>
              {t.cd || s.tag ? <text x={x} y={y + 8} className="hex-cd" style={{ fill: s.ink }}>{[t.cd || "", s.tag].filter(Boolean).join(" ")}</text> : null}
            </g>
          );
        })}
        <path className="hexmap-borders" d={borders} />
        {tiles.filter((t) => {
          const isSel = selected && selected.st === t.st && selected.cd === t.cd;
          return isSel || (mine && mine.st === t.st && mine.cd === t.cd);
        }).map((t) => {
          const [x, y] = pos(t.col, t.row);
          const isSel = selected && selected.st === t.st && selected.cd === t.cd;
          return <path key={`o-${t.st}-${t.cd}`} className={isSel ? "hex-outline-selected" : "hex-outline-mine"} d={hexPath(x, y)} />;
        })}
        {set.delegates.length > 0 && (
          <text x={PAD} y={delegateLabelY} className="hexmap-note">
            {tr("Non-voting delegates (seats not apportioned by population)", "Delegados sin voto (escaños no asignados según la población)")}
          </text>
        )}
      </svg>
    </div>
    {set.delegates.length > 0 && !zoomed && (
      <p className="fine hexmap-deleg-note">{tr("Bottom row: non-voting delegates (seats not apportioned by population).", "Fila inferior: delegados sin voto (escaños no asignados según la población).")}</p>
    )}
    </>
  );
}
