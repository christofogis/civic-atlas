import { Link } from "react-router-dom";
import { NEXT } from "../../../lib/newCongress.js";
import { congressBand } from "../../../lib/congressBand.js";
import { date, ordinal } from "../../lib/format.js";
import { locale, tr } from "../../lib/lang.js";
import { useStaticJson } from "../../lib/useStaticJson.js";

// The band on the home page: the Congress that is ending, has just ended or is under way (lib/congressBand.js
// decides from the clock), and how far its bills got, from public/data/congress/<n>.json. Every step opens the
// bills it counts. The bars share one scale, so the last ones are as thin as the record says.
const N = (n) => Number(n).toLocaleString(locale());
const share = (n, of) => `${((100 * n) / of).toLocaleString(locale(), { maximumFractionDigits: 1 })}%`;
export const congressFile = (c) => `/data/congress/${c}.json`;

function words({ state, congress: c, ends, daysLeft }) {
  const o = ordinal(c);
  if (state === "ending") {
    const day = new Date(`${ends}T12:00:00Z`).toLocaleDateString(locale(), { weekday: "long", timeZone: "UTC" });
    const when = daysLeft === 0 ? tr("today at noon", "hoy al mediodía") : daysLeft === 1 ? tr("tomorrow at noon", "mañana al mediodía")
      : daysLeft < 7 ? tr(day, `el ${day}`) : tr(`on ${date(ends)}`, `el ${date(ends)}`);
    return { title: tr(`The ${o} Congress ends ${when}`, `El ${o} Congreso termina ${when}`),
      text: tr(`At noon ET on ${date(ends)}, bills that haven't passed both chambers die. They would have to be introduced again.`,
        `Al mediodía (hora del Este) del ${date(ends)}, los proyectos que no aprobaron ambas cámaras mueren. Tendrían que presentarse de nuevo.`) };
  }
  if (state === "did") return { title: tr(`What the ${o} Congress did`, `Qué hizo el ${o} Congreso`),
    text: tr(`It ended on ${date(ends)}. The count of laws can still rise as late signatures reach the record.`,
      `Terminó el ${date(ends)}. El número de leyes aún puede subir cuando se registren las últimas firmas.`) };
  return { title: tr(`The ${o} Congress so far`, `El ${o} Congreso hasta ahora`),
    text: tr(`It ends on ${date(ends)}. Bills can move until then.`, `Termina el ${date(ends)}. Los proyectos pueden avanzar hasta entonces.`) };
}

export default function CongressBand({ now = new Date() }) {
  const band = congressBand(now), c = band.congress;
  const d = useStaticJson(congressFile(c));
  const w = words(band), o = ordinal(c);
  const steps = d?.introduced ? [
    { key: "i", n: d.introduced, name: tr("bills introduced", "proyectos presentados"), to: `/bills?congress=${c}&range=congress&kind=law` },
    { key: "1", n: d.one, name: tr("passed a chamber", "aprobados por una cámara"), to: `/bills?congress=${c}&range=congress&reached=chamber&kind=law` },
    { key: "l", n: d.law, name: tr("became law", "se convirtieron en ley"), to: `/congress/${c}#laws` },
  ] : [];
  return (
    <section className={`cb${steps.length ? "" : " cb-plain"}`} aria-labelledby="cb-h">
      <div className="cb-text">
        <h2 id="cb-h">{w.title}</h2>
        <p>{w.text}</p>
        {steps.length > 0 && <Link className="cb-more" to={`/congress/${c}`}>{band.state === "did" ? tr("Every law it passed", "Todas las leyes que aprobó")
          : tr(`What the ${o} Congress has done so far`, `Qué ha hecho el ${o} Congreso hasta ahora`)}</Link>}
        {c + 1 === NEXT && <div><Link className="cb-more" to="/new-congress">{tr(`Who is in the ${ordinal(NEXT)} Congress`, `Quiénes integran el ${ordinal(NEXT)} Congreso`)}</Link></div>}
      </div>
      {steps.length > 0 && (
        <div className="cb-figs">
          <ol className="cb-steps">
            {steps.map((s) => (
              <li key={s.key}>
                <Link to={s.to}>
                  <strong>{N(s.n)}</strong>
                  <span className="cb-name">{s.name}</span>
                  <span className="cb-track" aria-hidden="true"><span style={{ width: `${(100 * s.n) / d.introduced}%` }} /></span>
                  <span className="cb-share">{share(s.n, d.introduced)}</span>
                </Link>
              </li>
            ))}
          </ol>
          <p className="cb-src">{tr(`Bills and joint resolutions, as of ${date(d.as_of)}. Percentages are of all introduced.`, `Proyectos de ley y resoluciones conjuntas, al ${date(d.as_of)}. Los porcentajes son del total presentado.`)}{" "}
            <a href="https://www.govinfo.gov/bulkdata/BILLSTATUS" rel="noopener">{tr("Source: GovInfo", "Fuente: GovInfo")}</a>{". "}
            <Link to="/methods#congress-summary">{tr("How it's counted", "Cómo se cuenta")}</Link></p>
        </div>
      )}
    </section>
  );
}
