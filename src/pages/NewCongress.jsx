import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { tr } from "../lib/lang.js";
import { esClock } from "../lib/etClock.js";
import { STATE_NAMES, stateName, date } from "../lib/format.js";
import { PartyBadge } from "../components/PartyTag.jsx";
import SectionCard, { Empty } from "../components/SectionCard.jsx";
import { Disclosure } from "../components/Fold.jsx";
import LearnLink from "../components/LearnLink.jsx";
import LookupInline from "../components/LookupInline.jsx";
import { useStaticJson } from "../lib/useStaticJson.js";
import { myRepresentatives } from "../lib/myReps.js";
import { savedDistricts } from "../lib/savedDistricts.js";
import { CRS_POCKET } from "../lib/deskText.js";
import { congressOn } from "../../lib/congress.js";
import { NEXT, CONVENES, CONVENES_AT, NON_VOTING, MAJORITY, buildSeats, leaving, movedFrom, tally, majority, byState } from "../../lib/newCongress.js";

// Who is in the 120th Congress (/new-congress): party totals, who arrives and leaves by state, what the rules
// set for January 3, and what happens to unfinished bills. Names come from official lists (see
// scripts/data/new_congress.py) until the member data has the new terms, then from the member data.
const N = (n) => Number(n).toLocaleString();
const PLURAL = { Democrat: ["Democrats", "demócratas"], Republican: ["Republicans", "republicanos"], Independent: ["Independents", "independientes"] };
const plural = (p) => tr(...(PLURAL[p] ?? [p, p]));
const Cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const chamberName = (ch) => (ch === "house" ? tr("House", "Cámara de Representantes") : tr("Senate", "Senado"));
const URLS = {
  am20: "https://constitution.congress.gov/constitution/amendment-20/", crsHouse: "https://www.congress.gov/crs-product/RL30725",
  crsSenate: "https://www.congress.gov/crs-product/RS20722", gallery: "https://www.dailypress.senate.gov/", crsBills: "https://www.congress.gov/crs-product/R48533",
};
const Src = ({ href, children }) => <a className="nc-src" href={href} rel="noopener">{children}</a>;
const isoOf = (printed) => { const d = new Date(`${printed} 12:00 UTC`); return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10); };

function seatName(s) {
  if (s.chamber === "senate") return tr("U.S. Senate", "Senado de EE. UU.");
  if (s.state === "PR") return tr("Resident Commissioner", "Comisionado(a) Residente");
  if (NON_VOTING.has(s.state)) return tr("Delegate to the House", "Delegado(a) ante la Cámara");
  return Number(s.district) === 0 ? tr("U.S. House, whole state", "Cámara, todo el estado") : tr(`U.S. House, District ${s.district}`, `Cámara, distrito ${s.district}`);
}

export default function NewCongress() {
  const [params] = useSearchParams();
  const doc = useStaticJson("/data/new-congress-120.json");
  const last = useStaticJson("/data/congress/119.json");
  const [people, setPeople] = useState(null); // member_directory names, for links; null until read
  const [live, setLive] = useState(null);
  const begun = Date.now() >= CONVENES_AT;
  const mine = useMemo(() => myRepresentatives(), []);
  const saved = useMemo(() => new URLSearchParams(savedDistricts() ?? ""), []);
  useEffect(() => { document.title = tr("Who is in the new Congress · Civic Atlas", "Quiénes integran el nuevo Congreso · Civic Atlas"); }, []);
  useEffect(() => {
    let on = true;
    db.from("member_directory").select("bioguide_id,name,state").then(({ data }) => {
      if (!on || !data) return;
      const names = new Map(data.map((x) => [x.bioguide_id, x]));
      setPeople(names);
      // Only while this Congress is the one in session; afterwards the page stays a record of its first day.
      if (congressOn() !== NEXT) return;
      db.from("seat_holders").select("bioguide_id,chamber,state,district,senate_class,party,start_date,end_date,seat_status")
        .then(({ data: rows }) => on && rows && setLive(rows.map((r) => ({ ...r, name: names.get(r.bioguide_id)?.name }))));
    });
    return () => { on = false; };
  }, []);
  const seats = useMemo(() => (doc ? buildSeats(doc, live) : null), [doc, live]);
  const out = useMemo(() => (seats ? { house: leaving(doc, seats, "house"), senate: leaving(doc, seats, "senate") } : null), [doc, seats]);

  // The reader's state: the last lookup, or their remembered members' state.
  const home = saved.get("st") || [...mine].map((id) => people?.get(id)?.state).find(Boolean) || null;
  const asked = (params.get("state") ?? "").toUpperCase();
  const state = STATE_NAMES[asked] ? asked : home;
  const [ch0, p0] = (params.get("list") ?? "").split("-");
  const list = ["house", "senate"].includes(ch0) ? { ch: ch0, party: p0 || null } : null;
  useEffect(() => { if (seats && list) document.getElementById("list")?.scrollIntoView({ block: "start" }); }, [Boolean(seats), params.get("list")]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (seats && asked) document.getElementById("state")?.scrollIntoView({ block: "start" }); }, [Boolean(seats), asked]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!doc || !seats) return <main className="page"><h1>{tr("Who is in the new Congress", "Quiénes integran el nuevo Congreso")}</h1><p>{tr("Loading…", "Cargando…")}</p></main>;
  const t = { house: tally(seats.house), senate: tally(seats.senate) };
  const inRecord = seats.house.filter((s) => s.how === "record").length;
  const listed = isoOf(doc.house.published);
  const Name = ({ s }) => (<>{s.id && people?.has(s.id) ? <Link to={`/member/${s.id}`}>{s.name}</Link> : <span className="nc-name">{s.name}</span>} <PartyBadge party={s.party} /></>);

  return (
    <main className="page wide new-congress">
      <h1>{tr("Who is in the new Congress", "Quiénes integran el nuevo Congreso")}</h1>
      <Answer t={t} begun={begun} />
      <div className="nc-chambers">
        <Chamber ch="house" t={t.house} now={tally(doc.previous.house)} begun={begun}>
          {tr("Source: ", "Fuente: ")}<a href={doc.house.url} rel="noopener">{tr("House Clerk's list of members", "lista de miembros de la Secretaría de la Cámara")}</a>{listed && `, ${date(listed)}`}.{" "}
          {inRecord > 0 ? tr(`${N(inRecord)} of 441 members' new terms are now in the member record.`, `Los nuevos mandatos de ${N(inRecord)} de 441 miembros ya constan en el registro.`)
            : tr("The Clerk calls it unofficial until members are sworn in.", "La Secretaría la considera no oficial hasta que los miembros juren el cargo.")}{" "}
          {tr("The 6 members from DC and the territories can't vote on final passage and aren't counted.", "No se cuentan los 6 miembros de DC y los territorios, que no votan en la aprobación final.")}
        </Chamber>
        <Chamber ch="senate" t={t.senate} now={tally(doc.previous.senate)} begun={begun}>
          {tr("Sources: ", "Fuentes: ")}<a href="https://www.senate.gov/senators/" rel="noopener">senate.gov</a>{tr(" for seats not on the 2026 ballot, ", " para los escaños que no estuvieron en la boleta de 2026, ")}
          <a href={doc.senate.elect_url} rel="noopener">{tr("the Senate press gallery", "la galería de prensa del Senado")}</a>{tr(" for new senators, ", " para los senadores nuevos, ")}
          <a href={doc.senate.nominees_url} rel="noopener">{tr("the House Clerk's nominee list", "la lista de candidatos de la Secretaría de la Cámara")}</a>{tr(" for their party, and ", " para su partido, y ")}
          <a href="#senate-sources">{tr("each state's results", "los resultados de cada estado")}</a>{tr(" for re-elected senators.", " para los reelegidos.")}
        </Chamber>
      </div>

      <SectionCard id="states" title={tr("Who is arriving and who is leaving", "Quiénes llegan y quiénes se van")}
        sub={tr(`House: ${N(seats.house.filter((s) => s.status === "arriving").length)} arriving, ${N(out.house.length)} leaving. Senate: ${N(seats.senate.filter((s) => s.status === "arriving").length)} arriving, ${N(out.senate.length)} leaving.`,
          `Cámara: llegan ${N(seats.house.filter((s) => s.status === "arriving").length)}, se van ${N(out.house.length)}. Senado: llegan ${N(seats.senate.filter((s) => s.status === "arriving").length)}, se van ${N(out.senate.length)}.`)}>
        <p className="fine">{tr("Compared with who was serving in each chamber in late December 2026. Four House seats were vacant then. The lists don't say why someone is leaving.",
          "En comparación con quienes ocupaban cada cámara a fines de diciembre de 2026. Entonces había cuatro escaños vacantes en la Cámara. Las listas no dicen por qué alguien se va.")}</p>
        {!home && <div className="notice nc-look"><LookupInline /> {tr("to see your state first.", "para ver primero su estado.")}</div>}
        {state && <StatePanel st={state} yours={state === home} {...{ doc, seats, out, Name, mine, saved }} />}
        <Disclosure key={state ? "picked" : "all"} title={tr("Every state and territory", "Todos los estados y territorios")} defaultOpen={!state}
          summary={tr("New members out of all its seats in Congress", "Miembros nuevos entre todos sus escaños en el Congreso")}>
          <StateBars seats={seats} on={state} />
        </Disclosure>
      </SectionCard>

      <FirstDay begun={begun} />
      <Unfinished begun={begun} last={last} />
      <FullList {...{ seats, list, t, Name }} />
      <SenateSources seats={seats} />

      <section className="nc-more" aria-labelledby="nc-more-h">
        <h2 id="nc-more-h">{tr("More", "Más")}</h2>
        <ul className="plain">
          <li><Link to="/congress/119">{tr("What the 119th Congress did", "Qué hizo el 119.º Congreso")}</Link></li>
          <li><Link to="/leadership">{tr("Who leads each chamber", "Quién dirige cada cámara")}</Link></li>
          <li><Link to="/on-the-ballot?year=2026">{tr("Seats on the 2026 ballot", "Escaños en la boleta de 2026")}</Link></li>
          <li><Link to="/map">{tr("District map, including the new lines", "Mapa de distritos, con los límites nuevos")}</Link></li>
          <li><Link to="/methods#new-congress">{tr("How this page is put together", "Cómo se elabora esta página")}</Link></li>
        </ul>
        <p className="fine">{tr(`Lists read on ${date(doc.retrieved)}.`, `Listas consultadas el ${date(doc.retrieved)}.`)}</p>
      </section>
    </main>
  );
}

// The answer in two or three sentences, written the same way for any party.
function Answer({ t, begun }) {
  const m = { house: majority(t.house, "house"), senate: majority(t.senate, "senate") };
  const seats = (ch) => (ch === "house" ? tr(`${m.house.seats} of 435 House seats`, `${m.house.seats} de los 435 escaños de la Cámara`) : tr(`${m.senate.seats} of 100 Senate seats`, `${m.senate.seats} de los 100 del Senado`));
  const both = m.house && m.senate && m.house.party === m.senate.party;
  const has = (p) => (begun ? tr(`${plural(p)} hold`, `Los ${plural(p)} tienen`) : tr(`${plural(p)} will hold`, `Los ${plural(p)} tendrán`));
  const none = (ch) => (ch === "house" ? tr("No party has a majority of the 435 House seats.", "Ningún partido tiene mayoría de los 435 escaños de la Cámara.") : tr("No party has a majority of the 100 Senate seats.", "Ningún partido tiene mayoría de los 100 escaños del Senado."));
  const line = both
    ? tr(`${has(m.house.party)} a majority in both chambers: ${seats("house")} and ${seats("senate")}.`, `${has(m.house.party)} la mayoría en ambas cámaras: ${seats("house")} y ${seats("senate")}.`)
    : ["house", "senate"].map((ch) => (m[ch] ? tr(`${has(m[ch].party)} a majority of the ${chamberName(ch)}: ${seats(ch)}.`, `${has(m[ch].party)} la mayoría: ${seats(ch)}.`) : none(ch))).join(" ");
  return (
    <p className="lede">{line}{" "}
      {begun ? tr(`The 120th Congress began at noon Eastern on ${date(CONVENES)}.`, `El 120.º Congreso comenzó al mediodía, hora del Este, del ${date(CONVENES)}.`)
        : tr(`The 120th Congress begins at noon Eastern on ${date(CONVENES)}.`, `El 120.º Congreso comienza al mediodía, hora del Este, del ${date(CONVENES)}.`)}</p>
  );
}

// One chamber: a bar per party (same color for every party; the badge carries the letter), each opening
// the names behind it, with the old Congress's number for comparison.
function Chamber({ ch, t, now, begun, children }) {
  const was = new Map(now.parties), top = majority(t, ch);
  const parties = [...t.parties, ...now.parties.filter(([p]) => !t.parties.some(([x]) => x === p)).map(([p]) => [p, 0])].sort((a, z) => a[0].localeCompare(z[0]));
  const rows = [...parties.map(([p, n]) => ({ key: p, label: <><PartyBadge party={p} /> {Cap(plural(p))}</>, n, was: was.get(p) ?? 0, to: `?list=${ch}-${p}` })),
    ...(t.open ? [{ key: "open", label: begun ? tr("No member on record", "Sin miembro en el registro") : tr("Not confirmed", "Sin confirmar"), n: t.open, was: null, to: `?list=${ch}-open` }] : [])];
  return (
    <SectionCard title={chamberName(ch)} sub={<>{tr(`${MAJORITY[ch]} of ${t.total} seats is a majority.`, `${MAJORITY[ch]} de ${t.total} escaños son mayoría.`)}{top && top.over > 0 && <> {tr(`${plural(top.party)} have ${top.over} more than that.`, `Los ${plural(top.party)} tienen ${top.over} más.`)}</>}</>}>
      <ul className="rp-bars">
        {rows.map((r) => (
          <li key={r.key}><Link className="rp-bar" to={r.to}>
            <span className="rp-name">{r.label}{r.was != null && <span className="nc-was"> {tr(`${r.was} in late December`, `${r.was} a fines de diciembre`)}</span>}</span>
            <span className="rp-track nc-track"><span className="rp-fill" style={{ width: `${(100 * r.n) / t.total}%`, background: "var(--chart-1)" }} /><span className="nc-half" /></span>
            <span className="rp-num">{r.n}</span><span className="rp-go" aria-hidden="true">›</span>
          </Link></li>
        ))}
      </ul>
      <p className="fine">{tr("The line marks half the seats.", "La línea marca la mitad de los escaños.")}{ch === "senate" && t.parties.some(([p]) => p === "Independent") && <> {tr("In the 119th Congress, both independents sat with the Democrats to organize the Senate.", "En el 119.º Congreso, los dos independientes se sumaron a los demócratas para organizar el Senado.")}</>}
        {ch === "senate" && t.open > 0 && !begun && <> <a href="#senate-sources">{tr("Why a seat has no name", "Por qué un escaño no tiene nombre")}</a></>}</p>
      <p className="fine sources">{children}</p>
    </SectionCard>
  );
}

function StateBars({ seats, on }) {
  const rows = byState(seats).sort((a, z) => (NON_VOTING.has(a.state) - NON_VOTING.has(z.state)) || stateName(a.state).localeCompare(stateName(z.state)));
  return (
    <ul className="rp-bars nc-states">
      {rows.map((r) => (
        <li key={r.state}><Link className={`rp-bar${r.state === on ? " on" : ""}`} aria-current={r.state === on || undefined} to={`?state=${r.state}`}>
          <span className="rp-name">{stateName(r.state)}</span>
          <span className="rp-track"><span className="rp-fill" style={{ width: `${(100 * r.arriving) / r.seats}%`, background: "var(--chart-1)" }} /></span>
          <span className="rp-num">{tr(`${r.arriving} of ${r.seats}`, `${r.arriving} de ${r.seats}`)}</span><span className="rp-go" aria-hidden="true">›</span>
        </Link></li>
      ))}
    </ul>
  );
}

const seatOrder = (a, z) => (a.chamber === z.chamber ? (a.district ?? a.class ?? 0) - (z.district ?? z.class ?? 0) : a.chamber === "senate" ? -1 : 1);

// One state: arriving, leaving, then everyone who returns, and any seat with no confirmed name.
function StatePanel({ st, yours, doc, seats, out, Name, mine, saved }) {
  const all = [...seats.senate, ...seats.house].filter((s) => s.state === st).sort(seatOrder);
  const pick = (k) => all.filter((s) => s.status === k);
  const gone = [...out.senate, ...out.house].filter((s) => s.state === st).sort(seatOrder);
  const cds = saved.get("cg") === String(NEXT) ? (saved.get("cd") ?? "").split(",").map(Number) : null;
  const Tag = ({ s }) => (cds && yours && s.chamber === "house" && cds.includes(Number(s.district)) ? <strong className="nc-tag">{tr("your district", "su distrito")}</strong>
    : s.id && mine.has(s.id) ? <strong className="nc-tag">{tr("represents you", "le representa")}</strong> : null);
  const Rows = ({ rows, extra }) => <ul className="nc-rows">{rows.map((s) => <li key={`${s.chamber}${s.id ?? s.name}${s.district ?? s.class}`}><span className="nc-who"><Name s={s} /> <Tag s={s} /></span><span className="bg-meta">{seatName(s)}{extra?.(s)}</span></li>)}</ul>;
  const arriving = pick("arriving"), returning = pick("returning"), open = pick("open");
  const note = (s) => s.note && <span className="nc-note">{tr("Governor-elect of this state, according to the Senate press gallery. No replacement is in the official record yet.", "Gobernador(a) electo(a) del estado, según la galería de prensa del Senado. Aún no consta un reemplazo en el registro oficial.")}</span>;
  return (
    <div className="nc-state" id="state">
      <h3>{stateName(st)}{yours && <span className="fine"> · {tr("your state", "su estado")}</span>}</h3>
      <div className="nc-cols">
        <div><h4>{tr("Arriving", "Llegan")} <span className="fold-count">{arriving.length}</span></h4>
          {arriving.length ? <Rows rows={arriving} /> : <Empty>{tr("No new members from here.", "No hay miembros nuevos de aquí.")}</Empty>}</div>
        <div><h4>{tr("Leaving", "Se van")} <span className="fold-count">{gone.length}</span></h4>
          {gone.length ? <Rows rows={gone} extra={(s) => s.to && <> · {s.to.chamber === "senate" ? tr("moving to the Senate", "pasa al Senado") : tr("moving to the House", "pasa a la Cámara")}</>} /> : <Empty>{tr("No members from here are leaving.", "Ningún miembro de aquí se va.")}</Empty>}</div>
      </div>
      {open.length > 0 && <ul className="nc-rows">{open.map((s) => <li key={`${s.chamber}${s.district ?? s.class}`}><span className="nc-name">{seatName(s)}</span><OpenSeat s={s} /></li>)}</ul>}
      {returning.length > 0 && (
        <Disclosure title={tr("Returning", "Regresan")} count={returning.length} defaultOpen={returning.length <= 4}>
          <Rows rows={returning} extra={(s) => { const f = movedFrom(doc, s); return <>{f != null && <> · {tr(`was District ${f}`, `antes, distrito ${f}`)}</>}{note(s)}</>; }} />
        </Disclosure>
      )}
      <p className="fine">{tr("Some states drew new House districts for 2026, so a district number may cover a different area than before.", "Algunos estados trazaron nuevos distritos para 2026; un mismo número puede abarcar otra zona.")} <Link to={`/map?state=${st}`}>{tr("See the map", "Ver el mapa")}</Link></p>
    </div>
  );
}

function OpenSeat({ s }) {
  if (s.how !== "unconfirmed") return <span className="bg-meta">{tr("Vacant, or its member isn't in the member record yet.", "Vacante, o su miembro aún no consta en el registro.")}</span>;
  return <span className="bg-meta">{tr("We couldn't read the state's official result, so no name is shown. ", "No pudimos leer el resultado oficial del estado, así que no mostramos un nombre. ")}
    <a href={s.url} rel="noopener">{tr("The state's results site", "Sitio de resultados del estado")}</a></span>;
}

// January 3 in the order the Constitution, the law and each chamber's practice set. Only three clock times are
// set; the rest is an order, and the page says so.
function FirstDay({ begun }) {
  const crsH = tr("Congressional Research Service", "Servicio de Investigación del Congreso");
  const Step = ({ when, title, children }) => <li><span className="nc-when">{when}</span><div><strong>{title}</strong><p>{children}</p></div></li>;
  return (
    <SectionCard id="first-day" title={tr("What happens on January 3", "Qué ocurre el 3 de enero")}
      sub={tr("Times are Eastern. After noon, the order is set but the clock isn't.", "Hora del Este. Después del mediodía, el orden está fijado, pero no la hora.")}>
      <ol className="nc-day">
        <Step when={esClock("11:45 a.m.")} title={tr("The old Senate meets one last time", "El Senado saliente se reúne por última vez")}>
          {tr("It holds a brief session with no business, then adjourns for good.", "Celebra una sesión breve sin asuntos y luego levanta sus sesiones definitivamente.")} <Src href={URLS.gallery}>{tr("Senate press gallery", "Galería de prensa del Senado")}</Src></Step>
        <Step when={tr("Noon", "Mediodía")} title={tr("Old terms end and new terms begin", "Terminan los mandatos anteriores y comienzan los nuevos")}>
          {tr("The Constitution sets the hour. Both chambers meet.", "La Constitución fija la hora. Ambas cámaras se reúnen.")} <Src href={URLS.am20}>{tr("20th Amendment", "Enmienda XX")}</Src></Step>
      </ol>
      <div className="nc-cols">
        <div>
          <h3>{tr("Then, in the House", "Después, en la Cámara")}</h3>
          <ol className="nc-day">
            <Step when="1" title={tr("The Clerk opens the session", "La Secretaría abre la sesión")}>{tr("There is no Speaker yet, so the last House's Clerk presides. Members-elect record that they are present.", "Aún no hay presidente de la Cámara, así que preside la Secretaría anterior. Los miembros electos registran su presencia.")}</Step>
            <Step when="2" title={tr("Members elect a Speaker", "Los miembros eligen al presidente de la Cámara")}>{tr("Each says a name aloud when called. It takes a majority of the votes cast for a name. If no one has it, they vote again. Nothing else can happen first.", "Cada uno dice un nombre en voz alta al ser llamado. Se necesita la mayoría de los votos emitidos por un nombre. Si nadie la obtiene, votan de nuevo. Nada más puede ocurrir antes.")} {tr("In 2023 it took 15 votes over five days.", "En 2023 hicieron falta 15 votaciones en cinco días.")}</Step>
            <Step when="3" title={tr("Everyone takes the oath", "Todos juran el cargo")}>{tr("The longest-serving member swears in the Speaker. The Speaker then swears in all the others together.", "El miembro con más años de servicio toma juramento al presidente. Luego el presidente toma juramento a todos los demás a la vez.")}</Step>
            <Step when="4" title={tr("The House elects its officers", "La Cámara elige a sus funcionarios")}>{tr("These include the Clerk and the Sergeant at Arms, who are not members.", "Entre ellos, la Secretaría y el Sargento de Armas, que no son miembros.")}</Step>
            <Step when="5" title={tr("The House adopts its rules", "La Cámara adopta sus reglas")}>{tr("Each new House votes on its own rules, called the rules package. Debate is normally limited to one hour.", "Cada nueva Cámara vota sus propias reglas, el llamado paquete de reglas. El debate suele limitarse a una hora.")}</Step>
          </ol>
          <p className="fine">{tr("Source: ", "Fuente: ")}<Src href={URLS.crsHouse}>{crsH}, RL30725</Src></p>
        </div>
        <div>
          <h3>{tr("Then, in the Senate", "Después, en el Senado")}</h3>
          <ol className="nc-day">
            <Step when="1" title={tr("States' election certificates are presented", "Se presentan los certificados de elección de los estados")}>{tr("The Vice President presides.", "Preside el Vicepresidente.")}</Step>
            <Step when="2" title={tr("Senators elected in 2026 take the oath", "Juran los senadores elegidos en 2026")}>{tr("The Vice President usually swears them in four at a time. The other senators' terms continue.", "El Vicepresidente suele tomarles juramento de cuatro en cuatro. Los mandatos de los demás continúan.")}</Step>
            <Step when="3" title={tr("The roll is called", "Se pasa lista")}>{tr("This shows that a majority is present, which the Constitution requires.", "Así consta que está presente la mayoría, como exige la Constitución.")}</Step>
            <Step when="4" title={tr("Opening resolutions and leaders' remarks", "Resoluciones de apertura y palabras de los líderes")}>{tr("The Senate's rules carry over, so it doesn't need to vote on them again.", "Las reglas del Senado siguen vigentes, así que no necesita votarlas de nuevo.")}</Step>
          </ol>
          <p className="fine">{tr("Sources: ", "Fuentes: ")}<Src href={URLS.crsSenate}>{crsH}, RS20722</Src> · <Src href={URLS.gallery}>{tr("Senate press gallery", "Galería de prensa del Senado")}</Src></p>
        </div>
      </div>
      <p><Link to="/leadership">{begun ? tr("How each member voted for Speaker", "Cómo votó cada miembro para presidente de la Cámara") : tr("How past Speaker elections went", "Cómo fueron las elecciones anteriores de presidente de la Cámara")}</Link></p>
    </SectionCard>
  );
}

function Unfinished({ begun, last }) {
  return (
    <SectionCard id="bills" title={begun ? tr("Unfinished bills ended with the old Congress", "Los proyectos sin terminar acabaron con el Congreso anterior") : tr("Unfinished bills end with the old Congress", "Los proyectos sin terminar acaban con el Congreso anterior")}>
      <p>{tr("A bill that hasn't passed both chambers by noon on January 3 is over. To continue, someone must introduce it again, with a new number, and both chambers must pass it again.",
        "Un proyecto que no haya sido aprobado por ambas cámaras antes del mediodía del 3 de enero termina. Para continuar, alguien debe presentarlo de nuevo, con otro número, y ambas cámaras deben volver a aprobarlo.")} <Src href={URLS.crsBills}>{tr("Congressional Research Service, R48533", "Servicio de Investigación del Congreso, R48533")}</Src></p>
      <p><strong>{tr("One exception:", "Una excepción:")}</strong> {tr("a bill already sent to the President can still be signed. The President has 10 days, not counting Sundays. If it isn't signed by then, it doesn't become law.",
        "un proyecto ya enviado al Presidente aún puede firmarse. El Presidente tiene 10 días, sin contar los domingos. Si no lo firma en ese plazo, no se convierte en ley.")} <Src href={CRS_POCKET}>{tr("Congressional Research Service, IN11569", "Servicio de Investigación del Congreso, IN11569")}</Src></p>
      {last && <p><Link to="/bills?congress=119">{tr(`${N(last.introduced)} bills`, `${N(last.introduced)} proyectos`)}</Link> {tr("were introduced in the 119th Congress, and", "se presentaron en el 119.º Congreso, y")} <Link to="/congress/119#laws">{tr(`${N(last.law)} became law`, `${N(last.law)} se convirtieron en ley`)}</Link> {tr(`as of ${date(last.as_of)}. Parts of others were folded into those laws.`, `al ${date(last.as_of)}. Partes de otros se incorporaron a esas leyes.`)}</p>}
      <p><Link to="/week">{tr("Bills waiting for the President's signature", "Proyectos que esperan la firma del Presidente")}</Link></p>
      <LearnLink topic="how-a-bill-becomes-law" />
    </SectionCard>
  );
}

// Every name, by chamber and party: what each bar above opens.
function FullList({ seats, list, t, Name }) {
  const ch = list?.ch ?? "house";
  const rows = !list ? [] : seats[ch].filter((s) => !NON_VOTING.has(s.state) && (!list.party || (list.party === "open" ? !s.name : s.party === list.party && s.name)))
    .sort((a, z) => stateName(a.state).localeCompare(stateName(z.state)) || seatOrder(a, z));
  const states = [...new Set(rows.map((s) => s.state))];
  return (
    <SectionCard id="list" title={tr("Every member, by name", "Todos los miembros, por nombre")}>
      <div className="nc-chips" role="group" aria-label={tr("Choose a list", "Elija una lista")}>
        {["house", "senate"].flatMap((c) => [[null, t[c].total], ...t[c].parties, ...(t[c].open ? [["open", t[c].open]] : [])].map(([p, n]) => {
          const on = list && list.ch === c && (list.party ?? null) === p;
          return <Link key={`${c}${p}`} className={`nc-chip${on ? " on" : ""}`} aria-current={on || undefined} to={`?list=${c}${p ? `-${p}` : ""}`}>{chamberName(c)}: {p === null ? tr("all", "todos") : p === "open" ? tr("no name", "sin nombre") : plural(p)} {n}</Link>;
        }))}
      </div>
      {list && !rows.length && <Empty>{tr("No members match.", "Ningún miembro coincide.")}</Empty>}
      {rows.length > 0 && <div className="nc-list">{states.map((st) => (
        <div key={st} className="nc-list-st"><h3>{stateName(st)}</h3>
          <ul>{rows.filter((s) => s.state === st).map((s) => <li key={s.district ?? s.class}>{ch === "house" && <span className="nc-d">{Number(s.district) || "–"}</span>}{s.name ? <Name s={s} /> : <OpenSeat s={s} />}{s.status === "arriving" && <span className="fine"> {tr("new", "nuevo")}</span>}</li>)}</ul></div>
      ))}</div>}
    </SectionCard>
  );
}

// Where each name on the 2026 Senate ballot comes from.
function SenateSources({ seats }) {
  const rows = seats.senate.filter((s) => s.source === "state" || s.how === "unconfirmed").sort((a, z) => stateName(a.state).localeCompare(stateName(z.state)));
  if (!rows.length) return null;
  const gallery = seats.senate.filter((s) => s.source === "gallery").length;
  return (
    <SectionCard id="senate-sources" title={tr("Where the Senate names come from", "De dónde vienen los nombres del Senado")}>
      <p>{tr(`No single official list had all 100 names before January 3. The Senate press gallery names ${gallery} of the senators elected in 2026. For the seats below, we read the state's own results.`,
        `Ninguna lista oficial tenía los 100 nombres antes del 3 de enero. La galería de prensa del Senado nombra a ${gallery} de los senadores elegidos. Para los escaños siguientes, leímos los resultados del propio estado.`)}</p>
      <Disclosure title={tr("State results we used", "Resultados estatales que usamos")} count={rows.length} defaultOpen={rows.some((s) => s.how === "unconfirmed") && rows.length < 4}>
        <ul className="nc-rows">{rows.map((s) => (
          <li key={s.state}><span className="nc-name">{stateName(s.state)}</span>
            {s.how === "unconfirmed" ? <OpenSeat s={s} /> : <span className="bg-meta">{s.name}, <a href={s.url} rel="noopener">{tr(`${N(s.votes)} votes, the most in the race`, `${N(s.votes)} votos, la mayor cantidad`)}</a>.{" "}
              {s.official === true ? tr("The state marks these results official.", "El estado los marca como oficiales.") : s.official === false ? tr("The state's site still marks these results unofficial.", "El sitio del estado aún los marca como no oficiales.") : tr("The state's page doesn't say whether they are final.", "La página del estado no indica si son definitivos.")}</span>}</li>
        ))}</ul>
      </Disclosure>
    </SectionCard>
  );
}
