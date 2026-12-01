// Map page view and shading options, and the people-per-square-mile scale. Plain JS so tests can
// import it. Colors live in styles.css (--dens-0 … --dens-5, light and dark); this file has the steps.

export const VIEWS = ["geo", "equal"];          // geographic map; equal-population tiles
export const SHADES = ["none", "party", "density"];

// ?view=equal&shade=density. Defaults (geographic, no shading) are left out of the URL.
// The older ?color=party link still opens party shading.
export function readMapParams(params) {
  const view = VIEWS.includes(params.get("view")) ? params.get("view") : "geo";
  const s = params.get("shade");
  const shade = SHADES.includes(s) ? s : params.get("color") === "party" ? "party" : "none";
  return { view, shade };
}
export function writeMapParams(params, { view, shade }) {
  const next = new URLSearchParams(params);
  next.delete("color");
  if (view && view !== "geo") next.set("view", view); else next.delete("view");
  if (shade && shade !== "none") next.set("shade", shade); else next.delete("shade");
  return next;
}

// People per square mile of land, in steps of about five times (a log scale): six classes.
export const DENSITY_BREAKS = [10, 50, 200, 1000, 5000];
export const densityClass = (v) => (Number.isFinite(v) && v >= 0 ? DENSITY_BREAKS.filter((b) => v >= b).length : null);
// Legend labels: "Under 10", "10–50", …, "5,000 or more".
export function densityLabels(fmt = (n) => n.toLocaleString("en-US"), words = { under: "Under", more: "or more" }) {
  const b = DENSITY_BREAKS;
  return [`${words.under} ${fmt(b[0])}`, ...b.slice(0, -1).map((x, i) => `${fmt(x)}–${fmt(b[i + 1])}`), `${fmt(b[b.length - 1])} ${words.more}`];
}

// Text color for a label on a filled tile: the site's dark ink or white, whichever contrasts more.
const lum = (hex) => {
  const h = hex.replace("#", "").trim();
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const INK_DARK = "#18212b", INK_LIGHT = "#ffffff";
export const inkOn = (fill) => (/^#[0-9a-f]{6}$/i.test(String(fill).trim()) && contrast(fill, INK_DARK) >= contrast(fill, INK_LIGHT) ? INK_DARK : INK_LIGHT);
