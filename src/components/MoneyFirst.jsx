import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { tr } from "../lib/lang.js";
import { date, money } from "../lib/format.js";
import { PartyTag } from "./PartyTag.jsx";
import { myRepresentatives } from "../lib/myReps.js";
import { SRC } from "../lib/moneySources.js";

// The first screen of /money: the visitor's own members as compact cards (three figures each, the
// chamber median on the same line), or, with no remembered members, a prompt to find them and a name
// search. Every card has the same fields in the same order for every member; nothing is ranked and
// no member is picked for the visitor. Figures come from public/data/money/congress.json (the same
// file as the table below), each linked to the member's FEC page.

const pct = (x) => (x == null ? null : x === 0 ? "0%" : x < 0.005 ? tr("under 1%", "menos de 1%") : `${Math.round(x * 100)}%`);
const NONE = () => tr("None reported", "Nada declarado");
const NOT_COLLECTED = () => tr("Not collected", "No recopilado");

const FIELDS = () => [
  { key: "receipts", label: tr("Raised", "Recaudado"), show: (v) => (v === 0 ? NONE() : money(v)), med: (v) => money(v) },
  { key: "smallShare", label: tr("Gifts of $200 or less", "Donaciones de $200 o menos"), show: (v) => (v === 0 ? NONE() : pct(v)), med: pct },
  { key: "pacShare", label: tr("From PACs", "De PAC"), show: (v) => (v === 0 ? NONE() : pct(v)), med: pct },
];

export function MemberMoneyCard({ row, medians, cycle }) {
  const med = medians?.[row.chamber];
  return (
    <li className="mm-card">
      <h3 className="mm-name"><Link to={`/member/${row.id}#money`}>{row.name}</Link> <PartyTag p={row} />
        {row.fecId && <a className="mm-fec" href={SRC.fecByCandidate(row.fecId, cycle)} title={row.through ? tr(`FEC reports through ${date(row.through)}`, `Informes de la FEC hasta el ${date(row.through)}`) : undefined}>{tr("FEC report", "Informe FEC")}</a>}</h3>
      {row.fecId ? (
        <dl className="mm-fields">
          {FIELDS().map((f) => (
            <div key={f.key}>
              <dt>{f.label}</dt>
              <dd>
                <strong>{row[f.key] == null ? NOT_COLLECTED() : f.show(row[f.key])}</strong>
                {med?.[f.key] != null && <span> · {tr("median", "mediana")} {f.med(med[f.key])}</span>}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mm-src">{tr(`No ${row.chamber === "house" ? "House" : "Senate"} campaign totals for this cycle on file.`, `No hay totales de campaña para ${row.chamber === "house" ? "la Cámara" : "el Senado"} en este ciclo.`)}</p>
      )}
    </li>
  );
}

const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function MemberNameSearch({ data, label }) {
  const [q, setQ] = useState("");
  const found = useMemo(() => {
    const t = fold(q.trim());
    if (t.length < 2) return [];
    return data.rows.filter((r) => fold(r.name).includes(t) || fold(r.sortName).includes(t)); // file order: alphabetical by last name
  }, [q, data]);
  const SHOW = 5;
  return (
    <div className="mm-search">
      <label htmlFor="mm-q">{label}</label>
      <input id="mm-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" placeholder={tr("Type a name, e.g. Padilla", "Escriba un nombre, p. ej. Padilla")} />
      <p className="visually-hidden" role="status" aria-live="polite">{q.trim().length >= 2 ? tr(`${found.length} match${found.length === 1 ? "" : "es"}`, `${found.length} resultado${found.length === 1 ? "" : "s"}`) : ""}</p>
      {q.trim().length >= 2 && found.length === 0 && <p className="mm-note">{tr("No current member matches that name.", "Ningún miembro actual coincide con ese nombre.")}</p>}
      {found.length > 0 && (
        <ul className="bare mm-cards">
          {found.slice(0, SHOW).map((r) => <MemberMoneyCard key={r.id} row={r} medians={data.medians} cycle={data.cycle} />)}
        </ul>
      )}
      {found.length > SHOW && <p className="mm-note">{tr(`Showing the first ${SHOW} of ${found.length}, in alphabetical order. Type more of the name to narrow it.`, `Se muestran los primeros ${SHOW} de ${found.length}, en orden alfabético. Escriba más del nombre para acotar.`)}</p>}
    </div>
  );
}

function FindMembers() {
  const navigate = useNavigate();
  const [addr, setAddr] = useState("");
  const go = (e) => { e.preventDefault(); if (addr.trim()) navigate("/", { state: { address: addr.trim() } }); };
  return (
    <form className="mm-find" onSubmit={go}>
      <label htmlFor="mm-addr">{tr("Your address or ZIP code", "Su dirección o código postal")}</label>
      <div className="mm-row">
        <input id="mm-addr" type="text" value={addr} onChange={(e) => setAddr(e.target.value)} autoComplete="street-address" placeholder={tr("123 Main St, City, State, or 90720", "123 Main St, ciudad, estado, o 90720")} />
        <button type="submit" className="button-primary">{tr("Find", "Buscar")}</button>
      </div>
      <p className="mm-note">{tr("Used only to find your districts. We don't store it.", "Se usa solo para hallar sus distritos. No la guardamos.")}</p>
    </form>
  );
}

// `data`: the parsed congress.json (or null/false while it loads or fails).
export default function MoneyFirst({ data }) {
  const ids = useMemo(() => myRepresentatives(), []);
  const mine = useMemo(() => {
    if (!data || !ids.size) return [];
    const order = { senate: 0, house: 1 };
    return data.rows.filter((r) => ids.has(r.id)).sort((a, z) => order[a.chamber] - order[z.chamber] || a.sortName.localeCompare(z.sortName));
  }, [data, ids]);

  if (data === undefined) return <p className="mm-note">{tr("Loading…", "Cargando…")}</p>;
  if (!data) return <p className="notice">{tr("Couldn't load the figures right now. The sections below still work; try again shortly.", "No se pudieron cargar las cifras. Las secciones de abajo siguen disponibles; inténtelo de nuevo en un momento.")}</p>;

  if (mine.length > 0) {
    return (
      <section className="mm-first" aria-labelledby="mm-h">
        <h2 id="mm-h">{tr("Your members", "Sus miembros")}</h2>
        <p className="mm-note">{tr(`Campaign money, ${data.cycle - 1}–${data.cycle} cycle. “Median” is the middle member of the same chamber. Reports run through ${date(data.throughLatest)} at the latest.`, `Dinero de campaña, ciclo ${data.cycle - 1}–${data.cycle}. “Mediana” es el miembro del medio de la misma cámara. Los informes llegan, como máximo, hasta el ${date(data.throughLatest)}.`)}</p>
        <ul className="bare mm-cards">
          {mine.map((r) => <MemberMoneyCard key={r.id} row={r} medians={data.medians} cycle={data.cycle} />)}
        </ul>
        <details className="mm-other">
          <summary>{tr("Look up another member by name", "Buscar a otro miembro por nombre")}</summary>
          <MemberNameSearch data={data} label={tr("Member's name", "Nombre del miembro")} />
        </details>
      </section>
    );
  }
  return (
    <section className="mm-first" aria-labelledby="mm-h">
      <h2 id="mm-h">{tr("Find your members", "Encuentre a sus miembros")}</h2>
      <FindMembers />
      <MemberNameSearch data={data} label={tr("Or search any member by name", "O busque a cualquier miembro por nombre")} />
    </section>
  );
}
