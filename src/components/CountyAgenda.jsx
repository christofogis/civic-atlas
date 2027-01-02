import { useEffect, useState } from "react";
import { date } from "../lib/format.js";
import { getLang, tr } from "../lib/lang.js";
import { Ref } from "./Notes.jsx";
import BoardActions from "./BoardActions.jsx";
import SupervisorTallies from "./SupervisorTallies.jsx";
import { loadMinutes } from "../lib/local.js";
import { Disclosure } from "./Fold.jsx";
import SectionCard from "./SectionCard.jsx";

// What the Board of Supervisors will take up at its next meeting, item by item, in the county's
// own words (records stay in English as published). Items can be narrowed to those that name one
// supervisor district; items for all districts are always included. Nothing is summarized or
// characterized: number, department, the printed description, the districts it names, any status
// the Clerk added, and the link to the item's files.

export function loadAgendas() {
  return fetch("/data/local/ca-orange-agendas.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
}

// Items that name this district, or all districts.
export const forDistrict = (items, d) => items.filter((i) => i.districts === "all" || (Array.isArray(i.districts) && i.districts.includes(d)));
export const onlyDistrict = (items, d) => items.filter((i) => Array.isArray(i.districts) && i.districts.includes(d));

const SECTION = {
  "Consent Calendar": ["Consent calendar: approved together in one vote unless a supervisor pulls an item", "Calendario de consentimiento: se aprueban juntos en una sola votación, salvo que un supervisor separe un asunto"],
  "Discussion Items": ["Discussion items", "Asuntos para discusión"],
  "Public Hearings": ["Public hearings", "Audiencias públicas"],
  "Closed Session": ["Closed session: private, as state law allows for labor talks, lawsuits and some other matters", "Sesión a puerta cerrada: privada, como permite la ley estatal para negociaciones laborales, demandas y otros asuntos"],
};

function districtsLabel(d) {
  if (d === "all") return tr("All districts", "Todos los distritos");
  if (Array.isArray(d)) return d.length === 1 ? tr(`District ${d[0]}`, `Distrito ${d[0]}`) : tr(`Districts ${d.join(", ")}`, `Distritos ${d.join(", ")}`);
  return null;
}

export default function CountyAgenda({ district }) {
  const [data, setData] = useState(null);
  const [minutes, setMinutes] = useState(null);
  const [mine, setMine] = useState(false);
  useEffect(() => {
    loadAgendas().then((d) => setData(d ?? false));
    loadMinutes().then(setMinutes);
  }, []);
  if (data === null) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
  const m = data && data.meetings.find((x) => x.date >= today && x.items.length);
  // What happened at recent meetings: the Clerk's minutes (with what the Board did on each item)
  // and the video.
  const past = data ? (data.previous ?? []).filter((p) => p.minutes_url || p.video_url).slice(0, 3) : [];
  const recent = past.length > 0 && (
    <div className="recent-meetings">
      <h3>{tr("Recent meetings: what the Board did", "Reuniones recientes: lo que hizo la Junta")}</h3>
      <ul className="bare">
        {past.map((p) => (
          <li key={p.date + p.time}>
            <strong>{date(p.date)}</strong> <span className="fine" lang="en">{p.title}</span>
            <div className="fine">
              {p.minutes_url && <a href={p.minutes_url} rel="noopener">{tr("Minutes (PDF)", "Acta (PDF)")}</a>}
              {p.video_url && <>{p.minutes_url ? " · " : ""}<a href={p.video_url} rel="noopener">{tr("Video", "Video")}</a></>}
            </div>
            {(() => { const mm = minutes?.meetings?.find((x) => x.date === p.date && x.time === p.time); return mm ? <BoardActions meeting={mm} /> : null; })()}
          </li>
        ))}
      </ul>
      <SupervisorTallies minutes={minutes} />
    </div>
  );
  if (!m) return recent ? <section id="agenda" className="county-agenda">{recent}</section> : null;
  const shown = mine && district ? forDistrict(m.items, district) : m.items;
  const sections = [...new Set(shown.map((i) => i.section))];
  const own = district ? onlyDistrict(m.items, district).length : 0;
  return (
    <SectionCard id="agenda" className="county-agenda" title={<>{tr(`On the agenda: ${date(m.date)}`, `En la agenda: ${date(m.date)}`)}<Ref id="agenda-src" text={<>{tr("Source: ", "Fuente: ")}<a href={m.agenda_url}>{tr("the agenda the Clerk of the Board publishes (PDF)", "la agenda que publica la Secretaría de la Junta (PDF)")}</a>{m.agenda_updated && tr(`, as revised ${date(m.agenda_updated)}`, `, revisada el ${date(m.agenda_updated)}`)}{tr(". Updated twice a day. Each item is shown as printed, in English. Agendas post on Wednesdays two weeks before the meeting, with changes the Friday before.", ". Actualizado dos veces al día. Cada asunto se muestra como fue publicado, en inglés. Las agendas se publican los miércoles dos semanas antes de la reunión, con cambios el viernes anterior.")}</>} /></>}>
      <p>
        {tr(`${m.items.length} items`, `${m.items.length} asuntos`)}
        {district ? tr(`, ${own} naming District ${district} specifically.`, `, ${own} mencionan específicamente el Distrito ${district}.`) : "."}
        {" "}{m.register_url && <a href={m.register_url} rel="noopener">{tr("Register to speak", "Inscribirse para hablar")}</a>}
        {m.video_url && <> · <a href={m.video_url} rel="noopener">{tr("Watch live", "Ver en vivo")}</a></>}
      </p>
      {district && (
        <div className="seg-toggle" role="group" aria-label={tr("Show", "Mostrar")}>
          <button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>{tr("All items", "Todos los asuntos")}</button>
          <button type="button" aria-pressed={mine} onClick={() => setMine(true)}>{tr(`District ${district} and countywide`, `Distrito ${district} y todo el condado`)}</button>
        </div>
      )}
      <Disclosure key={String(mine)} defaultOpen={mine} title={mine ? tr("Items", "Asuntos") : tr("All items", "Todos los asuntos")} count={shown.length}>
        {sections.map((s) => (
          <div key={s}>
            <h3>{SECTION[s] ? tr(...SECTION[s]) : s}</h3>
            <ul className="bare agenda-items">
              {shown.filter((i) => i.section === s).map((i) => (
                <li key={i.number} lang="en">
                  <span className="item-no">{i.number}</span>
                  <div>
                    {i.status && <><span className="status-flag">{i.status}</span> </>}{i.department && i.text.startsWith(`${i.department} - `) ? <><strong>{i.department}</strong>{i.text.slice(i.department.length)}</> : i.text}
                    <div className="fine" lang={getLang()}>
                      {districtsLabel(i.districts)}
                      {i.files_url && <>{i.districts ? " · " : ""}<a href={i.files_url} rel="noopener">{tr("Staff report and documents", "Informe y documentos")}</a></>}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Disclosure>
      {recent}
    </SectionCard>
  );
}
