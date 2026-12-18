import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import LookupResults from "../components/LookupResults.jsx";
import { savedDistricts, forgetDistricts } from "../lib/savedDistricts.js";
import AddressLookup from "../components/AddressLookup.jsx";
import { stateName } from "../lib/format.js";
import { useLang } from "../lib/i18n.jsx";
import { myRepresentatives, forgetRepresentatives } from "../lib/myReps.js";
import HomePersonal from "../components/HomePersonal.jsx";
import MoreWays, { Line } from "../components/HomeDashboard.jsx";
import Timeline from "../components/home/Timeline.jsx";
import { weekdayDate } from "../lib/format.js";

// The hook (this week's bill, asked before told) brings the selection rule and the bill-stage code; loaded after the page so the
// first download stays the same size. The placeholder keeps its space so nothing below jumps.
const HomeWeeklyBill = lazy(() => import("../components/HomeWeeklyBill.jsx"));

export default function Home() {
  // /money can hand over an address or ZIP in the navigation state (never in the URL, so it isn't
  // logged or kept in a link); it is looked up at once.
  const loc = useLocation();
  const handed = loc.state?.address;
  const [status, setStatus] = useState("idle"); // idle | loading | done | error
  const [result, setResult] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const [mine, setMine] = useState(() => myRepresentatives());
  const { t } = useLang();
  const resultsRef = useRef(null);
  useEffect(() => {
    if (status === "done") resultsRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }, [status]);
  const onResult = (body) => {
    setResult(body);
    setMine(new Set(body.officials.filter((o) => o.seat_status !== "pending_update").map((o) => o.bioguide_id)));
  };

  // A remembered lookup puts the visitor's own officials first; the address box moves behind a link.
  const saved = savedDistricts();
  const returning = mine.size > 0 && Boolean(saved) && status !== "done";
  const forget = () => {
    forgetRepresentatives(); forgetDistricts(); setMine(new Set()); setResult(null); setStatus("idle"); setFormKey((k) => k + 1);
    requestAnimationFrame(() => { window.scrollTo({ top: 0 }); document.getElementById("address")?.focus(); });
  };
  const lookupForm = (
    <AddressLookup key={formKey} label={mine.size > 0 ? t("Look up another address", "Buscar otra dirección") : undefined}
      initialAddress={typeof handed === "string" ? handed.slice(0, 200) : ""} onResult={onResult} onStatus={setStatus} />
  );

  const weekly = <Suspense fallback={<section className="weekly-card" aria-hidden="true" />}><HomeWeeklyBill /></Suspense>;
  const hook = weekly;
  const promise = (
    <p className="home-promise">
      {t("See everyone elected to represent you, with their records from official sources.", "Vea a todos los elegidos para representarle, con su historial según fuentes oficiales.")}
    </p>
  );
  const firstVoter = (
    <p className="first-voter-link">
      <Link to="/first-time-voter" className="button-secondary big">{t("First time voting? Three steps to get ready", "¿Va a votar por primera vez? Tres pasos para prepararse")}</Link>
    </p>
  );

  // The home page (Chris, Dec 17): who represents you first (the essence of the site), then the
  // current-events timeline (CLAUDE.md, Mission), then everything else.
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const [q, setQ] = useState("");
  const nav = useNavigate();
  const notesSlotRef = useRef(null);
  const head = (
    <header className="today-head">
      <p className="today-date">{weekdayDate(today)}</p>
      <h2 className="today-h">{t("What's happening in Congress", "Qué está pasando en el Congreso")}</h2>
      <p className="home-promise">{t("What just happened, what can happen next, and when. From the official record, updated every hour.", "Lo que acaba de pasar, lo que puede pasar ahora y cuándo. Del registro oficial, actualizado cada hora.")}</p>
      <form className="today-search" role="search" onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`); }}>
        <label htmlFor="today-q" className="visually-hidden">{t("Search bills, members and votes", "Buscar proyectos, miembros y votaciones")}</label>
        <input id="today-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search bills, members, topics", "Buscar proyectos, miembros, temas")} />
        <button type="submit">{t("Search", "Buscar")}</button>
      </form>
    </header>
  );
  const board = <Timeline />;

  return (
    <main className="page full home home-wide">
      {returning ? (
        <>
          <h1 className="visually-hidden">{t("Civic Atlas: your officials and what's happening in Congress", "Civic Atlas: sus funcionarios y lo que pasa en el Congreso")}</h1>
          <HomePersonal saved={saved} onForget={forget} part="top" />
          <details className="other-address" open={status !== "idle" || undefined}>
            <summary>{t("Look up another address", "Buscar otra dirección")}</summary>
            {lookupForm}
          </details>
        </>
      ) : (
        <section className="home-lookup" aria-labelledby="lookup-h">
          <h1 id="lookup-h">{t("Who represents you?", "¿Quién le representa?")}</h1>
          {promise}
          {lookupForm}
          {firstVoter}
        </section>
      )}
      {status === "done" && result && <LookupResults result={result} sectionRef={resultsRef} notesSlot={notesSlotRef} />}
      {head}
      {board}
      {hook}
      {status !== "done" && <MoreWays first={returning ? <Line to="/your-week" title={t("Your week", "Su semana")}>{t("What's coming up for your officials.", "Lo que viene para sus funcionarios.")}</Line> : undefined} />}
      <div ref={notesSlotRef} className="home-notes" />
    </main>
  );
}
