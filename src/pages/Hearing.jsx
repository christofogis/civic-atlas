import { NotesList, Ref } from "../components/Notes.jsx";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { billLabel, ordinal } from "../lib/format.js";
import { statementFor, meetingHeading } from "../../lib/meetings.js";
import { itemsLabel } from "../lib/meetingLabels.js";
import { meetingTime } from "../components/MeetingList.jsx";
import CommitteeRoster from "../components/CommitteeRoster.jsx";
import { tr } from "../lib/lang.js";
import SectionCard from "../components/SectionCard.jsx";
import BillLink from "../components/BillLink.jsx";
import { LINK } from "../lib/linkText.js";
import { committeePath, hearingPath, hearingsPath, nominationsPath } from "../lib/paths.js";
import { comparePath } from "../../lib/moneyGroup.js";
import { date } from "../lib/format.js";
import { billName } from "../../lib/billTitles.js";

const videoLabel = (url) => /youtube\.com|youtu\.be/.test(url) ? "Video (YouTube)"
  : /senate\.gov\/isvp/.test(url) ? tr("Video (Senate)", "Video (Senado)") : /congress\.gov\/event/.test(url) ? tr("Video and record (Congress.gov)", "Video y registro (Congress.gov)") : "Video";
const TYPE_ES = { "hearing": "audiencia", "open hearing": "audiencia abierta", "closed hearing": "audiencia cerrada", "markup": "sesión de enmiendas",
  "meeting": "reunión", "open business meeting": "reunión de trabajo abierta", "closed business meeting": "reunión de trabajo cerrada", "business meeting": "reunión de trabajo" };

// One committee hearing, markup or business meeting.
export default function Hearing() {
  const { id } = useParams();
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    if (!/^\d{1,9}$/.test(id ?? "")) { setState({ status: "missing" }); return; }
    setState({ status: "loading" });
    (async () => {
      const { data: m, error } = await db.from("committee_meetings").select("*").eq("event_id", id).maybeSingle();
      if (error) throw error;
      if (!m) { setState({ status: "missing" }); return; }
      const refs = m.bill_refs.map((r) => r.split("-")).map(([c, t, n]) => ({ congress: Number(c), bill_type: t, number: Number(n) }));
      const [committees, bills] = await Promise.all([
        m.committee_ids.length ? db.from("committees").select("committee_id,name,chamber,url,parent:parent_id(committee_id,name,url)").in("committee_id", m.committee_ids) : { data: [] },
        refs.length ? db.from("bills").select("congress,bill_type,number,short_title,name,title")
          .or(refs.map((r) => `and(congress.eq.${r.congress},bill_type.eq.${r.bill_type},number.eq.${r.number})`).join(",")) : { data: [] },
      ]);
      setState({ status: "done", m, committees: committees.data ?? [], refs, bills: bills.data ?? [] });
    })().catch(() => setState({ status: "error" }));
  }, [id]);

  if (state.status === "loading") return <main className="page"><p>{tr("Loading…", "Cargando…")}</p></main>;
  if (state.status === "missing") return <main className="page"><h1>{tr("Meeting not found", "Reunión no encontrada")}</h1><p>{tr("Committee meetings from the 118th Congress (2023) on are covered.", "Se incluyen las reuniones de comités desde el 118.º Congreso (2023).")} <Link to="/committees">{tr("All committees", "Todos los comités")}</Link></p></main>;
  if (state.status === "error") return <main className="page"><p className="notice">{tr("Couldn't load this meeting right now. Try again shortly.", "No se pudo cargar esta reunión. Inténtelo de nuevo en un momento.")}</p></main>;

  const { m, committees, refs, bills } = state;
  const chamberName = m.chamber === "house" ? "House" : "Senate";
  const typeLower = (m.meeting_type ?? "meeting").toLowerCase();
  const billFor = (r) => bills.find((b) => b.congress === r.congress && b.bill_type === r.bill_type && b.number === r.number);
  // Where a Senate committee posts its witnesses: the committee's own site (the parent's for a subcommittee).
  const site = committees.map((c) => c.url ?? c.parent?.url).find(Boolean);
  const isHearing = /hearing/i.test(m.meeting_type ?? "");
  const { heading, agenda } = meetingHeading(m.title, m.meeting_type, itemsLabel);

  return (
    <main className="page">
      <p className="fine">
        {tr(`${chamberName} committee ${typeLower}`, `${TYPE_ES[typeLower] ?? typeLower} de comité del ${m.chamber === "house" ? "la Cámara" : "Senado"}`.replace(/^./, (c) => c.toUpperCase()))} · {ordinal(m.congress)} {tr("Congress", "Congreso")}
      </p>
      <h1>{heading}<Ref id="src" text={<>{tr("Source", "Fuente")}: <a href={m.source_url}>{tr("Congress.gov committee meeting record", "registro de reunión de comité en Congress.gov")}</a>. {tr("Times are Eastern.", "Horas en la zona del Este.")} <Link to="/methods#hearings">{tr(...LINK.aboutData)}</Link>.</>} /></h1>
      {agenda && <ul className="plain agenda">{agenda.map((l, i) => <li key={i}>{l}</li>)}</ul>}
      <p>
        {meetingTime(m)}{m.location && <> · {m.location}</>}
        {m.status && !/^scheduled$/i.test(m.status) && <> · <strong>{m.status}</strong></>}
      </p>
      {committees.length > 0 && (
        <p>
          {committees.map((c, i) => (
            <span key={c.committee_id}>{i > 0 && " · "}<Link to={committeePath(c.committee_id)}>{c.parent ? `${c.parent.name}: ${c.name}` : /^(House|Senate|Joint)\b/.test(c.name) ? c.name : `${chamberName} ${c.name}`}</Link></span>
          ))}
        </p>
      )}

      {m.videos.length > 0 && (
        <SectionCard title={tr("Watch", "Ver")}>
          <ul className="plain">{m.videos.map((v) => <li key={v.url}><a href={v.url}>{videoLabel(v.url)}</a></li>)}</ul>
        </SectionCard>
      )}

      {(m.witnesses.length > 0 || (m.chamber === "senate" && isHearing)) && (
        <SectionCard title={tr("Witnesses", "Testigos")}>
          {m.witnesses.length > 0 ? (
            <ul className="plain">
              {m.witnesses.map((w, i) => {
                const st = statementFor(w, m.statements);
                return (
                  <li key={i}>
                    <strong>{w.name}</strong>{[w.position, w.organization].filter(Boolean).length > 0 && <>, {[w.position, w.organization].filter(Boolean).join(", ")}</>}
                    {st && <> · <a href={st}>{tr("Written statement", "Declaración escrita (en inglés)")}</a></>}
                    {w.organization && <> · <Link className="fine" to={hearingsPath({ witness: w.organization })}>{tr("Other hearings with a witness from this organization", "Otras audiencias con un testigo de esta organización")}</Link></>}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p>
              {tr("Senate committees post witness lists on their own websites; the central congressional record doesn't include them.", "Los comités del Senado publican las listas de testigos en sus propios sitios web; el registro central del Congreso no las incluye.")}
              {site && <> {tr("See the", "Vea el")} <a href={site}>{tr("committee's website", "sitio web del comité")}</a>.</>}
            </p>
          )}
          {m.witnesses.length > 0 && m.statements.length > 0 && <p className="fine">{tr("Biographies and disclosure forms are on the", "Las biografías y los formularios de divulgación están en la")} <a href={m.source_url}>{tr("Congress.gov page", "página de Congress.gov")}</a>.</p>}
        </SectionCard>
      )}

      {(refs.length > 0 || m.nomination_refs.length > 0) && (
        <SectionCard title={tr("On the agenda", "En la agenda")}>
          <ul className="plain">
            {refs.map((r) => {
              const b = billFor(r);
              const label = billLabel(r);
              return (
                <li key={`${r.congress}-${r.bill_type}-${r.number}`}>
                  {b ? <BillLink b={r} /> : label}
                  {b && <> · <span lang="en">{billName(b)}</span></>}
                </li>
              );
            })}
            {m.nomination_refs.length > 0 && <li>{tr("Nominations", "Nominaciones")}: {m.nomination_refs.map((n, i) => <span key={n}>{i ? ", " : ""}<Link to={nominationsPath({ congress: m.congress, q: n.split("-")[0] })}>{n}</Link></span>)} (<Link to={nominationsPath({ congress: m.congress })}>{tr("Senate votes on nominations", "Votaciones del Senado sobre nominaciones")}</Link>)</li>}
          </ul>
        </SectionCard>
      )}

      {/* The subcommittee's roster for a subcommittee meeting, otherwise the full committee's. */}
      <CommitteeRoster committeeIds={[...m.committee_ids.filter((c) => c.length > 4), ...m.committee_ids.filter((c) => c.length === 4)]} congress={m.congress}
        title={tr("Committee members at the time", "Miembros del comité en ese momento")} alphabetical
        note={<>{tr(`Everyone on the committee's roster for the ${ordinal(m.congress)} Congress, majority and minority as the committee lists them, each in alphabetical order by last name. `,
          `Todos los integrantes de la lista del comité en el ${m.congress}.º Congreso, mayoría y minoría como las presenta el comité, cada una en orden alfabético por apellido. `)}
          <strong>{tr("Committees don't publish an official attendance list. Who asked questions is in the printed transcript, which the Government Publishing Office usually posts months later.",
            "Los comités no publican una lista oficial de asistencia. Quién hizo preguntas consta en la transcripción impresa, que la Oficina de Publicaciones del Gobierno (GPO) suele publicar meses después.")}</strong></>} />

      <p className="fine"><Link to={comparePath({ hearing: m.event_id })}>{tr("Compare a group with an employer or PAC", "Comparar un grupo con un empleador o un PAC")}</Link></p>

      {m.documents.length > 0 && (
        <SectionCard title={tr("Documents", "Documentos")}>
          <ul className="plain">
            {m.documents.map((d, i) => (
              <li key={i}>{d.url ? <a href={d.url}>{d.name ?? d.type ?? tr("Document", "Documento")}</a> : (d.name ?? d.type)}{d.type && d.name && d.type !== d.name && <span className="fine"> · {d.type}</span>}</li>
            ))}
          </ul>
        </SectionCard>
      )}

      {(m.transcripts ?? []).length > 0 ? (
        <SectionCard title={tr("Printed transcript", "Transcripción impresa")}>
          <ul className="plain">
            {m.transcripts.map((t) => <li key={t.jacket}><a href={t.url}>{tr("Hearing transcript on GovInfo (Government Publishing Office)", "Transcripción de la audiencia en GovInfo (Oficina de Publicaciones del Gobierno)")}{t.part ? ` · ${tr("part", "parte")} ${t.part}` : ""}</a></li>)}
          </ul>
          <p className="fine">{tr("Also linked from the", "También enlazada desde la")} <a href={m.source_url}>{tr("Congress.gov page", "página de Congress.gov")}</a>.</p>
        </SectionCard>
      ) : m.has_transcript ? (
        <p>{tr("A printed transcript has been published; it's linked from the", "Se publicó una transcripción impresa; está enlazada desde la")} <a href={m.source_url}>{tr("Congress.gov page", "página de Congress.gov")}</a>.</p>
      ) : isHearing && (
        <p className="fine">{tr("No printed transcript is listed yet. The Government Publishing Office usually posts it months after the hearing.", "Aún no hay transcripción impresa. La Oficina de Publicaciones del Gobierno suele publicarla meses después de la audiencia.")}</p>
      )}

      <HearingRelated m={m} />
      <NotesList />
    </main>
  );
}

// The same committee's next and previous meetings, three each, and the calendar they sit in.
function HearingRelated({ m }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let live = true;
    const ids = m.committee_ids.length ? m.committee_ids : null;
    if (!ids || !m.meeting_at) { setRows({ next: [], prev: [] }); return; }
    const base = () => db.from("committee_meetings").select("event_id,meeting_at,title,meeting_type,committee_ids").overlaps("committee_ids", ids).neq("event_id", m.event_id);
    Promise.all([
      base().gt("meeting_at", m.meeting_at).order("meeting_at").limit(3),
      base().lt("meeting_at", m.meeting_at).order("meeting_at", { ascending: false }).limit(3),
    ]).then(([n, p]) => live && setRows({ next: n.data ?? [], prev: p.data ?? [] }), () => live && setRows({ next: [], prev: [] }));
    return () => { live = false; };
  }, [m.event_id]);
  const list = (items) => (
    <ul className="plain">{items.map((x) => {
      const h = meetingHeading(x.title, x.meeting_type, itemsLabel).heading;
      return <li key={x.event_id}><span className="fine">{date(x.meeting_at)} · </span><Link to={hearingPath(x.event_id)}>{h}</Link></li>;
    })}</ul>
  );
  const parent = m.committee_ids.find((c) => c.length === 4) ?? m.committee_ids[0]?.slice(0, 4);
  return (
    <SectionCard className="related" title={tr("Related", "Relacionado")}>
      {rows?.next.length > 0 && <><h3 className="small">{tr("Next meetings of this committee", "Próximas reuniones de este comité")}</h3>{list(rows.next)}</>}
      {rows?.prev.length > 0 && <><h3 className="small">{tr("Previous meetings of this committee", "Reuniones anteriores de este comité")}</h3>{list(rows.prev)}</>}
      <p className="fine">
        {parent && <><Link to={committeePath(parent)}>{tr("The committee's page", "La página del comité")}</Link> · </>}
        <Link to={hearingsPath({ committee: parent })}>{tr("All hearings and meetings of this committee", "Todas las audiencias y reuniones de este comité")}</Link> · <Link to="/week#committees">{tr(...LINK.committeeCalendar)}</Link>
      </p>
    </SectionCard>
  );
}
