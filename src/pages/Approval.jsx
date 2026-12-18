import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { tr } from "../lib/lang.js";
import { date, dateRange, stateName } from "../lib/format.js";
import { PartyTag } from "../components/PartyTag.jsx";
import SectionCard, { Empty } from "../components/SectionCard.jsx";
import { Disclosure } from "../components/Fold.jsx";
import { NotesList, NotesProvider, Ref } from "../components/Notes.jsx";
import { usePolls, todayEastern, PollBlock, TrendChart, population, groupText } from "../components/Polls.jsx";
import { groupsOf, currentByOfficial, pollsterNamer, NON_MEMBER_OFFICIALS, WINDOW_MONTHS } from "../../lib/polls.js";

// /approval: every approval poll result the site shows, side by side and never averaged. Congress as
// a whole (Gallup's trend since 1974, then each qualifying pollster's latest), the President, then
// members of Congress with a qualifying poll, in alphabetical order (sortable). Rule: /methods#polls.
export default function Approval() {
  const data = usePolls();
  useEffect(() => { document.title = tr("Approval polls · Civic Atlas", "Encuestas de aprobación · Civic Atlas"); }, []);
  const series = data?.series?.["congress-gallup"];
  const name = pollsterNamer(data);

  return (
    <NotesProvider>
    <main className="page wide approval">
      <h1>{tr("Approval polls", "Encuestas de aprobación")}</h1>
      <p className="lede">
        {tr("An approval poll asks a sample of people whether they approve or disapprove of how an official or institution is doing its job. It measures opinion at the time of the survey, not the official's record. Results differ by pollster and by method: who was asked (all adults, registered voters or likely voters), how they were reached and how the question was worded. So each result is shown on its own, with its details and a link to the pollster's release; we don't average or combine them.",
          "Una encuesta de aprobación pregunta a una muestra de personas si aprueban o desaprueban cómo un funcionario o una institución hace su trabajo. Mide la opinión en el momento de la encuesta, no el historial del funcionario. Los resultados varían según la encuestadora y el método: a quién se preguntó (todos los adultos, votantes inscritos o votantes probables), cómo se les contactó y cómo se redactó la pregunta. Por eso cada resultado se muestra por separado, con sus detalles y un enlace a la publicación de la encuestadora; no los promediamos ni combinamos.")}
      </p>
      <p className="fine">
        {tr(`Which polls are shown: pollsters that are members of the AAPOR Transparency Initiative, plus Gallup and Pew Research Center; sample size and margin of error shown as the pollster printed them, or "not stated"; every group a release reports (adults, registered voters, likely voters); the latest result from each pollster whose fieldwork ended in the last ${WINDOW_MONTHS} months. `,
          `Qué encuestas se muestran: encuestadoras que son miembros de la Iniciativa de Transparencia de AAPOR, además de Gallup y Pew Research Center; tamaño de muestra y margen de error tal como los imprimió la encuestadora, o "no indicado"; cada grupo que informa una publicación (adultos, votantes inscritos, votantes probables); el resultado más reciente de cada encuestadora cuyo trabajo de campo terminó en los últimos ${WINDOW_MONTHS} meses. `)}
        <Link to="/methods#polls">{tr("The full rule", "La regla completa")}</Link>
      </p>

      {data === null && <p>{tr("Loading…", "Cargando…")}</p>}
      {data === false && <p className="notice">{tr("Approval polls aren't available right now.", "Las encuestas de aprobación no están disponibles en este momento.")}</p>}
      {data && <>
        <SectionCard id="congress" title={tr("Congress as a whole", "El Congreso en su conjunto")}>
          <div className="congress-polls">
          <div>
          <h3>{tr("Latest from each qualifying pollster", "Lo más reciente de cada encuestadora que cumple la regla")}</h3>
          <PollBlock note={false} official="congress" none={tr(`No qualifying public poll of Congress's approval in the last ${WINDOW_MONTHS} months.`, `No hay ninguna encuesta pública que cumpla la regla sobre la aprobación del Congreso en los últimos ${WINDOW_MONTHS} meses.`)} />
          </div>
          {series && <div>
            <h3>{tr(`Gallup, ${series.points[0].end.slice(0, 4)} to ${series.points.at(-1).end.slice(0, 4)}`, `Gallup, de ${series.points[0].end.slice(0, 4)} a ${series.points.at(-1).end.slice(0, 4)}`)}<Ref id="src-gallup-trend" text={<>
              {tr("Source: Gallup's trend table, ", "Fuente: tabla de tendencia de Gallup, ")}<a href={series.source_url} rel="noopener">{tr("“Congress and the Public”", "“Congress and the Public”")}</a>
              {tr(`, retrieved ${date(series.retrieved)}. Figures as Gallup published them. Gallup has asked the question monthly since 2001; earlier readings were less frequent, and the line joins them directly.`,
                `, consultada el ${date(series.retrieved)}. Cifras tal como las publicó Gallup. Gallup hace la pregunta cada mes desde 2001; antes las mediciones eran menos frecuentes y la línea las une directamente.`)}</>} /></h3>
            <p className="fine">{tr(`Question: “${series.question}” Asked of ${population(series.population)} nationwide.`, `Pregunta (en inglés): “${series.question}” Hecha a ${population(series.population)} en todo el país.`)}</p>
            <TrendChart series={series} />
          </div>}
          </div>
          {series && <>
            <Disclosure title={tr("Every Gallup reading", "Cada medición de Gallup")} count={series.points.length}>
              <div className="table-scroll" tabIndex={0} role="region" aria-label={tr("Gallup readings, newest first", "Mediciones de Gallup, de la más reciente a la más antigua")}>
                <table className="poll-table">
                  <thead><tr><th scope="col">{tr("Survey dates", "Fechas de la encuesta")}</th><th scope="col" className="num">{tr("Approve", "Aprueba")}</th><th scope="col" className="num">{tr("Disapprove", "Desaprueba")}</th><th scope="col" className="num">{tr("No opinion", "Sin opinión")}</th></tr></thead>
                  <tbody>
                    {[...series.points].reverse().map((p) => (
                      <tr key={`${p.start}-${p.end}`}><th scope="row">{dateRange(p.start, p.end)}</th><td className="num">{p.approve}%</td><td className="num">{p.disapprove}%</td><td className="num">{p.no_opinion}%</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Disclosure>
          </>}
        </SectionCard>

        <SectionCard id="president" title={tr("The President", "El Presidente")}>
          <PollBlock note={false} glance official="president" none={tr(`No qualifying public poll of the President's approval in the last ${WINDOW_MONTHS} months.`, `No hay ninguna encuesta pública que cumpla la regla sobre la aprobación del Presidente en los últimos ${WINDOW_MONTHS} meses.`)} />
        </SectionCard>

        <SectionCard id="members" title={tr("Members of Congress", "Miembros del Congreso")}>
          <MembersTable data={data} name={name} />
        </SectionCard>

        <SectionCard id="pollsters" title={tr("Qualifying pollsters", "Encuestadoras que cumplen la regla")}>
          <ul className="plain">
            {data.pollsters.map((p) => (
              <li key={p.id}><strong>{p.name}</strong> <span className="fine">· {p.basis === "aapor-ti"
                ? tr(`AAPOR Transparency Initiative member (checked ${date(p.aapor_checked)})`, `miembro de la Iniciativa de Transparencia de AAPOR (verificado el ${date(p.aapor_checked)})`)
                : tr("named in the rule", "nombrada en la regla")} · <a href={p.methods_url} rel="noopener">{tr("methods", "métodos")}</a></span></li>
            ))}
          </ul>
          {!data.aapor_ti?.checked && (
            <p className="notice">{tr("The AAPOR Transparency Initiative's member list hasn't been checked yet, so no pollster is included through it for now. Polls of individual senators and representatives, which come mostly from in-state university pollsters, will appear once it is.",
              "La lista de miembros de la Iniciativa de Transparencia de AAPOR aún no se ha verificado, así que por ahora ninguna encuestadora se incluye por esa vía. Las encuestas sobre senadores y representantes, que vienen sobre todo de encuestadoras universitarias de cada estado, aparecerán cuando se verifique.")}
              {" "}<a href={data.aapor_ti?.list_url} rel="noopener">{tr("AAPOR's list", "Lista de AAPOR")}</a></p>
          )}
        </SectionCard>
      </>}
      <NotesList />
    </main>
    </NotesProvider>
  );
}

// One row per member and pollster: the member's name with party badge, the pollster, the dates,
// approve and disapprove as published, sample and margin, and the release. Alphabetical by last
// name unless a reader sorts by another column.
function MembersTable({ data, name }) {
  const [params, setParams] = useSearchParams();
  const [people, setPeople] = useState(undefined);
  const byOfficial = useMemo(() => currentByOfficial(data, todayEastern()), [data]);
  const ids = [...byOfficial.keys()].filter((id) => !NON_MEMBER_OFFICIALS.includes(id) && !id.startsWith("gov-"));
  const key = ids.join(",");
  useEffect(() => {
    if (!ids.length) { setPeople(new Map()); return; }
    db.from("member_directory").select("bioguide_id,name,last_name,party,chamber,state,district").in("bioguide_id", ids)
      .then(({ data: rows, error }) => setPeople(error ? null : new Map((rows ?? []).map((r) => [r.bioguide_id, r]))));
  }, [key]);

  const chamber = ["house", "senate"].includes(params.get("chamber")) ? params.get("chamber") : "";
  const state = /^[A-Z]{2}$/.test(params.get("state") ?? "") ? params.get("state") : "";
  const sortKey = ["pollster", "date", "approve", "disapprove"].includes(params.get("sort")) ? params.get("sort") : "";
  const desc = params.get("dir") === "desc";
  const set = (k, v) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true, preventScrollReset: true }); };

  if (!ids.length) return (
    <>
      <Empty>{tr(`No member of Congress has a qualifying public poll of their approval in the last ${WINDOW_MONTHS} months.`, `Ningún miembro del Congreso tiene una encuesta pública que cumpla la regla sobre su aprobación en los últimos ${WINDOW_MONTHS} meses.`)}</Empty>
      <p className="fine">{tr("Each member's page has the same polling block, which says when there is none.", "La página de cada miembro tiene el mismo bloque de encuestas, que indica cuando no hay ninguna.")}</p>
    </>
  );
  if (people === undefined) return <p>{tr("Loading…", "Cargando…")}</p>;
  if (people === null) return <p className="notice">{tr("Couldn't load members right now. Try again shortly.", "No se pudieron cargar los miembros. Inténtelo de nuevo en un momento.")}</p>;

  const all = ids.flatMap((id) => (byOfficial.get(id) ?? []).flatMap((r) => groupsOf(r).map((g) => ({ ...r, ...g, m: people.get(id) ?? { bioguide_id: id, name: id, last_name: id } }))));
  const states = [...new Set(all.map((r) => r.m.state).filter(Boolean))].sort((a, z) => stateName(a).localeCompare(stateName(z)));
  const val = (r, k) => (k === "pollster" ? name(r.pollster) : k === "date" ? r.fieldwork_end : r[k]);
  const alpha = (a, z) => (a.m.last_name ?? a.m.name).localeCompare(z.m.last_name ?? z.m.name) || a.m.name.localeCompare(z.m.name) || name(a.pollster).localeCompare(name(z.pollster));
  const rows = all.filter((r) => (!chamber || r.m.chamber === chamber) && (!state || r.m.state === state)).sort((a, z) => {
    if (!sortKey) return alpha(a, z);
    const va = val(a, sortKey), vz = val(z, sortKey);
    const c = typeof va === "number" ? va - vz : String(va).localeCompare(String(vz));
    return (desc ? -c : c) || alpha(a, z);
  });
  const sortBy = (k) => {
    const n = new URLSearchParams(params);
    if (sortKey !== k) { n.set("sort", k); n.set("dir", "desc"); }
    else if (desc) n.set("dir", "asc");
    else { n.delete("sort"); n.delete("dir"); }
    setParams(n, { replace: true, preventScrollReset: true });
  };
  const cols = [["pollster", tr("Pollster", "Encuestadora")], ["date", tr("Fieldwork", "Trabajo de campo")], ["approve", tr("Approve", "Aprueba")], ["disapprove", tr("Disapprove", "Desaprueba")]];
  const label = cols.find(([k]) => k === sortKey)?.[1];
  const th = (k, l, num) => (
    <th key={k} scope="col" className={num ? "num" : undefined} aria-sort={sortKey === k ? (desc ? "descending" : "ascending") : undefined}>
      <button type="button" className="sort" onClick={() => sortBy(k)}>{l}{sortKey === k ? (desc ? " ↓" : " ↑") : ""}</button>
    </th>
  );

  // Coverage, so a missing poll reads as missing rather than as a judgment: how many members of each
  // chamber have at least one qualifying result. Polls of senators come mostly from in-state
  // pollsters, so coverage differs by state; /methods#polls says how they're gathered.
  const withPoll = (ch) => new Set(all.filter((r) => r.m.chamber === ch).map((r) => r.m.bioguide_id)).size;
  const coverage = (
    <p className="poll-coverage">
      <strong>{tr(`${withPoll("senate")} of 100 senators`, `${withPoll("senate")} de 100 senadores`)}</strong>{tr(" and ", " y ")}
      <strong>{tr(`${withPoll("house")} of 435 representatives`, `${withPoll("house")} de 435 representantes`)}</strong>
      {tr(" have a qualifying approval poll from the last 12 months. The rest have none that meets the rule, so their pages say so. ", " tienen una encuesta de aprobación que cumple la regla en los últimos 12 meses. Los demás no tienen ninguna, y sus páginas lo indican. ")}
      <Link to="/methods#polls">{tr("How polls are gathered", "Cómo se reúnen las encuestas")}</Link>
    </p>
  );

  return (
    <>
      {coverage}
      <div className="filters">
        <label>{tr("Chamber", "Cámara")}{" "}
          <select value={chamber} onChange={(e) => set("chamber", e.target.value)}>
            <option value="">{tr("Both", "Ambas")}</option>
            <option value="house">{tr("House", "Cámara de Representantes")}</option>
            <option value="senate">{tr("Senate", "Senado")}</option>
          </select>
        </label>
        <label>{tr("State", "Estado")}{" "}
          <select value={state} onChange={(e) => set("state", e.target.value)}>
            <option value="">{tr("All", "Todos")}</option>
            {states.map((s) => <option key={s} value={s}>{stateName(s)}</option>)}
          </select>
        </label>
      </div>
      <p className="fine" aria-live="polite">
        {tr(`${rows.length} result${rows.length === 1 ? "" : "s"}`, `${rows.length} resultado${rows.length === 1 ? "" : "s"}`)}
        {sortKey ? tr(`, sorted by ${label.toLowerCase()}. `, `, ordenados por ${label.toLowerCase()}. `) : tr(", in alphabetical order by member. ", ", en orden alfabético por miembro. ")}
        {tr("Tap a column heading to sort by it.", "Toque el encabezado de una columna para ordenar por ella.")}
        {sortKey && <> <button type="button" className="link" onClick={() => { const n = new URLSearchParams(params); n.delete("sort"); n.delete("dir"); setParams(n, { replace: true, preventScrollReset: true }); }}>{tr("Back to alphabetical order", "Volver al orden alfabético")}</button></>}
      </p>
      {rows.length === 0 ? <Empty>{tr("No results match these filters.", "Ningún resultado coincide con estos filtros.")}</Empty> : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label={tr("Members' approval polls, scrolls sideways", "Encuestas de aprobación de miembros, se desplaza hacia los lados")}>
          <table className="poll-table poll-stack">
            <thead><tr>
              <th scope="col">{tr("Member", "Miembro")}</th>
              {cols.map(([k, l]) => th(k, l, k === "approve" || k === "disapprove"))}
              <th scope="col">{tr("Sample", "Muestra")}</th>
              <th scope="col">{tr("Release", "Publicación")}</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.official}-${r.pollster}-${r.population}`}>
                  <th scope="row"><Link to={`/member/${r.official}#polls`}>{r.m.name}</Link> <PartyTag p={r.m} /></th>
                  <td data-label={tr("Pollster", "Encuestadora")}>{name(r.pollster)}</td>
                  <td className="nowrap" data-label={tr("Dates", "Fechas")}>{dateRange(r.fieldwork_start, r.fieldwork_end)}</td>
                  <td className="num" data-label={tr("Approve", "Aprueba")}>{r.approve}%</td>
                  <td className="num" data-label={tr("Disapprove", "Desaprueba")}>{r.disapprove}%</td>
                  <td data-label={tr("Sample", "Muestra")}>{groupText(r)}</td>
                  <td data-label="">{" "}<a href={r.url} rel="noopener">{tr("Release", "Publicación")}</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
