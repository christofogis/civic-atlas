import { Fold, useFolds } from "../components/Fold.jsx";
import { NotesList, Ref } from "../components/Notes.jsx";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import MeetingList from "../components/MeetingList.jsx";
import Follow from "../components/Follow.jsx";
import { congressOn, congressYears } from "../../lib/congress.js";
import { ordinal, date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import Clamp from "../components/Clamp.jsx";
import SectionCard, { Empty } from "../components/SectionCard.jsx";
import LearnLink from "../components/LearnLink.jsx";
import LinkedText from "../components/LinkedText.jsx";
import MemberLink from "../components/MemberLink.jsx";
import BillLink from "../components/BillLink.jsx";
import { LINK } from "../lib/linkText.js";
import { useHearingIds } from "../lib/useHearingIds.js";
import { committeePath, hearingPath, hearingsPath, memberPath } from "../lib/paths.js";
import { comparePath } from "../../lib/moneyGroup.js";
import { billName } from "../../lib/billTitles.js";
import { committeeActionText, reportedCount } from "../../lib/committeeAction.js";
import { useLang } from "../lib/i18n.jsx";
import { BillHead, bsClass } from "../components/BillStatusPill.jsx";
import { useBillStatuses, statusKey } from "../lib/useBillStatuses.js";
import { clockText, etSuffix } from "../lib/etClock.js";

const PAGE = 50;
const CURRENT = congressOn();
// Coverage starts with the 118th Congress.
const CONGRESS_OPTIONS = Array.from({ length: CURRENT - 117 }, (_, i) => CURRENT - i);
const SORTS = {
  action: { label: "Most recent action", es: "Acción más reciente", column: "latest_action_date" },
  referred: { label: "Most recently referred", es: "Remitidos más recientemente", column: "first_activity_date" },
  lobbying: { label: "Most organizations lobbying", es: "Más organizaciones haciendo cabildeo", column: "lobbying_clients" },
};

export default function Committee() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const congress = Number(params.get("congress")) || CURRENT;
  const sort = SORTS[params.get("sort")] ? params.get("sort") : "action";
  const [info, setInfo] = useState({ status: "loading" });
  const [bills, setBills] = useState({ status: "loading", rows: [] });
  const [shown, setShown] = useState(PAGE);
  const { open, toggle } = useFolds(["upcoming", "meetings", "members", "bills", "subcommittees"], info.status === "done", id);
  const hearingIds = useHearingIds(info.events ?? []);
  const [floor, setFloor] = useState(null);
  const stats = useBillStatuses([...bills.rows.slice(0, shown), ...(floor ?? []).slice(0, 8)]);
  const { lang } = useLang();
  const set = (k, v) => { const n = new URLSearchParams(params); n.set(k, v); setParams(n, { replace: true }); setShown(PAGE); };

  useEffect(() => {
    if (!/^[A-Z]{4}\d{0,2}$/.test(id ?? "")) { setInfo({ status: "missing" }); return; }
    (async () => {
      const [c, subs, mem, events] = await Promise.all([
        db.from("committees").select("committee_id,name,chamber,url,parent:parent_id(committee_id,name)").eq("committee_id", id).maybeSingle(),
        db.from("committees").select("committee_id,name").eq("parent_id", id).order("name"),
        db.from("committee_memberships").select("bioguide_id,side,rank,title,congress").eq("committee_id", id)
          .order("congress", { ascending: false }).order("side").order("rank"),
        db.from("upcoming_events").select("event_id,chamber,kind,event_date,event_time,committee_id,committee_name,title,status,source_url")
          .like("committee_id", `${id}%`).gte("event_date", new Date().toISOString().slice(0, 10)).order("event_date").limit(50),
      ]);
      if (c.error || !c.data) { setInfo({ status: c.error ? "error" : "missing" }); return; }
      const latest = mem.data?.[0]?.congress;
      const roster = (mem.data ?? []).filter((m) => m.congress === latest);
      const { data: people } = roster.length
        ? await db.from("member_directory").select("bioguide_id,name,party,chamber,state,district").in("bioguide_id", roster.map((r) => r.bioguide_id))
        : { data: [] };
      const byId = new Map((people ?? []).map((p) => [p.bioguide_id, p]));
      // Recent hearings and meetings of this committee and its subcommittees.
      const ids = [id, ...(subs.data ?? []).map((x) => x.committee_id)];
      const { data: meetings } = await db.from("committee_meetings").select("event_id,meeting_at,title,meeting_type,status,committee_ids")
        .overlaps("committee_ids", ids).lte("meeting_at", new Date(Date.now() + 864e5).toISOString())
        .order("meeting_at", { ascending: false }).limit(25);
      setInfo({ status: "done", committee: c.data, subs: subs.data ?? [], rosterCongress: latest, events: events.data ?? [], meetings: meetings ?? [],
        roster: roster.map((r) => ({ ...r, person: byId.get(r.bioguide_id) })) });
    })().catch(() => setInfo({ status: "error" }));
  }, [id]);

  useEffect(() => {
    setBills((b) => ({ ...b, status: "loading" }));
    db.from("committee_bills")
      .select("congress,bill_type,number,title,short_title,name,latest_action_date,latest_action_text,first_activity_date,activities,sponsor_bioguide_id,sponsor_name,lobbying_clients", { count: "exact" })
      .eq("committee_id", id).eq("congress", congress)
      .order(SORTS[sort].column, { ascending: false, nullsFirst: false }).order("number").limit(1000)
      .then(({ data, error, count }) => setBills(error ? { status: "error", rows: [] } : { status: "done", rows: data, count }));
  }, [id, congress, sort]);

  // Bills referred here that passed a chamber (a floor action), most recent first; the first 8 are shown at the
  // end of the page. All of them are read (keys and this committee's activities only) so the count of how many
  // the committee reported has its full denominator.
  useEffect(() => {
    if (!/^[A-Z]{4}\d{0,2}$/.test(id ?? "")) return;
    setFloor(null);
    // From the committee's side (indexed on committee and Congress), then sorted here: starting from
    // bills and ordering by date timed out for large committees such as Senate Finance (Dec 2026).
    db.from("bill_committees").select("activities,bills!inner(congress,bill_type,number,title,short_title,name,passed_house_date,passed_senate_date,latest_action_date)")
      .eq("committee_id", id).eq("congress", congress)
      .or("passed_house_date.not.is.null,passed_senate_date.not.is.null", { referencedTable: "bills" })
      .limit(2000)
      .then(({ data, error }) => setFloor(error ? [] : (data ?? []).map((r) => ({ ...r.bills, activities: r.activities ?? [] }))
        .sort((a, b) => (b.latest_action_date ?? "").localeCompare(a.latest_action_date ?? "") || a.number - b.number)), () => setFloor([]));
  }, [id, congress]);
  const actionLine = (b) => {
    const text = committeeActionText(b.activities, lang);
    return text && <div className="fine"><strong>{text}</strong>{b.activities?.length > 0 && <> · {tr("Record", "Registro (en inglés)")}: {b.activities.join(", ")}</>}</div>;
  };

  if (info.status === "missing") return <main className="page"><h1>{tr("Committee not found", "Comité no encontrado")}</h1><p><Link to="/committees">{tr("All committees", "Todos los comités")}</Link></p></main>;
  if (info.status === "error") return <main className="page"><p className="notice">{tr("Couldn't load this committee right now.", "No se pudo cargar este comité en este momento.")}</p></main>;
  if (info.status === "loading") return <main className="page"><p>{tr("Loading…", "Cargando…")}</p></main>;
  const { committee: c, subs, roster, rosterCongress, events, meetings } = info;
  const subNames = Object.fromEntries(subs.map((x) => [x.committee_id, x.name]));
  const sides = ["majority", "minority"].map((s) => [s, roster.filter((r) => r.side === s)]).filter(([, l]) => l.length);
  const chair = roster.find((r) => /^chair/i.test(r.title ?? ""))?.person?.name;
  const ranking = roster.find((r) => /ranking member/i.test(r.title ?? ""))?.person?.name;
  const chamberName = { house: tr("House", "Cámara:"), senate: tr("Senate", "Senado:"), joint: tr("Joint", "Conjunto:") }[c.chamber] ?? c.chamber;

  return (
    <main className="page wide">
      <p className="fine"><Link to="/committees">{tr("Committees", "Comités")}</Link>{c.parent && <> · <Link to={`/committee/${c.parent.committee_id}`}>{c.parent.name}</Link></>}</p>
      <h1>{c.chamber === "joint" || /^(house|senate)\b/i.test(c.name) ? c.name : `${chamberName} ${c.name}`}</h1>
      <LearnLink topic="congress-day-to-day" />
      {c.url && <p className="fine"><a className="tap" href={c.url}>{tr("Committee website", "Sitio web del comité (en inglés)")}</a></p>}
      <Follow calendar={`/api/calendar/committee/${c.committee_id}`} />

      <p className="fold-hint">{tr("Tap a topic to see the details.", "Toque un tema para ver los detalles.")}</p>
      <div className="folds">
      {events.length > 0 && (
        <Fold id="upcoming" title={tr("Coming up", "Próximamente")} open={open.has("upcoming")} onToggle={toggle}
          summary={tr(`${events.length} hearing${events.length === 1 ? "" : "s"} or meeting${events.length === 1 ? "" : "s"} scheduled, next on ${date(events[0].event_date)}`, `${events.length} audiencia${events.length === 1 ? "" : "s"} o reuni${events.length === 1 ? "ón programada" : "ones programadas"}, la próxima el ${date(events[0].event_date)}`)}>
          <ul className="plain">
            {events.map((e) => (
              <li key={e.event_id}>
                <strong>{date(e.event_date)}</strong>{e.event_time && <> {clockText(e.event_time)}{etSuffix()}</>} · {e.kind === "markup" ? tr("Markup", "Sesión de enmiendas") : e.kind === "hearing" ? tr("Hearing", "Audiencia") : tr("Meeting", "Reunión")}
                {e.committee_id !== c.committee_id && <> · <Link to={committeePath(e.committee_id)}>{e.committee_name}</Link></>}: {hearingIds.get(e.event_id) ? <><Link to={hearingPath(hearingIds.get(e.event_id))}>{e.title}</Link> <a className="fine" href={e.source_url}>{tr("Official notice", "Aviso oficial")}</a></> : <a href={e.source_url}>{e.title}</a>}
                {e.status && e.status !== "Scheduled" && <strong> ({e.status})</strong>}
              </li>
            ))}
          </ul>
        </Fold>
      )}

      {meetings.length > 0 && (
        <Fold id="meetings" title={tr("Recent hearings and meetings", "Audiencias y reuniones recientes")} open={open.has("meetings")} onToggle={toggle}
          summary={tr(`The ${meetings.length} most recent, latest on ${date(meetings[0].meeting_at ?? meetings[0].date)}`, `Las ${meetings.length} más recientes, la última el ${date(meetings[0].meeting_at ?? meetings[0].date)}`)}>
        <section className="section">
          <h3>{tr("Recent hearings and meetings", "Audiencias y reuniones recientes")}<Ref id="src-meetings" text={<>{tr("Source: Congress.gov committee meeting records. The 25 most recent are listed; each links to video, documents and, for House hearings, witnesses.", "Fuente: registros de reuniones de comités de Congress.gov. Se listan las 25 más recientes; cada una enlaza a video, documentos y, en audiencias de la Cámara, testigos.")}</>} /></h3>
          <MeetingList meetings={meetings} showCommittee committees={{ [c.committee_id]: tr("Full committee", "Comité en pleno"), ...subNames }} />
          <p className="fine"><Link to={hearingsPath({ committee: c.committee_id })}>{tr("Every hearing and meeting of this committee and its subcommittees, with filters", "Todas las audiencias y reuniones de este comité y sus subcomités, con filtros")}</Link></p>
        </section>
        </Fold>
      )}

      {subs.length > 0 && (
        <Fold id="subcommittees" title={tr("Subcommittees", "Subcomités")} open={open.has("subcommittees")} onToggle={toggle}
          summary={tr(`${subs.length} subcommittee${subs.length === 1 ? "" : "s"}`, `${subs.length} subcomité${subs.length === 1 ? "" : "s"}`)}>
          <ul className="plain columns">{subs.map((s) => <li key={s.committee_id}><Link to={committeePath(s.committee_id)}>{s.name}</Link></li>)}</ul>
        </Fold>
      )}

      <Fold id="members" title={tr("Members", "Miembros")} open={open.has("members")} onToggle={toggle}
        summary={roster.length ? [tr(`${roster.length} member${roster.length === 1 ? "" : "s"}`, `${roster.length} miembro${roster.length === 1 ? "" : "s"}`), chair && tr(`chair: ${chair}`, `presidencia: ${chair}`), ranking && tr(`ranking member: ${ranking}`, `miembro de mayor rango de la minoría: ${ranking}`)].filter(Boolean).join("; ") : tr("No membership on record", "No hay miembros registrados")}>
      <section className="section">
        <h3>{tr("Members", "Miembros")}{rosterCongress && tr(` (${ordinal(rosterCongress)} Congress)`, ` (${ordinal(rosterCongress)} Congreso)`)}<Ref id="src-members" text={<>{tr("Source: unitedstates/congress-legislators. Listed in committee rank order.", "Fuente: unitedstates/congress-legislators. En el orden de rango del comité.")}</>} /></h3>
        {sides.length === 0 ? <Empty>{tr("No membership on record.", "No hay miembros registrados.")}</Empty> : sides.map(([side, list]) => (
          <div key={side}>
            <h3 className="small">{side === "majority" ? tr("Majority", "Mayoría") : tr("Minority", "Minoría")}</h3>
            <ul className="plain columns">
              {list.map((r) => (
                <li key={r.bioguide_id}>
                  {r.person ? <MemberLink p={r.person} withTag /> : <Link to={memberPath(r.bioguide_id)}>{r.bioguide_id}</Link>}{r.title && <span className="fine"> · {r.title}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="fine"><Link to={comparePath({ committee: c.committee_id, congress: rosterCongress })}>{tr("Compare a group with an employer or PAC", "Comparar un grupo con un empleador o un PAC")}</Link></p>
      </section>
      </Fold>

      <Fold id="bills" title={tr("Bills referred", "Proyectos remitidos")} open={open.has("bills")} onToggle={toggle}
        summary={bills.status === "done" ? tr(`${(bills.count ?? bills.rows.length).toLocaleString()} in the ${ordinal(congress)} Congress`, `${(bills.count ?? bills.rows.length).toLocaleString()} en el ${ordinal(congress)} Congreso`) : bills.status === "error" ? tr("Couldn't load bills", "No se pudieron cargar los proyectos") : tr("Loading…", "Cargando…")}>
      <section className="section">
        <h3>{tr("Bills referred", "Proyectos remitidos")}<Ref id="src-bills" text={<>{tr("Source: GovInfo Bill Status (Library of Congress). Includes bills referred to this committee or later handled by it.", "Fuente: GovInfo Bill Status (Biblioteca del Congreso). Incluye proyectos remitidos a este comité o que este tramitó después.")}</>} /></h3>
        <div className="filters">
          <label>{tr("Congress", "Congreso")}{" "}
            <select value={congress} onChange={(e) => set("congress", e.target.value)}>
              {CONGRESS_OPTIONS.map((c) => <option key={c} value={c}>{ordinal(c)} ({congressYears(c)})</option>)}
            </select>
          </label>
          <label>{tr("Sort", "Ordenar")}{" "}
            <select value={sort} onChange={(e) => set("sort", e.target.value)}>
              {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{tr(s.label, s.es)}</option>)}
            </select>
          </label>
        </div>
        {bills.status === "error" && <p className="notice">{tr("Couldn't load bills.", "No se pudieron cargar los proyectos.")}</p>}
        {bills.status === "done" && <p>{tr(`${(bills.count ?? bills.rows.length).toLocaleString()} bills referred in the ${ordinal(congress)} Congress.`, `${(bills.count ?? bills.rows.length).toLocaleString()} proyectos remitidos en el ${ordinal(congress)} Congreso.`)}</p>}
        {bills.rows.length > 0 && (
          <table className={bills.status === "loading" ? "dim" : ""}>
            <thead><tr><th>{tr("Bill", "Proyecto")}</th><th>{tr("Referred", "Remitido")}</th><th>{tr("Latest action", "Última acción")}</th>{sort === "lobbying" && <th>{tr("Lobbying", "Cabildeo")}</th>}</tr></thead>
            <tbody>
              {bills.rows.slice(0, shown).map((b) => (
                <tr key={`${b.bill_type}-${b.number}`} className={bsClass(stats.get(statusKey(b))).trim() || undefined}>
                  <td><BillHead status={stats.get(statusKey(b))}><BillLink b={b} /> <Clamp lines={2}>{billName(b)}</Clamp></BillHead>
                    {actionLine(b)}
                    {b.sponsor_name && <div className="fine">{tr("Sponsor", "Patrocinador")}: <MemberLink p={{ bioguide_id: b.sponsor_bioguide_id, name: b.sponsor_name }} /></div>}</td>
                  <td className="fine">{date(b.first_activity_date)}</td>
                  <td><span className="fine">{date(b.latest_action_date)}</span><div><LinkedText text={b.latest_action_text} congress={b.congress} /></div></td>
                  {sort === "lobbying" && <td>{b.lobbying_clients.toLocaleString()}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {bills.rows.length > shown && <p><button className="link" onClick={() => setShown(shown + PAGE)}>{tr("Show more", "Mostrar más")}</button></p>}
        {bills.count > bills.rows.length && <p className="fine">{tr("Showing the first 1,000.", "Se muestran los primeros 1,000.")}</p>}
        {sort === "lobbying" && <p className="fine">{tr("Lobbying counts are organizations whose LD-2 reports, retrieved from LDA.gov, name the bill. The Senate Office of Public Records can't vouch for data or analyses derived from these reports after they're retrieved.", "Los conteos de cabildeo son organizaciones cuyos informes LD-2, obtenidos de LDA.gov, mencionan el proyecto. La Oficina de Registros Públicos del Senado no puede garantizar los datos ni los análisis derivados de estos informes después de obtenerlos.")} <Link to="/methods#lobbying">{tr(...LINK.aboutData)}</Link>.</p>}
      </section>
      </Fold>
      </div>
      {floor?.length > 0 && (
        <SectionCard className="related" title={tr("Related", "Relacionado")}>
          <h3 className="small">{tr(`Referred here and passed a chamber, ${ordinal(congress)} Congress`, `Remitidos aquí y aprobados por una cámara, ${ordinal(congress)} Congreso`)}</h3>
          <p>{tr(`This committee reported ${reportedCount(floor).toLocaleString()} of the ${floor.length.toLocaleString()} bills sent to it that passed a chamber. A bill can pass without a report: another committee may report it, or the chamber can take it up directly.`,
            `Este comité informó ${reportedCount(floor).toLocaleString()} de los ${floor.length.toLocaleString()} proyectos remitidos a él que aprobó una cámara. Un proyecto puede aprobarse sin informe: otro comité puede informarlo, o la cámara puede considerarlo directamente.`)}
            {" "}<Link className="fine" to="/methods#committee-action">{tr(...LINK.aboutData)}</Link></p>
          <ul className="plain">
            {floor.slice(0, 8).map((b) => (
              <li key={`${b.bill_type}-${b.number}`} className={bsClass(stats.get(statusKey(b))).trim() || undefined}><BillHead status={stats.get(statusKey(b))}><BillLink b={b} /> <Clamp lines={1}>{billName(b)}</Clamp></BillHead>
                <span className="fine"> · {[b.passed_house_date && tr(`passed House ${date(b.passed_house_date)}`, `aprobado por la Cámara el ${date(b.passed_house_date)}`), b.passed_senate_date && tr(`passed Senate ${date(b.passed_senate_date)}`, `aprobado por el Senado el ${date(b.passed_senate_date)}`)].filter(Boolean).join("; ")}</span>{actionLine(b)}</li>
            ))}
          </ul>
          <p className="fine"><Link to="/week#committees">{tr(...LINK.committeeCalendar)}</Link></p>
        </SectionCard>
      )}
      <NotesList />
    </main>
  );
}
