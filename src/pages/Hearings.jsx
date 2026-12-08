import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { tr } from "../lib/lang.js";
import { date, ordinal } from "../lib/format.js";
import { meetingHeading, witnessMatches } from "../../lib/meetings.js";
import { PAGE, parseHearingParams, likePattern, etMidnight, nextDay, committeeFamily, typePattern } from "../../lib/hearingSearch.js";
import { itemsLabel } from "../lib/meetingLabels.js";
import { meetingTime } from "../components/MeetingList.jsx";
import { Ref, NotesList } from "../components/Notes.jsx";
import { committeePath, hearingPath, hearingsPath, memberPath } from "../lib/paths.js";
import { LINK } from "../lib/linkText.js";

// /hearings: committee hearings, markups and meetings from the 118th Congress on, filtered by committee,
// chamber, Congress, type and date, and searched by the organization or title a witness gave. Newest first;
// every filter works the same for every committee and member. Nothing here is ranked or scored.
export default function Hearings() {
  const [params, setParams] = useSearchParams();
  const f = useMemo(() => parseHearingParams(params), [params]);
  const [committees, setCommittees] = useState([]);
  const [text, setText] = useState(f.witness);
  const [state, setState] = useState({ status: "loading" });
  const [person, setPerson] = useState(null);

  useEffect(() => { db.from("committees").select("committee_id,name,chamber,parent_id").order("name").then(({ data }) => setCommittees(data ?? []), () => {}); }, []);
  useEffect(() => setText(f.witness), [f.witness]);
  const set = (k, v) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); if (k !== "page") n.delete("page"); setParams(n, { replace: true, preventScrollReset: true }); };
  const names = useMemo(() => Object.fromEntries(committees.map((c) => [c.committee_id, c.parent_id ? `${committees.find((p) => p.committee_id === c.parent_id)?.name ?? ""}: ${c.name}` : c.name])), [committees]);
  const fullCommittees = committees.filter((c) => !c.parent_id);

  // The member filter: the committees the member sits on in their latest Congress on file (same rule for everyone).
  useEffect(() => {
    if (!f.member) { setPerson(null); return; }
    let live = true;
    (async () => {
      const [{ data: who }, { data: mem }] = await Promise.all([
        db.from("member_directory").select("bioguide_id,name").eq("bioguide_id", f.member).maybeSingle(),
        db.from("committee_memberships").select("committee_id,congress").eq("bioguide_id", f.member).order("congress", { ascending: false }).limit(60),
      ]);
      const top = mem?.[0]?.congress;
      if (live) setPerson({ id: f.member, name: who?.name ?? f.member, congress: top, ids: (mem ?? []).filter((r) => r.congress === top).map((r) => r.committee_id) });
    })().catch(() => live && setPerson({ id: f.member, name: f.member, ids: [] }));
    return () => { live = false; };
  }, [f.member]);

  const ids = useMemo(() => {
    if (f.member) return person ? person.ids : null;   // null: still loading
    if (f.committee) return committeeFamily(f.committee, committees.map((c) => c.committee_id));
    return [];
  }, [f.member, f.committee, person, committees]);

  useEffect(() => {
    if (ids === null) return;
    let live = true;
    setState((s) => ({ ...s, status: "loading" }));
    (async () => {
      let q = db.from("committee_meetings").select("event_id,congress,chamber,meeting_at,title,meeting_type,status,committee_ids,witnesses,has_transcript,transcripts", { count: "exact" });
      if (f.member || f.committee) q = ids.length ? q.overlaps("committee_ids", ids) : q.eq("event_id", "none");
      if (f.chamber) q = q.eq("chamber", f.chamber);
      if (f.congress) q = q.eq("congress", f.congress);
      if (f.type) q = q.ilike("meeting_type", typePattern(f.type));
      if (f.from) q = q.gte("meeting_at", etMidnight(f.from).toISOString());
      if (f.to) q = q.lt("meeting_at", etMidnight(nextDay(f.to)).toISOString());
      if (f.witness) q = q.ilike("witness_orgs", likePattern(f.witness));
      const { data, count, error } = await q.order("meeting_at", { ascending: false, nullsFirst: false }).range((f.page - 1) * PAGE, f.page * PAGE - 1);
      if (error) throw error;
      if (live) setState({ status: "done", rows: data ?? [], count: count ?? 0 });
    })().catch(() => live && setState({ status: "error" }));
    return () => { live = false; };
  }, [ids, f.chamber, f.congress, f.type, f.from, f.to, f.witness, f.page]);   // eslint-disable-line react-hooks/exhaustive-deps

  const pages = Math.max(1, Math.ceil((state.count ?? 0) / PAGE));
  const filtered = f.committee || f.member || f.chamber || f.congress || f.type || f.from || f.to || f.witness;
  const committeeLabel = (m) => m.committee_ids.map((c) => names[c]).filter(Boolean).slice(0, 2).join(" · ");

  return (
    <main className="page">
      <h1>{tr("Hearings and meetings", "Audiencias y reuniones")}<Ref id="src" text={<>{tr("Source: Congress.gov committee meeting records, from the 118th Congress (2023) on, updated daily.", "Fuente: registros de reuniones de comités de Congress.gov, desde el 118.º Congreso (2023), actualizados a diario.")} <Link to="/methods#hearings">{tr(...LINK.aboutData)}</Link>.</>} /></h1>
      <p className="lede">{tr("Committee hearings, markups and business meetings in both chambers. Search by the organization a witness gave, for example a company's name, to find every hearing where someone from it testified.", "Audiencias, sesiones de enmiendas y reuniones de trabajo de los comités de ambas cámaras. Busque por la organización que indicó un testigo, por ejemplo el nombre de una empresa, para hallar todas las audiencias en las que habló alguien de ella.")}</p>

      <form className="filters" role="search" onSubmit={(e) => { e.preventDefault(); set("witness", text.trim()); }}>
        <label>{tr("Witness organization or title", "Organización o cargo del testigo")}{" "}
          <input type="search" value={text} maxLength={80} placeholder="NVIDIA" onChange={(e) => setText(e.target.value)} />
        </label>
        <button type="submit">{tr("Search", "Buscar")}</button>
        <label>{tr("Committee", "Comité")}{" "}
          <select value={f.committee} onChange={(e) => { const n = new URLSearchParams(params); n.delete("member"); n.delete("page"); if (e.target.value) n.set("committee", e.target.value); else n.delete("committee"); setParams(n, { replace: true, preventScrollReset: true }); }}>
            <option value="">{tr("All", "Todos")}</option>
            {["house", "senate", "joint"].map((ch) => (
              <optgroup key={ch} label={{ house: tr("House", "Cámara de Representantes"), senate: tr("Senate", "Senado"), joint: tr("Joint", "Conjuntos") }[ch]}>
                {fullCommittees.filter((c) => c.chamber === ch).map((c) => <option key={c.committee_id} value={c.committee_id}>{c.name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label>{tr("Chamber", "Cámara")}{" "}
          <select value={f.chamber} onChange={(e) => set("chamber", e.target.value)}>
            <option value="">{tr("Both", "Ambas")}</option>
            <option value="house">{tr("House", "Cámara de Representantes")}</option>
            <option value="senate">{tr("Senate", "Senado")}</option>
          </select>
        </label>
        <label>{tr("Type", "Tipo")}{" "}
          <select value={f.type} onChange={(e) => set("type", e.target.value)}>
            <option value="">{tr("All", "Todos")}</option>
            <option value="hearing">{tr("Hearing", "Audiencia")}</option>
            <option value="markup">{tr("Markup", "Sesión de enmiendas")}</option>
            <option value="meeting">{tr("Meeting", "Reunión")}</option>
          </select>
        </label>
        <label>{tr("Congress", "Congreso")}{" "}
          <select value={f.congress || ""} onChange={(e) => set("congress", e.target.value)}>
            <option value="">{tr("All", "Todos")}</option>
            {[120, 119, 118].map((c) => <option key={c} value={c}>{ordinal(c)}</option>)}
          </select>
        </label>
        <label>{tr("From", "Desde")}{" "}<input type="date" value={f.from} onChange={(e) => set("from", e.target.value)} /></label>
        <label>{tr("To", "Hasta")}{" "}<input type="date" value={f.to} onChange={(e) => set("to", e.target.value)} /></label>
        {filtered && <button type="button" className="link" onClick={() => { setText(""); setParams({}, { replace: true }); }}>{tr("Clear filters", "Quitar filtros")}</button>}
      </form>

      {f.member && person && (
        <p className="fine">
          {tr(`Meetings of the committees and subcommittees ${person.name} sits on${person.congress ? ` in the ${ordinal(person.congress)} Congress` : ""}. Sitting on a committee is not the same as attending a meeting; `, `Reuniones de los comités y subcomités de los que forma parte ${person.name}${person.congress ? ` en el ${person.congress}.º Congreso` : ""}. Formar parte de un comité no es lo mismo que asistir a una reunión; `)}
          {tr("committees don't publish an official attendance list.", "los comités no publican una lista oficial de asistencia.")} <Link to={memberPath(f.member, "committees")}>{tr("Back to their page", "Volver a su página")}</Link>
        </p>
      )}

      {state.status === "loading" && !state.rows && <p>{tr("Loading…", "Cargando…")}</p>}
      {state.status === "error" && <p className="notice">{tr("Couldn't load hearings right now. Try again shortly.", "No se pudieron cargar las audiencias en este momento. Inténtelo de nuevo en un momento.")}</p>}
      {state.rows && (
        <>
          <p className="fine" aria-live="polite">
            {state.count === 0 ? tr("No meetings match these filters.", "Ninguna reunión coincide con estos filtros.")
              : tr(`${state.count.toLocaleString("en-US")} meeting${state.count === 1 ? "" : "s"}, newest first.`, `${state.count.toLocaleString("es-US")} reunion${state.count === 1 ? "" : "es"}, las más recientes primero.`)}
            {f.witness && <> {tr("Witness search covers meetings whose witness list is in the central record: House hearings. Senate committees post theirs on their own websites, so a Senate hearing won't appear here even if someone from the organization testified.", "La búsqueda de testigos cubre las reuniones cuya lista de testigos está en el registro central: audiencias de la Cámara. Los comités del Senado publican las suyas en sus propios sitios web, por lo que una audiencia del Senado no aparecerá aquí aunque haya hablado alguien de la organización.")}</>}
          </p>
          {state.count === 0 && !filtered && <p>{tr("No committee meetings are on file yet.", "Aún no hay reuniones de comités registradas.")}</p>}
          <ul className="plain meetings">
            {state.rows.map((m) => {
              const heading = meetingHeading(m.title, m.meeting_type, itemsLabel).heading;
              const hits = f.witness ? witnessMatches(m.witnesses, f.witness) : [];
              return (
                <li key={m.event_id}>
                  <span className="fine">{meetingTime(m)}{m.meeting_type && <> · {m.meeting_type}</>}
                    {m.status && !/^scheduled$/i.test(m.status) && <strong> · {m.status}</strong>}
                    {" · "}{m.chamber === "house" ? tr("House", "Cámara") : tr("Senate", "Senado")}
                    {committeeLabel(m) && <> · {m.committee_ids[0] && names[m.committee_ids[0]] ? <Link to={committeePath(m.committee_ids[0])}>{committeeLabel(m)}</Link> : committeeLabel(m)}</>}</span>
                  <div><Link to={hearingPath(m.event_id)}>{heading}</Link></div>
                  {hits.length > 0 && (
                    <ul className="plain fine">
                      {hits.map((w, i) => <li key={i}>{tr("Witness", "Testigo")}: {w.name}{[w.position, w.organization].filter(Boolean).length > 0 && <>, {[w.position, w.organization].filter(Boolean).join(", ")}</>}</li>)}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
          {pages > 1 && (
            <p className="pager">
              <button type="button" disabled={f.page <= 1} onClick={() => set("page", String(f.page - 1))}>{tr("Newer", "Más recientes")}</button>
              {" "}{tr(`Page ${f.page} of ${pages}`, `Página ${f.page} de ${pages}`)}{" "}
              <button type="button" disabled={f.page >= pages} onClick={() => set("page", String(f.page + 1))}>{tr("Older", "Más antiguas")}</button>
            </p>
          )}
        </>
      )}
      <p className="fine">{tr("Dates and times are Eastern. A meeting's page lists its witnesses, documents and video and the committee's members; committees don't publish an official attendance list.", "Las fechas y horas son del Este. La página de cada reunión muestra sus testigos, documentos y video, y los miembros del comité; los comités no publican una lista oficial de asistencia.")} <Link to="/committees">{tr("All committees", "Todos los comités")}</Link></p>
      <NotesList />
    </main>
  );
}
