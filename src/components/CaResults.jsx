import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { date } from "../lib/format.js";
import { tr, locale } from "../lib/lang.js";
import { esClock } from "../lib/etClock.js";
import { PartyName } from "./PartyTag.jsx";

// California's November 3, 2026 results from the Secretary of State, built by scripts/data/ca_results.py.
// Counts, percent, names and party exactly as published. No winner is marked: the SOS doesn't mark one,
// and semi-official counts change until certification.
let cached = null;
export function useCaResults() {
  const [data, setData] = useState(cached);
  useEffect(() => {
    if (cached) return;
    fetch("/data/state/ca-results-2026.json").then((r) => (r.ok ? r.json() : false)).catch(() => false)
      .then((d) => { if (d) cached = d; setData(d); });
  }, []);
  return data;
}

export const OFFICE_TITLES = {
  "governor": ["Governor", "Gobernador(a)"],
  "lieutenant-governor": ["Lieutenant Governor", "Vicegobernador(a)"],
  "secretary-of-state": ["Secretary of State", "Secretario(a) de Estado"],
  "controller": ["Controller", "Contralor(a)"],
  "treasurer": ["Treasurer", "Tesorero(a)"],
  "attorney-general": ["Attorney General", "Procurador(a) General"],
  "insurance-commissioner": ["Insurance Commissioner", "Comisionado(a) de Seguros"],
  "superintendent-of-public-instruction": ["Superintendent of Public Instruction", "Superintendente de Instrucción Pública"],
};

// Party as the SOS prints it, with the site's letter badge (PartyName). A nonpartisan office gets no
// badge: "Non" in the returns API, "Non-Partisan" in the Statement of Vote.
function PrintedParty({ party }) {
  if (!party) return null;
  if (party === "Non" || /^non-?partisan$/i.test(party)) return <span className="fine">{tr("Nonpartisan", "No partidista")}</span>;
  return <PartyName party={party} label={party} />;
}

const pct = (p) => `${p.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const n = (v) => v.toLocaleString(locale());
const when = (iso) => esClock(new Date(iso).toLocaleString(locale(), { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" }));

// "Semi-official: counting continues, last updated …" or "Certified on …", with the source.
export function ResultsStatus({ data, race }) {
  const certified = data.status === "certified";
  const updated = race?.updated ?? data.updated;
  return (
    <p className="fine results-status">
      {certified
        ? (data.certified_on
          ? tr(`Certified on ${date(data.certified_on)} (Statement of Vote).`, `Certificados el ${date(data.certified_on)} (Declaración del Voto).`)
          : tr("Certified (Statement of Vote).", "Certificados (Declaración del Voto)."))
        : tr(`Semi-official: counting continues. Last updated by the Secretary of State ${updated ? when(updated) : data.updated_text} Pacific time.`,
          `Semioficiales: el conteo continúa. Última actualización de la Secretaría de Estado: ${updated ? when(updated) : data.updated_text}, hora del Pacífico.`)}
      {" "}
      <a href={race?.source_url ?? data.source.url} rel="noopener">{tr("California Secretary of State", "Secretaría de Estado de California")}</a>
      {!certified && <> · <a href={data.source.results_site} rel="noopener">electionresults.sos.ca.gov</a></>}
    </p>
  );
}

// One race: every candidate as listed by the SOS, votes and percent.
export function RaceResult({ race, title, memberLinks = true }) {
  return (
    <div className="race-result">
      {title && <h4>{title}</h4>}
      <table className="results-table">
        <thead><tr><th>{tr("Candidate", "Candidato(a)")}</th><th>{tr("Party (as printed)", "Partido (según la boleta)")}</th><th className="num">{tr("Votes", "Votos")}</th><th className="num">{tr("Percent", "Porcentaje")}</th></tr></thead>
        <tbody>
          {race.candidates.map((c) => (
            <tr key={c.name}>
              <td lang="en">{memberLinks && c.bioguide_id ? <Link to={`/member/${c.bioguide_id}`}>{c.name}</Link> : c.name}</td>
              <td><PrintedParty party={c.party} /></td>
              <td className="num">{n(c.votes)}</td>
              <td className="num">{pct(c.percent)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {race.reporting && <p className="fine" lang="en">{race.reporting}</p>}
    </div>
  );
}

// One statewide measure: Yes and No, votes and percent.
export function MeasureResult({ m }) {
  return (
    <div className="race-result">
      <h4>{tr(`Proposition ${m.number}`, `Proposición ${m.number}`)}</h4>
      <p className="official" lang="en">{m.title}</p>
      <table className="results-table">
        <thead><tr><th>{tr("Vote", "Voto")}</th><th className="num">{tr("Votes", "Votos")}</th><th className="num">{tr("Percent", "Porcentaje")}</th></tr></thead>
        <tbody>
          <tr><td>{tr("Yes", "Sí")}</td><td className="num">{n(m.yes_votes)}</td><td className="num">{pct(m.yes_percent)}</td></tr>
          <tr><td>{tr("No", "No")}</td><td className="num">{n(m.no_votes)}</td><td className="num">{pct(m.no_percent)}</td></tr>
        </tbody>
      </table>
    </div>
  );
}

// The 2026 race for one California legislative seat (type "upper" or "lower", district number), or null.
// Only the 20 even-numbered State Senate districts and all 80 Assembly districts were on the ballot.
export function caSeatRace(data, type, district) {
  if (!data || !String(data.election ?? "").startsWith("2026-")) return null;
  const list = type === "upper" ? data.state_senate : type === "lower" ? data.assembly : null;
  const d = Number(String(district ?? "").replace(/\D+/g, ""));
  return (list ?? []).find((r) => r.district === d) ?? null;
}

const seatName = (type, d) => (type === "upper"
  ? tr(`State Senate District ${d}`, `Distrito ${d} del Senado estatal`)
  : tr(`Assembly District ${d}`, `Distrito ${d} de la Asamblea`));

// The seat's 2026 race in full, for a state legislator's page. The race is the seat's, not the person's:
// it is shown with the seat's name, and no one is marked as winning.
export function CaSeatResult({ type, district }) {
  const data = useCaResults();
  const race = caSeatRace(data, type, district);
  if (!race) return null;
  return (
    <div id="ca-2026-seat-result">
      <h3>{tr(`November 3, 2026 general election for this seat: ${seatName(type, race.district)}`, `Elección general del 3 de noviembre de 2026 para este escaño: ${seatName(type, race.district)}`)}</h3>
      <RaceResult race={race} memberLinks={false} />
      <ResultsStatus data={data} race={race} />
      <PartyKey />
    </div>
  );
}

// One line for a lookup card: every candidate in the order the SOS lists them, with party and percent,
// and the source on the same line.
export function CaSeatResultLine({ type, district }) {
  const data = useCaResults();
  const race = caSeatRace(data, type, district);
  if (!race) return null;
  const certified = data.status === "certified";
  return (
    <p className="fine">
      {certified ? tr("November 3, 2026 result for this seat (certified): ", "Resultado del 3 de noviembre de 2026 para este escaño (certificado): ")
        : tr("November 3, 2026 result for this seat (semi-official): ", "Resultado del 3 de noviembre de 2026 para este escaño (semioficial): ")}
      {race.candidates.map((c, i) => <span key={c.name}>{i ? "; " : ""}<span lang="en">{c.name}</span>{c.party ? ` (${c.party})` : ""} {pct(c.percent)}</span>)}
      {". "}<a href={race.source_url} rel="noopener">{tr("California Secretary of State", "Secretaría de Estado de California")}</a>
    </p>
  );
}

// superintendent: only where the statewide races are listed, since that office is among them.
export function PartyKey({ superintendent = false }) {
  return (
    <p className="fine">
      {tr("Party as printed by the Secretary of State (its semi-official counts abbreviate: Dem = Democratic, Rep = Republican, NPP = No Party Preference).",
        "Partido según la Secretaría de Estado (sus conteos semioficiales abrevian: Dem = Demócrata, Rep = Republicano, NPP = Sin preferencia de partido).")}
      {superintendent && tr(" The Superintendent of Public Instruction is a nonpartisan office.", " El cargo de Superintendente de Instrucción Pública no es partidista.")}
      {" "}<Link to="/methods#ca-results">{tr("About these results", "Sobre estos resultados")}</Link>
    </p>
  );
}
