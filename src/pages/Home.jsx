import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import LookupResults from "../components/LookupResults.jsx";
import { savedDistricts, forgetDistricts } from "../lib/savedDistricts.js";
import AddressLookup from "../components/AddressLookup.jsx";
import { stateName } from "../lib/format.js";
import { useLang } from "../lib/i18n.jsx";
import { myRepresentatives, forgetRepresentatives } from "../lib/myReps.js";
import HomePersonal from "../components/HomePersonal.jsx";
import MoreWays, { Line } from "../components/HomeDashboard.jsx";
import Timeline from "../components/home/Timeline.jsx";
import CongressBand from "../components/home/CongressBand.jsx";
import LawsBySubject from "../components/home/LawsBySubject.jsx";
import SearchSuggest from "../components/SearchSuggest.jsx";
import { SITE_PAGES } from "../components/Layout.jsx";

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
    <AddressLookup key={formKey} label={mine.size > 0 ? t("Look up another address", "Buscar otra dirección") : t("Your address, to see your officials and how they voted", "Su dirección, para ver a sus funcionarios y cómo votaron")}
      initialAddress={typeof handed === "string" ? handed.slice(0, 200) : ""} onResult={onResult} onStatus={setStatus} />
  );

  const weekly = <Suspense fallback={<section className="weekly-card" aria-hidden="true" />}><HomeWeeklyBill /></Suspense>;
  // Direction (Chris, Dec 30, 2026: the site needs one; four independent reviews agreed on it): "heard
  // about something? see what it does, how yours voted, and what comes next." Home answers that in order:
  // the reader's own officials, then what just happened and what comes next. One promise, two ways in
  // (an address, or the name of the thing), nothing else above the news.
  const notesSlotRef = useRef(null);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const find = (
    <form className="home-find" role="search" aria-labelledby="home-find-l" onSubmit={(e) => { e.preventDefault(); if (q.trim()) navigate(`/search?q=${encodeURIComponent(q.trim())}`); }}>
      <label id="home-find-l" htmlFor="home-find-q">{t("Heard about something? Find the record", "¿Oyó hablar de algo? Busque el registro")}</label>
      <div className="row">
        <SearchSuggest id="home-find-q" value={q} onValueChange={setQ} pages={SITE_PAGES} ariaLabel={t("Search bills, votes, people and topics", "Buscar proyectos, votaciones, personas y temas")}
          placeholder={t("A bill, a name or a topic", "Un proyecto, un nombre o un tema")} />
        <button type="submit" className="button-secondary">{t("Search", "Buscar")}</button>
      </div>
    </form>
  );

  return (
    <main className="page full home home-wide">
      <div className="home-top-main">
      {returning ? (
        <>
          <h1 className="visually-hidden">{t("Civic Atlas: what government just did and how your officials voted", "Civic Atlas: lo que acaba de hacer el gobierno y cómo votaron sus funcionarios")}</h1>
          <HomePersonal saved={saved} mine={mine} onForget={forget} />
          <div className="home-again">
          {find}
          <details className="other-address" open={status !== "idle" || undefined}>
            <summary>{t("Look up another address", "Buscar otra dirección")}</summary>
            {lookupForm}
          </details>
          </div>
        </>
      ) : (
        <section className="home-lookup" aria-labelledby="lookup-h">
          <h1 id="lookup-h">{t("See what government just did and how your officials voted", "Vea qué acaba de hacer el gobierno y cómo votaron sus funcionarios")}</h1>
          <div className="home-ways">{lookupForm}{find}</div>
        </section>
      )}
      </div>
      {status === "done" && result && <LookupResults result={result} sectionRef={resultsRef} notesSlot={notesSlotRef} />}
      <CongressBand />
      <Timeline mine={mine} />
      <div className="home-pair"><LawsBySubject />{weekly}</div>
      {status !== "done" && <MoreWays first={returning ? <Line to="/your-week" title={t("Your week", "Su semana")}>{t("What's coming up for your officials.", "Lo que viene para sus funcionarios.")}</Line> : undefined} />}
      <div ref={notesSlotRef} className="home-notes" />
    </main>
  );
}
