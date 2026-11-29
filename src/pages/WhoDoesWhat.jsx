import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useLang } from "../lib/i18n.jsx";
import { stateName } from "../lib/format.js";
import { LEGISLATURES, LEVEL_ROWS, OFFICES, legislatureLinks, officeInfo, officialsByOffice } from "../lib/offices.js";
import { savedDistricts } from "../lib/savedDistricts.js";
import { loadLocal } from "../lib/local.js";
import { partyClass } from "../components/PartyTag.jsx";
import { StatePartyTag } from "../components/StateOfficialCard.jsx";
import { OfficeFacts } from "../components/OfficeLine.jsx";
import LevelsDiagram from "../components/LevelsDiagram.jsx";

// Who does what: every office a resident can vote for, compared (how many, term, chosen by, what
// they decide), from src/lib/offices.js with each row's sources. With a lookup remembered on this
// device, each row also names the visitor's own officials (from the saved district numbers; no
// address is stored or sent).
const letter = (p) => (p === "Democrat" ? "D" : p === "Republican" ? "R" : p ? p[0] : "");

function Person({ p }) {
  return (
    <span className="who-name">{p.name}{p.party && <> {p.federal
      ? <span className={partyClass(p.party)} title={p.party}>{letter(p.party)}</span>
      : <StatePartyTag party={p.party} />}</>}</span>
  );
}

function OfficeTable({ keys, place, mine, caption }) {
  const { t } = useLang();
  return (
    <table className="office-table">
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr><th scope="col">{t("Office", "Cargo")}</th><th scope="col">{t("How many", "Cuántos")}</th><th scope="col">{t("Term", "Período")}</th>
          <th scope="col">{t("Chosen by", "Elegido por")}</th><th scope="col">{t("What they decide", "Qué deciden")}</th></tr>
      </thead>
      <tbody>
        {keys.map((k) => {
          const e = officeInfo(k, place);
          if (!e) return null;
          const yours = mine?.[k] ?? [];
          return (
            <tr key={k}>
              <th scope="row" className="row-head ot-office">
                <strong>{t(...e.title)}</strong>
                {yours.length > 0 && <span className="mine-note">{t("Yours: ", "Suyos: ")}{yours.map((p, i) => <span key={p.key}>{i ? ", " : ""}<Person p={p} /></span>)}</span>}
              </th>
              <td data-label={t("How many:", "Cuántos:")}>{e.count ? t(...e.count) : "—"}</td>
              <td data-label={t("Term:", "Período:")}>{e.term ? t(...e.term) : "—"}</td>
              <td data-label={t("Chosen by:", "Elegido por:")}>{e.chosen ? t(...e.chosen) : "—"}</td>
              <td className="ot-decides">
                {t(...e.line)}
                {e.decides && <span className="ot-more">{t(...e.decides)}</span>}
                {e.sources.length > 0 && (
                  <span className="fine ot-sources">{t("Sources: ", "Fuentes: ")}{e.sources.map((s, i) => <span key={s.url}>{i ? "; " : ""}<a href={s.url} rel="noopener">{t(...s.label)}</a></span>)}</span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function WhoDoesWhat() {
  const { t } = useLang();
  const saved = useMemo(() => savedDistricts(), []);
  const savedState = saved ? new URLSearchParams(saved).get("st") : null;
  const [st, setSt] = useState(savedState && LEGISLATURES[savedState] ? savedState : "CA");
  const [result, setResult] = useState(null);
  const [local, setLocal] = useState(null);

  const { lang } = useLang();
  useEffect(() => { document.title = t("Who does what · Civic Atlas", "Quién hace qué · Civic Atlas"); }, [lang]);
  // A remembered lookup holds district numbers only; the same request a saved link makes.
  useEffect(() => {
    if (!saved) return;
    fetch(`/api/officials?${saved}`).then((r) => (r.ok ? r.json() : null)).then((body) => {
      setResult(body);
      if (body?.local?.covered) loadLocal(body.local.id).then(setLocal).catch(() => {});
    }).catch(() => {});
  }, [saved]);

  const showMine = result && result.state === st;
  const mine = showMine ? officialsByOffice(result, local) : null;
  const isCA = st === "CA";
  const place = { state: st, city: isCA ? "los-alamitos" : undefined };
  // The diagram names the visitor's officials on each level (every office the lookup found there).
  const diagramMine = mine && Object.fromEntries(["federal", "state", "county", "city"].map((level) => [level,
    Object.entries(mine).filter(([k]) => OFFICES[k]?.level === level).flatMap(([, ps]) => ps).map((p) => ({ key: p.key, node: <Person p={p} /> }))]));
  const us = officeInfo("us_senator", place);
  const ss = officeInfo("state_senator", place);

  return (
    <main className="page wide who-does-what">
      <h1>{t("Who does what", "Quién hace qué")}</h1>
      <p className="lede">{t("An address can be represented at four levels of government: federal, state, county and city. Each office below shows how many there are, how long a term lasts, who chooses them and what they decide, with the sources for each.",
        "Una dirección puede estar representada en cuatro niveles de gobierno: federal, estatal, de condado y municipal. Cada cargo a continuación muestra cuántos hay, cuánto dura el período, quién los elige y qué deciden, con las fuentes de cada uno.")}</p>

      <p className="filters">
        <label htmlFor="wdw-state">{t("State", "Estado")} </label>
        <select id="wdw-state" value={st} onChange={(e) => setSt(e.target.value)}>
          {Object.keys(LEGISLATURES).sort((a, z) => stateName(a).localeCompare(stateName(z))).map((s) => <option key={s} value={s}>{stateName(s)}</option>)}
        </select>
      </p>
      {showMine
        ? <p className="fine">{t("Rows name your officials from your last lookup on this device (district numbers only; no address is kept).", "Las filas nombran a sus funcionarios según su última búsqueda en este dispositivo (solo números de distrito; no se guarda ninguna dirección).")}</p>
        : <p className="fine"><Link to="/">{t("Look up your address", "Busque su dirección")}</Link>{t(" to see your own officials in each row.", " para ver a sus propios funcionarios en cada fila.")}</p>}

      <LevelsDiagram mine={diagramMine} stateLabel={stateName(st)} />

      <section aria-labelledby="wdw-federal">
        <h2 id="wdw-federal">{t("Federal", "Federal")}</h2>
        <OfficeTable keys={LEVEL_ROWS.federal} place={place} mine={mine} caption={t("Federal offices", "Cargos federales")} />
        <p className="fine">{t("The federal rows come from the U.S. Constitution; ", "Las filas federales vienen de la Constitución de EE. UU.; ")}<Link to="/constitution">{t("read its full text", "lea su texto completo")}</Link>.</p>
        <p className="fine">{t("Washington, D.C., and five territories elect a delegate or resident commissioner to the House instead of a representative.", "Washington D.C. y cinco territorios eligen un delegado o comisionado residente en la Cámara en lugar de un representante.")} {[officeInfo("delegate").sources[0], officeInfo("resident_commissioner").sources[0]].map((s, i) => <span key={s.url}>{i ? " · " : ""}<a href={s.url} rel="noopener">{t(...s.label)}</a></span>)}</p>
      </section>

      <section aria-labelledby="wdw-state-h">
        <h2 id="wdw-state-h">{t(`State: ${stateName(st)}`, `Estatal: ${stateName(st)}`)}</h2>
        {!isCA && (
          <p className="notice-box">{t(`Civic Atlas has checked the details of state offices for California only so far. The rows below use wording that holds in every state; ${stateName(st)}'s constitution and laws set its numbers and terms. `,
            `Civic Atlas ha verificado los detalles de los cargos estatales solo para California por ahora. Las filas siguientes usan una redacción válida en todos los estados; la constitución y las leyes de ${stateName(st)} fijan sus cifras y períodos. `)}
            {legislatureLinks(st).map((s, i) => <span key={s.url}>{i ? " · " : ""}<a href={s.url} rel="noopener">{t(...s.label)}</a></span>)}</p>
        )}
        <OfficeTable keys={isCA ? LEVEL_ROWS.stateCA : LEVEL_ROWS.stateGeneric} place={place} mine={mine} caption={t("State offices", "Cargos estatales")} />
      </section>

      <section aria-labelledby="wdw-local">
        <h2 id="wdw-local">{t("County and city", "Condado y ciudad")}</h2>
        {isCA ? (
          <>
            <h3>{t("Orange County", "Condado de Orange")}</h3>
            <p className="fine">{t("County and city offices are on Civic Atlas for Orange County, California only, so far.", "Por ahora, los cargos de condado y ciudad están en Civic Atlas solo para el Condado de Orange, California.")}</p>
            <OfficeTable keys={LEVEL_ROWS.county} place={place} mine={mine} caption={t("Orange County offices", "Cargos del Condado de Orange")} />
            <h3>{t("City council: Los Alamitos", "Concejo municipal: Los Alamitos")}</h3>
            <p className="fine">{t("Each city sets its own council's size, terms and elections; these are Los Alamitos's, from the city's website. Unincorporated areas have no city council; the county Board of Supervisors makes local decisions there.",
              "Cada ciudad fija el tamaño, los períodos y las elecciones de su concejo; estos son los de Los Alamitos, del sitio web de la ciudad. Las zonas no incorporadas no tienen concejo municipal; allí la Junta de Supervisores del condado toma las decisiones locales.")}</p>
            <OfficeTable keys={LEVEL_ROWS.city} place={place} mine={mine} caption={t("City council", "Concejo municipal")} />
          </>
        ) : (
          <p>{t("County and city offices are on Civic Atlas for Orange County, California only, so far.", "Por ahora, los cargos de condado y ciudad están en Civic Atlas solo para el Condado de Orange, California.")}</p>
        )}
      </section>

      <section aria-labelledby="wdw-senators">
        <h2 id="wdw-senators">{t("Same title, different government: U.S. senator vs. state senator", "Mismo título, otro gobierno: senador de EE. UU. y senador estatal")}</h2>
        <p>{t("Both are called senators. A U.S. senator is a member of Congress and votes on federal laws for the whole state. A state senator is a member of the state legislature and votes on state laws for one district.",
          "Ambos se llaman senadores. Un senador de EE. UU. es miembro del Congreso y vota las leyes federales por todo el estado. Un senador estatal es miembro de la legislatura estatal y vota las leyes estatales por un distrito.")}</p>
        <div className="senator-compare">
          {[us, ss].map((e) => (
            <div key={e.key} className="card">
              <h3>{t(...e.title)}</h3>
              <p>{t(...e.line)}</p>
              <OfficeFacts entry={e} />
              {mine?.[e.key]?.length > 0 && <p className="mine-note">{t("Yours: ", "Suyos: ")}{mine[e.key].map((p, i) => <span key={p.key}>{i ? ", " : ""}<Person p={p} /></span>)}</p>}
            </div>
          ))}
        </div>
      </section>

      <p className="fine">{t("How these explanations are written and checked: ", "Cómo se redactan y verifican estas explicaciones: ")}<Link to="/methods#offices">{t("How this site works", "Cómo funciona este sitio")}</Link>. <Link to="/government">{t("The three branches of the federal government", "Los tres poderes del gobierno federal")}</Link>. <Link to="/constitution">{t("The full text of the U.S. Constitution", "El texto completo de la Constitución de EE. UU.")}</Link>.</p>
    </main>
  );
}
