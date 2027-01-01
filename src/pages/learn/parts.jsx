import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLang } from "../../lib/i18n.jsx";
import { billLabel, date } from "../../lib/format.js";
import { voteUrl } from "../../lib/voteUrl.js";
import { ClerkQuestion } from "../../components/VoteLine.jsx";

// Building blocks shared by the Learn explainers (src/pages/learn/topics.jsx).

export const CA = "https://constitution.congress.gov/browse";

// An outside primary source.
export const Src = ({ href, children }) => <a href={href} rel="noopener">{children}</a>;

// A small static JSON file (null while loading, false if it failed).
export function useJson(url) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let on = true;
    fetch(url).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => on && setData(d)).catch(() => on && setData(false));
    return () => { on = false; };
  }, [url]);
  return data;
}

// "See it live": real records from Civic Atlas, each chosen by the fixed rule printed with it.
export function Live({ children }) {
  const { t } = useLang();
  return (
    <section className="learn-live" aria-labelledby="learn-live-h">
      <h2 id="learn-live-h">{t("See it live", "Véalo en vivo")}</h2>
      <p className="fine">{t("Real records from this site. Each example is picked by the rule shown with it, never by hand.", "Registros reales de este sitio. Cada ejemplo se elige con la regla que se muestra con él, nunca a mano.")}</p>
      {children}
    </section>
  );
}

// One example: a heading, the rule that picked it, and the record.
export function Example({ title, rule, children }) {
  const { t } = useLang();
  return (
    <div className="learn-example">
      <h3>{title}</h3>
      {children}
      {rule && <p className="fine learn-rule">{t("How this was picked: ", "Cómo se eligió: ")}{t(...rule)}</p>}
    </div>
  );
}

// Shown while the examples file loads, or in its place if it didn't.
export function Pending({ data }) {
  const { t } = useLang();
  if (data === false) return <p className="notice">{t("The live examples didn't load. Reload the page to try again.", "Los ejemplos en vivo no se cargaron. Vuelva a cargar la página.")}</p>;
  return <p className="fine">{t("Loading…", "Cargando…")}</p>;
}

// "Go deeper": pages on this site and official sources.
export function Deeper({ children }) {
  const { t } = useLang();
  return (
    <section className="learn-deeper" aria-labelledby="learn-deeper-h">
      <h2 id="learn-deeper-h">{t("Go deeper", "Para saber más")}</h2>
      <ul className="plain">{children}</ul>
    </section>
  );
}

// A bill: its number and title (as published, in English), linked to its page.
export function BillLink({ b }) {
  if (!b) return null;
  return <><Link to={`/bill/${b.congress}/${b.bill_type}/${b.number}`}>{billLabel(b)}</Link>{b.title && <>: <span lang="en">{b.title}</span></>}</>;
}

// A roll call as the clerk recorded it: question and result verbatim, the totals, the date, and the
// chamber's own record of it.
export function VoteBlock({ v }) {
  const { t } = useLang();
  if (!v) return <p className="empty">{t("No roll call of this kind in our records since 2023.", "No hay votaciones nominales de este tipo en nuestros registros desde 2023.")}</p>;
  const bill = v.bill_type && { congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number };
  return (
    <div className="learn-vote">
      <p>
        <strong>{v.chamber === "house" ? t("House", "Cámara") : t("Senate", "Senado")}</strong>, {date(v.voted_at)}
        {bill && <> · <BillLink b={bill} /></>}
      </p>
      <p><ClerkQuestion v={v} />{v.description && v.description !== v.question && <> · <span lang="en" className="fine-plain">{v.description}</span></>}</p>
      <p>
        {t("Result: ", "Resultado: ")}<strong lang="en">{v.result}</strong> · {t(`Yea ${v.yea_total}, Nay ${v.nay_total}`, `Sí (Yea) ${v.yea_total}, No (Nay) ${v.nay_total}`)}
        {v.source_url && <> · <a href={voteUrl(v.source_url)} rel="noopener">{v.chamber === "house" ? t("House Clerk record", "Registro del Secretario de la Cámara") : t("Senate record", "Registro del Senado")}</a></>}
      </p>
    </div>
  );
}
