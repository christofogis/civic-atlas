import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { feature } from "topojson-client";
import { useLang } from "../lib/i18n.jsx";
import { Disclosure } from "./Fold.jsx";
import { stateName } from "../lib/format.js";
import { congressOn } from "../../lib/congress.js";
import { nextDistrict, districtLabel, tigerFile } from "../../lib/redistrict.js";
import LearnLink from "./LearnLink.jsx";

// "Your district is changing": in a state whose House lines change with the next Congress, the
// address's current district (from the lookup) and its district from Jan 3, 2027 (found here, on
// the Census lines in public/maps/cd120, or from Geocodio when GEOCODIO_CD120 is on and the lookup
// returns next_districts). Names no future representative: members-elect aren't in
// our data until they're sworn in. The point comes from the lookup response and stays in memory.
const NEXT = 120;
const START = "2027-01-03";
const CB119 = "https://www2.census.gov/geo/tiger/GENZ2025/shp/cb_2025_us_cd119_500k.zip";

const loadTopo = async (url) => {
  const topo = await (await fetch(url)).json();
  return feature(topo, Object.values(topo.objects)[0]).features;
};

// Fit outlines into a small SVG: equirectangular, scaled by cos(latitude) so shapes aren't stretched.
// The view covers each district's largest part (so offshore islands don't shrink the mainland to a
// speck; they're still drawn, just outside the view) and the address. Near a line, it zooms to about
// 2 km around the address instead, so the line in question is visible.
const polysOf = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);
function frame(features, point, nearLine, width = 320, maxHeight = 220, pad = 8) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = ([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  if (nearLine && point) {
    const dLat = 0.018, dLng = 0.018 / Math.cos((point.lat * Math.PI) / 180);
    add([point.lng - dLng, point.lat - dLat]); add([point.lng + dLng, point.lat + dLat]);
  } else {
    for (const f of features) {
      const parts = polysOf(f.geometry).map((p) => {
        let a = [Infinity, Infinity, -Infinity, -Infinity];
        for (const [x, y] of p[0]) a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)];
        return a;
      });
      const big = parts.reduce((b, a) => ((a[2] - a[0]) * (a[3] - a[1]) > (b[2] - b[0]) * (b[3] - b[1]) ? a : b), parts[0]);
      if (big) { add([big[0], big[1]]); add([big[2], big[3]]); }
    }
    if (point) add([point.lng, point.lat]);
  }
  if (!Number.isFinite(x0)) return null;
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  const w = Math.max((x1 - x0) * k, 1e-6), h = Math.max(y1 - y0, 1e-6);
  const s = Math.min((width - 2 * pad) / w, (maxHeight - 2 * pad) / h);
  const height = Math.round(h * s + 2 * pad);
  const xy = ([x, y]) => [pad + (x - x0) * k * s + ((width - 2 * pad) - w * s) / 2, pad + (y1 - y) * s];
  const path = (f) => {
    return polysOf(f.geometry).flatMap((p) => p.map((ring) => `M${ring.map((c) => xy(c).map((v) => v.toFixed(1)).join(" ")).join("L")}Z`)).join("");
  };
  return { width, height, path, dot: point ? xy([point.lng, point.lat]) : null };
}

export default function NewDistrict({ result }) {
  const { t } = useLang();
  const [state, setState] = useState(null); // { info, old, next } once loaded
  const st = result.state;
  const congressNow = result.congress ?? congressOn();

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const meta = await (await fetch("/maps/meta.json")).json();
        const exactNext = result.next_districts ?? null;
        const base = { state: st, changed: meta.changed120 ?? [], congressNow, nextCongress: NEXT, districtsNow: result.districts, approximate: result.approximate, exactNext };
        const first = nextDistrict({ ...base, point: null });
        if (!first || !result.point) { if (live) setState({ info: first, exact: Boolean(exactNext) }); return; }
        const [f120, f119] = await Promise.all([loadTopo(`/maps/cd${NEXT}/${st}.json`), loadTopo(`/maps/cd${NEXT - 1}/${st}.json`)]);
        // With Geocodio's answer (exactNext) the polygons are only drawn; otherwise they decide.
        const info = exactNext ? first : nextDistrict({ ...base, point: result.point, features: f120 });
        const nextCds = info.kind === "known" ? [info.next] : info.kind === "near_line" ? info.candidates : [];
        if (live) setState({
          info, exact: Boolean(exactNext),
          old: f119.filter((f) => f.properties.cd === info.now),
          next: f120.filter((f) => nextCds.includes(f.properties.cd)),
        });
      } catch { if (live) setState({ info: null }); }
    })();
    return () => { live = false; };
  }, [st, congressNow, result.point, result.districts, result.approximate, result.next_districts]);

  const info = state?.info;
  if (!info) return null;
  const now = info.now != null ? districtLabel(st, info.now) : null;
  const when = t("Jan 3, 2027", "el 3 de enero de 2027");
  const fig = (info.kind === "known" || info.kind === "near_line") && state.old && state.next ? frame([...state.old, ...state.next], result.point, info.kind === "near_line") : null;
  const nextList = info.kind === "near_line" ? info.candidates.map((c) => districtLabel(st, c)) : [];
  const orEs = (list) => list.join(" o "), orEn = (list) => list.join(" or ");

  const tiger = tigerFile(st);
  const source = (
    <p className="fine">
      {t("District lines: U.S. Census Bureau, ", "Líneas de distrito: Oficina del Censo de EE. UU., ")}
      {tiger && <a href={tiger.url} rel="noopener">TIGER/Line 2026 {tiger.name}</a>}
      {t(" (from Jan 3, 2027, clipped to the state land outline) and ", " (desde el 3 de enero de 2027, recortado al contorno terrestre del estado) y ")}
      <a href={CB119} rel="noopener">cb_2025_us_cd119_500k</a>
      {state.exact
        ? t(" (now), simplified for display. Both district numbers come from the address lookup. ", " (actual), simplificados para mostrarlos. Ambos números de distrito vienen de la búsqueda de la dirección. ")
        : t(" (now), simplified for display. Your current district comes from the address lookup; the new one is found in your browser from the simplified lines. ",
          " (actual), simplificados para mostrarlos. Su distrito actual viene de la búsqueda de la dirección; el nuevo se calcula en su navegador con las líneas simplificadas. ")}
      <Link to="/methods#new-lines">{t("How this works", "Cómo funciona")}</Link>
      {" · "}
      <Link to={`/map?state=${st}`}>{t("See the new lines on the map", "Ver las nuevas líneas en el mapa")}</Link>
    </p>
  );

  return (
    <section className="new-district notice" aria-label={t("House district lines change Jan 3, 2027", "Las líneas de los distritos de la Cámara cambian el 3 de enero de 2027")}>
      {info.kind === "known" && !info.same && (
        <p><strong>{t(`From ${when}, this address is in ${districtLabel(st, info.next)} (now ${now}).`, `Desde ${when}, esta dirección estará en el distrito ${districtLabel(st, info.next)} (ahora ${now}).`)}</strong></p>
      )}
      {info.kind === "known" && info.same && (
        <p><strong>{t(`From ${when}, this address is still in ${now}, but the district's lines change.`, `Desde ${when}, esta dirección sigue en el distrito ${now}, pero las líneas del distrito cambian.`)}</strong></p>
      )}
      {info.kind === "near_line" && (
        <p><strong>{t(`From ${when}, this address is in ${orEn(nextList)} (now ${now}).`, `Desde ${when}, esta dirección estará en el distrito ${orEs(nextList)} (ahora ${now}).`)}</strong>{" "}
          {t("It is close to the line between them, closer than our simplified map lines can settle. Your county elections office can confirm which one.",
            "Está cerca de la línea entre ellos, más de lo que nuestras líneas simplificadas pueden resolver. La oficina electoral de su condado puede confirmar cuál.")}</p>
      )}
      {info.kind === "unplaced" && (
        <p>{t(`House district lines change on ${when}. This address (now in ${now}) falls outside the simplified lines we use for the new districts, which happens near a coast or a state line, so we can't say which new district it is in. Your county elections office can confirm.`,
          `Las líneas de los distritos de la Cámara cambian ${when}. Esta dirección (ahora en el distrito ${now}) queda fuera de las líneas simplificadas que usamos para los nuevos distritos, lo que pasa cerca de la costa o de un límite estatal, así que no podemos decir en qué distrito nuevo está. La oficina electoral de su condado puede confirmarlo.`)}</p>
      )}
      {info.kind === "unplaced" && source}
      {info.kind === "needs_address" && (
        <p>{t(`${stateName(st)}'s House district lines change on ${when}. Look up a full street address to see which new district it is in.`,
          `Las líneas de los distritos de la Cámara de ${stateName(st)} cambian ${when}. Busque una dirección completa para ver en qué distrito nuevo queda.`)}</p>
      )}

      {(info.kind === "known" || info.kind === "near_line") && (
        <Disclosure title={t("See the old and new lines", "Ver las líneas anteriores y nuevas")} className="new-district-more">
          <p>{t(`The representative elected for the new district takes office on ${when} and is listed here once the official member list adds the new terms.`,
            `El representante elegido para el nuevo distrito asume el cargo ${when} y aparecerá aquí cuando la lista oficial de miembros agregue los nuevos períodos.`)}</p>
          {fig && (
            <figure className="new-district-map">
              <svg viewBox={`0 0 ${fig.width} ${fig.height}`} width="100%" role="img" overflow="hidden"
                aria-label={info.kind === "known"
                  ? t(`Map: the outline of ${now} now and of ${districtLabel(st, info.next)} from ${when}, with this address marked.`, `Mapa: el contorno del distrito ${now} actual y del ${districtLabel(st, info.next)} desde ${when}, con esta dirección marcada.`)
                  : t(`Map: the outline of ${now} now and of ${orEn(nextList)} from ${when}, with this address marked.`, `Mapa: el contorno del distrito ${now} actual y del ${orEs(nextList)} desde ${when}, con esta dirección marcada.`)}>
                {state.next.map((f, i) => <path key={`n${i}`} d={fig.path(f)} className="nd-next" fillRule="evenodd" />)}
                {state.old.map((f, i) => <path key={`o${i}`} d={fig.path(f)} className="nd-old" fillRule="evenodd" />)}
                {fig.dot && <circle cx={fig.dot[0]} cy={fig.dot[1]} r="5" className="nd-dot" />}
              </svg>
              <figcaption className="fine nd-legend">
                <span className="nd-key"><svg width="28" height="10" aria-hidden="true"><line x1="1" y1="5" x2="27" y2="5" className="nd-next-line" /></svg>
                  {info.kind === "known" ? t(`Solid line: ${districtLabel(st, info.next)} from ${when}`, `Línea continua: ${districtLabel(st, info.next)} desde ${when}`)
                    : t(`Solid lines: ${orEn(nextList)} from ${when}`, `Líneas continuas: ${orEs(nextList)} desde ${when}`)}</span>
                <span className="nd-key"><svg width="28" height="10" aria-hidden="true"><line x1="1" y1="5" x2="27" y2="5" className="nd-old" /></svg>
                  {t(`Dashed line: ${now} now (until ${when})`, `Línea discontinua: ${now} actual (hasta ${when})`)}</span>
                <span className="nd-key"><svg width="28" height="10" aria-hidden="true"><circle cx="14" cy="5" r="4" className="nd-dot" /></svg>
                  {t("Dot: this address (approximate)", "Punto: esta dirección (aproximada)")}</span>
              </figcaption>
            </figure>
          )}
          {source}
        </Disclosure>
      )}
      <LearnLink topic="elections-and-voting" />
    </section>
  );
}
