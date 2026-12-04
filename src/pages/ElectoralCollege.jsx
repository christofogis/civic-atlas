import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useLang } from "../lib/i18n.jsx";
import { locale, tr } from "../lib/lang.js";
import { stateName } from "../lib/format.js";
import ElectoralMap from "../components/ElectoralMap.jsx";
import CountyDots from "../components/CountyDots.jsx";
import { readParams, writeParams, electoralRows, nationalAverage, ratioText, sortRows, peopleClass, peopleLabels, RESULT_YEARS, marginLabels, marginText, resultClass, sizedYears } from "../lib/electoral.js";

// /electoral-college: how many electoral votes each state and DC has for the 2024 and 2028 elections, on a
// geographic map or a map sized by electoral votes, with people per electoral vote and a short account of
// how the process works. Data: public/data/electoral.json (National Archives allocation, Census Bureau 2020
// populations); map files from scripts/maps/electoral.mjs. Methods: /methods#electoral.
const ARCHIVES = "https://www.archives.gov/electoral-college/allocation";
const ARCHIVES_DATES = "https://www.archives.gov/electoral-college/key-dates";
const ARCHIVES_FAQ = "https://www.archives.gov/electoral-college/faq";
const ECRA = "https://www.govinfo.gov/app/details/PLAW-117publ328";
const USC = (s) => `https://www.govinfo.gov/content/pkg/USCODE-2023-title3/html/USCODE-2023-title3-chap1-sec${s}.htm`;
const MAINE = "https://legislature.maine.gov/statutes/21-A/title21-Asec802.html";
const MAINE_805 = "https://legislature.maine.gov/statutes/21-A/title21-Asec805.html";
const NEBRASKA = "https://nebraskalegislature.gov/laws/statutes.php?statute=32-710";
const NEBRASKA_1038 = "https://nebraskalegislature.gov/laws/statutes.php?statute=32-1038";

const Src = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;
const num = (n) => Math.round(n).toLocaleString(locale());

export default function ElectoralCollege() {
  const { t, lang } = useLang();
  const [params, setParams] = useSearchParams();
  const [opts, setOpts] = useState(() => readParams(params));
  const { view, shade, year, dots, margin } = opts;
  const [pres, setPres] = useState(null);
  const [countyDots, setCountyDots] = useState({});
  const [county, setCounty] = useState(null);
  const [data, setData] = useState(undefined);
  const [geo, setGeo] = useState(null);
  const [tiles, setTiles] = useState(null);
  const [selected, setSelected] = useState(() => (/^[A-Z]{2}$/.test(params.get("state") ?? "") ? params.get("state") : null));
  const [sort, setSort] = useState({ key: "name", dir: "asc" });

  useEffect(() => { document.title = t("The Electoral College · Civic Atlas", "El Colegio Electoral · Civic Atlas"); }, [lang]);
  useEffect(() => { fetch("/data/electoral.json").then((r) => r.json()).then(setData).catch(() => setData(null)); }, []);
  useEffect(() => { if (view === "geo" && !geo) fetch("/maps/electoral-geo.json").then((r) => r.json()).then(setGeo).catch(() => {}); }, [view, geo]);
  useEffect(() => { if (shade === "results" && !pres) fetch("/data/presidential/states.json").then((r) => r.json()).then(setPres).catch(() => setPres(false)); }, [shade, pres]);
  useEffect(() => { if (!geo) fetch("/maps/electoral-geo.json").then((r) => r.json()).then(setGeo).catch(() => {}); }, [geo]);
  useEffect(() => {
    if (countyDots[year] !== undefined) return;
    fetch(`/maps/county-dots-${year}.json`).then((r) => (r.ok ? r.json() : false)).catch(() => false).then((d) => setCountyDots((x) => ({ ...x, [year]: d })));
  }, [year, countyDots]);
  useEffect(() => { if (view === "sized" && !tiles) fetch("/maps/electoral-tiles.json").then((r) => r.json()).then(setTiles).catch(() => {}); }, [view, tiles]);

  const rows = useMemo(() => (data ? electoralRows(data.states) : []), [data]);
  const byState = useMemo(() => Object.fromEntries(rows.map((r) => [r.st, r])), [rows]);
  const avg = data ? nationalAverage(data.states) : null;
  const sorted = useMemo(() => sortRows(rows, sort.key, sort.dir, (r) => stateName(r.st)), [rows, sort, lang]);

  const urlFor = (o, st) => { const p = writeParams(new URLSearchParams(), o); if (st) p.set("state", st); return p; };
  const setOpt = (patch) => { const o = { ...opts, ...patch }; setOpts(o); setParams(urlFor(o, selected), { replace: true, preventScrollReset: true }); };
  const select = (st) => { setSelected(st); setParams(urlFor(opts, st), { replace: true, preventScrollReset: true }); };

  const perVoteText = (r) => tr(`${num(r.perVote)} people per electoral vote, ${ratioText(r.ratio)}× the national average`, `${num(r.perVote)} personas por voto electoral, ${ratioText(r.ratio)} veces el promedio nacional`);
  // The sized map shows only years whose electoral votes fit today's tiles; others are on the geographic map.
  const sizedOk = useMemo(() => (pres && data ? sizedYears(pres, data.states) : []), [pres, data]);
  const yearsHere = view === "sized" ? sizedOk : RESULT_YEARS;
  const resYear = yearsHere.includes(year) ? year : yearsHere[0];
  const yearRes = shade === "results" && pres && resYear ? pres.years?.[resYear] : null;
  const evText = (ev) => Object.entries(ev).map(([p, n]) => `${p} ${n}`).join(", ");
  const resultText = (st) => {
    const x = yearRes?.states?.[st];
    if (!x) return "";
    const ds = (yearRes.districts?.[st] ?? []).map((d) => tr(`District ${d.cd}: ${marginText(d.winner, d.margin)}`, `Distrito ${d.cd}: ${marginText(d.winner, d.margin)}`)).join("; ");
    return tr(`${resYear}: ${x.winner} won the statewide vote by ${x.margin} points; electoral votes cast: ${evText(x.ev)}.`, `${resYear}: ${x.winner} ganó el voto estatal por ${x.margin} puntos; votos electorales emitidos: ${evText(x.ev)}.`) + (ds ? ` ${ds}.` : "");
  };
  const label = (st) => {
    const r = byState[st];
    return tr(`${stateName(st)}: ${r.electoral_votes} electoral votes. ${perVoteText(r)}. `, `${stateName(st)}: ${r.electoral_votes} votos electorales. ${perVoteText(r)}. `) + resultText(st);
  };
  const look = (st) => {
    if (shade === "people") return { cls: `ec-s${peopleClass(byState[st]?.perVote)}` };
    const x = yearRes?.states?.[st];
    if (!x) return { cls: "ec-sn" };
    // Maine and Nebraska: on the sized map, each district elector's tile has its own district's winner and margin.
    const districts = view === "sized" ? (yearRes.districts?.[st] ?? []).map((d) => ({ cd: d.cd, party: d.winner, cls: resultClass(d.winner, d.margin) })) : [];
    // A split state without loaded district results keeps its statewide color, with the split on its label.
    const other = Object.entries(x.ev).find(([p, n]) => p !== x.winner && n > 0);
    const splitNote = other && !districts.length ? ` (${other[0]} ${other[1]})` : "";
    // Labels give the electoral votes cast that year (2016 and 2020 used the 2010 Census allocation).
    const ev = Object.values(x.ev).reduce((a, b) => a + b, 0);
    return { cls: resultClass(x.winner, x.margin), sub: marginText(x.winner, x.margin) + splitNote, districts, ev };
  };

  const sortBy = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }));
  const ariaSort = (key) => (sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined);
  const arrow = (key) => (sort.key === key ? (sort.dir === "asc" ? " ↑" : " ↓") : "");
  const cols = [
    ["rank", tr("Rank", "Puesto")],
    ["electoral_votes", tr("Electoral votes", "Votos electorales")],
    ["population", tr("Population (2020 Census)", "Población (Censo de 2020)")],
    ["perVote", tr("People per electoral vote", "Personas por voto electoral")],
  ];
  const sel = selected && byState[selected];

  return (
    <main className="page wide electoral">
      <h1>{tr("The Electoral College", "El Colegio Electoral")}</h1>
      <p className="lede">
        {tr("The President and Vice President are chosen by 538 electors. Each state has as many electors as it has members of Congress: one for each House seat plus two for its senators. The District of Columbia has 3. A candidate needs 270 electoral votes, a majority, to win.",
          "El Presidente y el Vicepresidente son elegidos por 538 electores. Cada estado tiene tantos electores como miembros del Congreso: uno por cada escaño en la Cámara más dos por sus senadores. El Distrito de Columbia tiene 3. Un candidato necesita 270 votos electorales, una mayoría, para ganar.")}{" "}
        <Src href={ARCHIVES}>{tr("National Archives", "Archivos Nacionales")}</Src>
      </p>
      {data && (
        <p className="fine">
          {tr(`These numbers are based on the 2020 Census and apply to the ${data.elections.join(" and ")} presidential elections. They change after the ${data.next_change.census} Census, starting with the ${data.next_change.first_election} election.`,
            `Estos números se basan en el Censo de 2020 y se aplican a las elecciones presidenciales de ${data.elections.join(" y ")}. Cambian después del Censo de ${data.next_change.census}, a partir de la elección de ${data.next_change.first_election}.`)}
        </p>
      )}

      <div className="filters">
        <div className="toggle" role="group" aria-label={tr("Map view", "Vista del mapa")}>
          {[["geo", tr("Geographic", "Geográfico")], ["sized", tr("Sized by electoral votes", "Según los votos electorales")]].map(([k, text]) => (
            <button key={k} type="button" aria-pressed={view === k} className={view === k ? "on" : ""} onClick={() => setOpt({ view: k })}>{text}</button>
          ))}
        </div>
        <div className="toggle" role="group" aria-label={tr("Shade states by", "Sombrear los estados según")}>
          {[["none", tr("No shading", "Sin sombreado")], ["people", tr("People per electoral vote", "Personas por voto electoral")], ["results", tr("Presidential results", "Resultados presidenciales")]].map(([k, text]) => (
            <button key={k} type="button" aria-pressed={shade === k} className={shade === k ? "on" : ""} onClick={() => setOpt({ shade: k })}>{text}</button>
          ))}
        </div>
        {shade === "results" && <YearPick year={resYear} years={yearsHere} onChange={(y) => setOpt({ year: y })} />}
      </div>
      {shade === "results" && <ResultsLegend pres={pres} year={resYear} sized={view === "sized"} />}
      {shade === "people" && (
        <div className="fine map-legend">
          <strong className="map-legend-title">{tr("People per electoral vote", "Personas por voto electoral")}</strong>
          {peopleLabels((n) => n.toLocaleString(locale()), { under: tr("Under", "Menos de"), more: tr("or more", "o más") }).map((text, i) => (
            <span key={i} className="map-legend-item"><span className="swatch swatch-edge" style={{ background: `var(--dens-${i})` }} aria-hidden="true" />{text}</span>
          ))}
          {avg && <p className="fine">{tr(`Steps of 100,000 people. National average: ${num(avg)} people per electoral vote.`, `Escalones de 100,000 personas. Promedio nacional: ${num(avg)} personas por voto electoral.`)}</p>}
        </div>
      )}

      <div className="ec-wrap">
        {data === null && <p className="notice">{tr("The figures couldn't load. Try again shortly.", "No se pudieron cargar las cifras. Inténtelo de nuevo en un momento.")}</p>}
        {data && <ElectoralMap view={view} geo={geo} tiles={tiles} byState={byState} look={look} label={label} selected={sel ? selected : null} onSelect={select} />}
        {data && !(view === "geo" ? geo : tiles) && <p className="fine">{tr("Loading…", "Cargando…")}</p>}
      </div>
      <div className="ec-picked" aria-live="polite">
        {sel ? (
          <p>
            <strong>{stateName(sel.st)}</strong>
            {": "}
            {sel.house_seats != null
              ? tr(`${sel.electoral_votes} electoral votes (${sel.house_seats} House seat${sel.house_seats === 1 ? "" : "s"} + 2 senators). `, `${sel.electoral_votes} votos electorales (${sel.house_seats} escaño${sel.house_seats === 1 ? "" : "s"} en la Cámara + 2 senadores). `)
              : tr(`${sel.electoral_votes} electoral votes (23rd Amendment). `, `${sel.electoral_votes} votos electorales (Enmienda 23). `)}
            {tr(`Population ${num(sel.population)}; `, `Población ${num(sel.population)}; `)}{perVoteText(sel)}. {resultText(sel.st)}{" "}
            {sel.st !== "DC" && <Link to={`/map?state=${sel.st}`}>{tr(`${stateName(sel.st)} on the district map`, `${stateName(sel.st)} en el mapa de distritos`)}</Link>}
          </p>
        ) : <p className="fine">{tr("Tap a state for its figures.", "Toque un estado para ver sus cifras.")}</p>}
      </div>
      <p className="fine ec-views-note">
        {view === "geo"
          ? tr("The geographic map shows land area. The map sized by electoral votes gives every electoral vote the same space: one hexagon each, grouped by state and placed roughly where the states are.",
            "El mapa geográfico muestra superficie. El mapa según los votos electorales le da a cada voto electoral el mismo espacio: un hexágono cada uno, agrupados por estado y ubicados aproximadamente donde están los estados.")
          : tr("One hexagon per electoral vote, 538 in all, grouped by state and placed roughly where the states are. The arrangement is our own; the geographic map shows land area.",
            "Un hexágono por voto electoral, 538 en total, agrupados por estado y ubicados aproximadamente donde están los estados. La disposición es propia; el mapa geográfico muestra superficie.")}{" "}
        <Link to="/methods#electoral">{tr("How these maps are made", "Cómo se hacen estos mapas")}</Link>
      </p>

      <section aria-labelledby="ec-table-h">
        <h2 id="ec-table-h">{tr("People per electoral vote", "Personas por voto electoral")}</h2>
        <p className="ec-measure">
          {tr("Each state's 2020 Census population divided by its electoral votes. Every state gets 2 electoral votes for its senators plus at least 1 for a House seat, whatever its population, so states with fewer people have fewer people per electoral vote.",
            "La población de cada estado en el Censo de 2020 dividida por sus votos electorales. Cada estado recibe 2 votos electorales por sus senadores más al menos 1 por un escaño en la Cámara, sea cual sea su población, así que los estados con menos habitantes tienen menos personas por voto electoral.")}
          {avg && tr(` National average: ${num(avg)} people per electoral vote.`, ` Promedio nacional: ${num(avg)} personas por voto electoral.`)}
        </p>
        <p className="fine" aria-live="polite">
          {sort.key === "name" && sort.dir === "asc" ? tr("In alphabetical order. ", "En orden alfabético. ") : tr("Sorted by the column marked with an arrow. ", "Ordenado por la columna marcada con una flecha. ")}
          {tr("Tap a column heading to sort by it. Rank 1 has the fewest people per electoral vote.", "Toque el encabezado de una columna para ordenar por ella. El puesto 1 tiene la menor cantidad de personas por voto electoral.")}
          {!(sort.key === "name" && sort.dir === "asc") && <> <button type="button" className="link" onClick={() => setSort({ key: "name", dir: "asc" })}>{tr("Back to alphabetical order", "Volver al orden alfabético")}</button></>}
        </p>
        <div className="table-scroll money-scroll ec-scroll" tabIndex={0} role="region" aria-label={tr("People per electoral vote table, scrolls sideways", "Tabla de personas por voto electoral, se desplaza hacia los lados")}>
          <table className="money-table ec-table">
            <caption className="visually-hidden">{tr("Electoral votes, population and people per electoral vote, by state", "Votos electorales, población y personas por voto electoral, por estado")}</caption>
            <thead>
              <tr>
                <th scope="col" aria-sort={ariaSort("name")}><button type="button" className="sort" onClick={() => sortBy("name")}>{tr("State", "Estado")}{arrow("name")}</button></th>
                {cols.map(([k, text]) => (
                  <th key={k} scope="col" className="num" aria-sort={ariaSort(k)}><button type="button" className="sort" onClick={() => sortBy(k)}>{text}{arrow(k)}</button></th>
                ))}
                <th scope="col" className="num">{tr("Compared with the national average", "Comparado con el promedio nacional")}</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.st} className={r.st === selected ? "ec-row-picked" : undefined}>
                  <th scope="row">{stateName(r.st)}{r.population_basis === "resident" && <sup><a href="#ec-dc-note" aria-label={tr("Note on DC's population", "Nota sobre la población de DC")}>*</a></sup>}</th>
                  <td className="num">{r.rank}</td>
                  <td className="num">{r.electoral_votes}</td>
                  <td className="num">{num(r.population)}</td>
                  <td className="num">{num(r.perVote)}</td>
                  <td className="num">{tr(`${ratioText(r.ratio)}×`, `${ratioText(r.ratio)} veces`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && (
          <p className="fine" id="ec-dc-note">
            {tr("Population: the Census Bureau's 2020 apportionment population for the 50 states (residents plus federal employees and military living overseas, counted in their home state), ",
              "Población: la población de prorrateo del Censo de 2020 de la Oficina del Censo para los 50 estados (residentes más empleados federales y militares que viven en el extranjero, contados en su estado de origen), ")}
            <Src href={data.sources.apportionment_population.url}>{tr("Table 1", "Tabla 1")}</Src>
            {tr(". * The District of Columbia has no apportionment figure, because it has no House seats to apportion; its row uses its 2020 Census resident population, ", ". * El Distrito de Columbia no tiene cifra de prorrateo, porque no tiene escaños en la Cámara que repartir; su fila usa su población residente del Censo de 2020, ")}
            <Src href={data.sources.resident_population.url}>{tr("Table 2", "Tabla 2")}</Src>
            {tr(". National average: all of these people divided by 538.", ". Promedio nacional: todas estas personas divididas por 538.")}
          </p>
        )}
      </section>

      {countyDots[year] === false ? (
        <section aria-labelledby="cd-h" className="ec-how">
          <h2 id="cd-h">{tr("Votes, not land: one circle per county", "Votos, no tierra: un círculo por condado")}</h2>
          <p className="fine">{tr("Coming soon: a map with one circle per county, each sized by the ballots cast there, from the MIT Election Data and Science Lab's county returns and each state's certified results.",
            "Próximamente: un mapa con un círculo por condado, cada uno según las boletas emitidas allí, con los datos por condado del MIT Election Data and Science Lab y los resultados certificados de cada estado.")}</p>
        </section>
      ) : countyDots[year] ? (
        <section aria-labelledby="cd-h" className="ec-how">
        <h2 id="cd-h">{tr("Votes, not land: one circle per county", "Votos, no tierra: un círculo por condado")}</h2>
        <p className="ec-measure">{tr("Each circle's size reflects the ballots cast for President in that county, not its land area: a circle's area is in proportion to its votes.",
          "El tamaño de cada círculo refleja las boletas emitidas para Presidente en ese condado, no su superficie: el área de cada círculo es proporcional a sus votos.")}</p>
        <div className="filters">
          <YearPick year={year} onChange={(y) => { setCounty(null); setOpt({ year: y }); }} />
          <div className="toggle" role="group" aria-label={tr("Color the circles", "Colorear los círculos")}>
            {[["none", tr("No color", "Sin color")], ["winner", tr("County winner", "Ganador del condado")]].map(([k, text]) => (
              <button key={k} type="button" aria-pressed={dots === k} className={dots === k ? "on" : ""} onClick={() => setOpt({ dots: k })}>{text}</button>
            ))}
          </div>
          {dots === "winner" && <label className="fine"><input type="checkbox" checked={margin} onChange={(e) => setOpt({ margin: e.target.checked })} /> {tr("Show margin", "Mostrar margen")}</label>}
        </div>
        {dots === "winner" && (
          <div className="fine map-legend">
            {margin ? <ResultsLegend pres={null} year={year} bare /> : (
              <>{[["D", "var(--res-d-3)", tr("D: Democrat won the county", "D: ganó el Demócrata en el condado")], ["R", "var(--res-r-3)", tr("R: Republican won the county", "R: ganó el Republicano en el condado")], ["O", "var(--res-o)", tr("Other candidate won", "Ganó otro candidato")]].map(([k, c, text]) => (
                <span key={k} className="map-legend-item"><span className="swatch" style={{ background: c }} aria-hidden="true" />{text}</span>))}</>
            )}
          </div>
        )}
        <div className="ec-wrap">
          <CountyDots geo={geo} dots={countyDots[year]} color={dots} margin={margin} picked={county?.fips} onPick={setCounty} />
        </div>
        <CountyPick dots={countyDots[year]} picked={county} onPick={setCounty} />
        <div className="ec-picked" aria-live="polite">
          {county ? (
            <p><strong>{county.name}, {stateName(county.st)}</strong>{": "}
              {tr(`${num(county.votes)} votes cast for President in ${year}. `, `${num(county.votes)} votos emitidos para Presidente en ${year}. `)}
              {dots === "winner" && tr(`Winner: ${county.winner === "O" ? "another candidate" : county.winner}, by ${county.margin} points. `, `Ganador: ${county.winner === "O" ? "otro candidato" : county.winner}, por ${county.margin} puntos. `)}
            </p>
          ) : <p className="fine">{tr("Tap a circle for the county's figures.", "Toque un círculo para ver las cifras del condado.")}</p>}
        </div>
        {(
          <p className="fine">
            {tr("Source: ", "Fuente: ")}<Src href={countyDots[year].source.url}>{`${countyDots[year].source.publisher}, ${countyDots[year].source.title}`}</Src>
            {tr(`, version ${countyDots[year].source.version} (${countyDots[year].source.doi}, ${countyDots[year].source.license}). Counties placed at the Census Bureau's Gazetteer points. County figures can run a little below a state's certified total, because some ballots (such as some write-ins and overseas ballots) aren't reported by county. `, `, versión ${countyDots[year].source.version} (${countyDots[year].source.doi}, ${countyDots[year].source.license}). Condados ubicados en los puntos del Gazetteer de la Oficina del Censo. Las cifras por condado pueden quedar algo por debajo del total certificado del estado, porque algunas boletas (como algunos votos por escrito y del extranjero) no se reportan por condado. `)}
            {countyDots[year].missing > 0 && tr(`${countyDots[year].missing} places (${num(countyDots[year].missing_votes)} votes) have no point and aren't drawn. `, `${countyDots[year].missing} lugares (${num(countyDots[year].missing_votes)} votos) no tienen punto y no se dibujan. `)}
            {tr("Each state's certified results are the official count.", "Los resultados certificados de cada estado son el conteo oficial.")}
          </p>
        )}
      </section>
      ) : null}

      <section aria-labelledby="ec-how-h" className="ec-how">
        <h2 id="ec-how-h">{tr("How it works", "Cómo funciona")}</h2>
        <ul className="learn-points">
          <li><strong>{tr("Electors", "Los electores")}</strong>{tr(": the Constitution has each state appoint electors, as many as its senators and representatives together, in the way its legislature directs. Electors vote for President and Vice President on separate ballots.",
            ": la Constitución dispone que cada estado nombre electores, tantos como sus senadores y representantes juntos, de la forma que indique su legislatura. Los electores votan por Presidente y Vicepresidente en papeletas separadas.")}{" "}
            (<Link to="/constitution#art2-s1">{tr("Article II, Section 1", "Artículo II, Sección 1")}</Link>; <Link to="/constitution#amend12">{tr("12th Amendment", "Enmienda 12")}</Link>)</li>
          <li><strong>{tr("District of Columbia", "Distrito de Columbia")}</strong>{tr(": 3 electors, no more than the least populous state.", ": 3 electores, no más que el estado menos poblado.")}{" "}
            (<Link to="/constitution#amend23">{tr("23rd Amendment", "Enmienda 23")}</Link>)</li>
          <li><strong>{tr("Winning", "Cómo se gana")}</strong>{tr(": 270 of the 538 electoral votes. In 48 states and DC, the candidate who wins the statewide vote gets all of the state's electors. Maine and Nebraska give one elector to the winner in each congressional district and two to the statewide winner.",
            ": 270 de los 538 votos electorales. En 48 estados y DC, el candidato que gana el voto estatal recibe todos los electores del estado. Maine y Nebraska dan un elector al ganador de cada distrito del Congreso y dos al ganador estatal.")}{" "}
            (<Src href={ARCHIVES}>{tr("National Archives", "Archivos Nacionales")}</Src>; Maine <Src href={MAINE}>21-A §802</Src>, <Src href={MAINE_805}>§805</Src>; Nebraska <Src href={NEBRASKA}>§32-710</Src>, <Src href={NEBRASKA_1038}>§32-1038</Src>)</li>
          <li><strong>{tr("No majority", "Sin mayoría")}</strong>{tr(": if no candidate for President has 270, the House of Representatives chooses from the top three, with one vote per state delegation. If no candidate for Vice President has 270, the Senate chooses from the top two, one vote per senator.",
            ": si ningún candidato a Presidente tiene 270, la Cámara de Representantes elige entre los tres primeros, con un voto por cada delegación estatal. Si ningún candidato a Vicepresidente tiene 270, el Senado elige entre los dos primeros, un voto por senador.")}{" "}
            (<Link to="/constitution#amend12">{tr("12th Amendment", "Enmienda 12")}</Link>; <Src href={ARCHIVES_FAQ}>{tr("National Archives", "Archivos Nacionales")}</Src>)</li>
          <li><strong>{tr("Counting", "El conteo")}</strong>{tr(": Congress counts the electoral votes in a joint session on January 6. The Electoral Count Reform Act of 2022 sets the Vice President's role there as ministerial only, and an objection to a state's votes needs the signatures of at least one-fifth of the House and one-fifth of the Senate.",
            ": el Congreso cuenta los votos electorales en una sesión conjunta el 6 de enero. La Ley de Reforma del Conteo Electoral de 2022 define el papel del Vicepresidente allí como solo ministerial, y una objeción a los votos de un estado necesita las firmas de al menos una quinta parte de la Cámara y una quinta parte del Senado.")}{" "}
            (<Src href={ECRA}>{tr("Pub. L. 117-328, Division P, Title I", "Ley Pública 117-328, División P, Título I")}</Src>; <Src href={USC(15)}>3 U.S.C. §15</Src>)</li>
          <li><strong>{tr("Key dates for 2028", "Fechas clave de 2028")}</strong>{tr(": the National Archives hasn't published its 2028 calendar yet (its key-dates page still shows the 2024 cycle). The rules in law: Election Day is the Tuesday after the first Monday in November; electors meet on the first Tuesday after the second Wednesday in December; Congress counts the votes on January 6; the new term begins at noon on January 20.",
            ": los Archivos Nacionales aún no han publicado su calendario de 2028 (su página de fechas clave todavía muestra el ciclo de 2024). Las reglas de la ley: el día de la elección es el martes después del primer lunes de noviembre; los electores se reúnen el primer martes después del segundo miércoles de diciembre; el Congreso cuenta los votos el 6 de enero; el nuevo período comienza al mediodía del 20 de enero.")}{" "}
            (<Src href={ARCHIVES_DATES}>{tr("Archives calendar", "calendario de los Archivos")}</Src>; <Src href={USC(7)}>3 U.S.C. §7</Src>; <Link to="/constitution#amend20">{tr("20th Amendment", "Enmienda 20")}</Link>)</li>
        </ul>
      </section>

      {data && (
        <p className="fine">
          {tr("Sources: electoral votes, ", "Fuentes: votos electorales, ")}<Src href={data.sources.electoral_votes.url}>{tr("National Archives, Distribution of Electoral Votes", "Archivos Nacionales, Distribución de los votos electorales")}</Src>
          {tr("; population, ", "; población, ")}<Src href={data.sources.apportionment_population.page}>{tr("Census Bureau, 2020 Census apportionment data", "Oficina del Censo, datos de prorrateo del Censo de 2020")}</Src>
          {tr(`; both retrieved ${data.retrieved}. State shapes: Census Bureau boundary files. `, `; ambos consultados el ${data.retrieved}. Formas de los estados: archivos de límites de la Oficina del Censo. `)}
          <Link to="/methods#electoral">{tr("How this page is made", "Cómo se hace esta página")}</Link>
          {" · "}<Link to="/learn/elections-and-voting">{tr("Elections and voting", "Elecciones y votación")}</Link>
          {" · "}<Link to="/on-the-ballot">{tr("On the ballot", "En la boleta")}</Link>
        </p>
      )}
    </main>
  );
}

function YearPick({ year, years = RESULT_YEARS, onChange }) {
  return (
    <label className="fine">{tr("Election", "Elección")}{" "}
      <select value={year ?? ""} onChange={(e) => onChange(Number(e.target.value))}>
        {years.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
    </label>
  );
}

// Legend: party letter and margin steps, lighter for closer results; never color alone.
function ResultsLegend({ pres, year, bare, sized }) {
  const labels = marginLabels({ under: tr("Under", "Menos de"), more: tr("or more", "o más"), points: tr("points", "puntos") });
  const src = pres?.years?.[year]?.source;
  return (
    <div className={bare ? "" : "fine map-legend"}>
      {!bare && <strong className="map-legend-title">{tr(`${year} presidential results: winner and margin`, `Resultados presidenciales de ${year}: ganador y margen`)}</strong>}
      {[["d", tr("D: Democrat", "D: Demócrata")], ["r", tr("R: Republican", "R: Republicano")]].map(([p, name]) => (
        <div key={p} className="ec-legend-row">
          <strong>{name}</strong>
          {labels.map((text, i) => <span key={i} className="map-legend-item"><span className="swatch swatch-edge" style={{ background: `var(--res-${p}-${i})` }} aria-hidden="true" />{text}</span>)}
        </div>
      ))}
      {!bare && (
        <p className="fine">
          {tr("Each state shows the winner's letter and the margin between the two leading candidates statewide (\"R+14\"); lighter means closer. ", "Cada estado muestra la letra del ganador y el margen entre los dos candidatos principales en el estado (\"R+14\"); más claro significa más reñido. ")}
          {sized
            ? tr("Maine and Nebraska also give one elector to the winner of each congressional district; those tiles show the district's own winner and margin, from each state's certified results. This map offers only elections held under today's allocation (2024); 2016 and 2020 used the 2010 Census allocation and are on the geographic map. ",
              "Maine y Nebraska también dan un elector al ganador de cada distrito del Congreso; esas casillas muestran el ganador y el margen del propio distrito, según los resultados certificados de cada estado. Este mapa solo ofrece elecciones con la asignación actual (2024); 2016 y 2020 usaron la asignación del Censo de 2010 y están en el mapa geográfico. ")
            : tr("Maine and Nebraska also award electors by congressional district; the map sized by electoral votes shows those districts. ", "Maine y Nebraska también asignan electores por distrito del Congreso; el mapa según los votos electorales muestra esos distritos. ")}
          {!sized && year < 2024 && tr(`The ${year} election used the 2010 Census allocation; labels give the electoral votes cast that year, which can differ from today's. `, `La elección de ${year} usó la asignación del Censo de 2010; las etiquetas dan los votos electorales emitidos ese año, que pueden diferir de los actuales. `)}
          {src && <>{tr("Source: ", "Fuente: ")}<a href={src.url} target="_blank" rel="noreferrer">{`${src.publisher}, ${src.title}`}</a>.</>}
          {sized && pres?.years?.[year]?.district_sources?.map((d) => <span key={d.st}> <a href={d.url} target="_blank" rel="noreferrer">{d.title}</a>.</span>)}
          {pres === false && tr(" Results couldn't load.", " No se pudieron cargar los resultados.")}
        </p>
      )}
    </div>
  );
}

// Keyboard and screen-reader way to the county figures: choose a state, then a county.
function CountyPick({ dots, picked, onPick }) {
  const [st, setSt] = useState(picked?.st ?? "");
  const rows = useMemo(() => dots.rows.map((r) => ({ x: r[0], y: r[1], votes: r[2], winner: r[3], margin: r[4], fips: r[5], st: r[6], name: r[7] })), [dots]);
  const states = useMemo(() => [...new Set(rows.map((r) => r.st))].sort((a, b) => stateName(a).localeCompare(stateName(b))), [rows]);
  const inState = rows.filter((r) => r.st === st).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="filters">
      <label className="fine">{tr("State", "Estado")}{" "}
        <select value={st} onChange={(e) => { setSt(e.target.value); onPick(null); }}>
          <option value="">{tr("Choose a state", "Elija un estado")}</option>
          {states.map((x) => <option key={x} value={x}>{stateName(x)}</option>)}
        </select>
      </label>
      {st && (
        <label className="fine">{tr("County", "Condado")}{" "}
          <select value={picked?.st === st ? picked.fips : ""} onChange={(e) => onPick(inState.find((r) => r.fips === e.target.value) ?? null)}>
            <option value="">{tr("Choose a county", "Elija un condado")}</option>
            {inState.map((r) => <option key={r.fips} value={r.fips}>{r.name}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}
