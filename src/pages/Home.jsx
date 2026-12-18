import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import LookupResults from "../components/LookupResults.jsx";
import { saveDistricts, savedDistricts, forgetDistricts } from "../lib/savedDistricts.js";
import Turnstile from "../components/Turnstile.jsx";
import { TURNSTILE_SITE_KEY, GOOGLE_PLACES_KEY } from "../lib/config.js";
import { stateName } from "../lib/format.js";
import { useLang } from "../lib/i18n.jsx";
import { rememberRepresentatives, myRepresentatives, representativesOutdated, forgetRepresentatives } from "../lib/myReps.js";
import HomePersonal from "../components/HomePersonal.jsx";
import AddressInput from "../components/AddressInput.jsx";
import MoreWays, { Line } from "../components/HomeDashboard.jsx";
import Timeline from "../components/home/Timeline.jsx";
import { weekdayDate } from "../lib/format.js";

// The hook (this week's bill, asked before told) brings the selection rule and the bill-stage code; loaded after the page so the
// first download stays the same size. The placeholder keeps its space so nothing below jumps.
const HomeWeeklyBill = lazy(() => import("../components/HomeWeeklyBill.jsx"));

// Lookup errors come from /api/lookup in English; these are their Spanish versions.
const ERR_ES = {
  "Enter a street address, city and state, or a ZIP code.": "Escriba una dirección con ciudad y estado, o un código postal.",
  "Address lookup is not configured.": "La búsqueda de direcciones no está configurada.",
  "Please complete the verification and try again.": "Complete la verificación e inténtelo de nuevo.",
  "That address couldn't be found.": "No se encontró esa dirección.",
  "The address service is unavailable. Try again shortly.": "El servicio de direcciones no está disponible. Inténtelo de nuevo en un momento.",
  "Couldn't load officials right now. Try again shortly.": "No se pudieron cargar los funcionarios. Inténtelo de nuevo en un momento.",
  "Lookup failed.": "La búsqueda falló.",
  "That location couldn't be used.": "No se pudo usar esa ubicación.",
};

export default function Home() {
  // /money can hand over an address or ZIP in the navigation state (never in the URL, so it isn't
  // logged or kept in a link); it is looked up at once.
  const loc = useLocation();
  const handed = loc.state?.address;
  const [address, setAddress] = useState(() => (typeof handed === "string" ? handed.slice(0, 200) : ""));
  const [status, setStatus] = useState("idle"); // idle | loading | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [token, setToken] = useState("");
  const [lookups, setLookups] = useState(0);
  const needsCheck = Boolean(TURNSTILE_SITE_KEY);
  // The bot check's script is heavy, so it loads only once someone starts using the form
  // (focus, tap or typing), not with the page. A lookup waits for its token either way.
  const [armed, setArmed] = useState(false);
  const arm = () => { if (!armed) setArmed(true); };
  const [mine, setMine] = useState(() => myRepresentatives());
  const { t } = useLang();

  // The bot check usually finishes in the background before anyone presses the button. If it
  // hasn't yet, the lookup waits for it and then goes ahead on its own.
  const [waiting, setWaiting] = useState(false);
  const resultsRef = useRef(null);
  useEffect(() => { if (address.trim()) start(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (waiting && token) { setWaiting(false); runLookup(point); } }, [waiting, token]);
  useEffect(() => {
    if (status === "done") resultsRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }, [status]);

  // A lookup is by address, or by the browser's location when the visitor asks for it.
  const [point, setPoint] = useState(null);
  function start(nextPoint = null) {
    setPoint(nextPoint);
    arm();
    if (needsCheck && !token) { setWaiting(true); setStatus("loading"); return; }
    runLookup(nextPoint);
  }
  function handleSubmit(e) {
    e.preventDefault();
    if (!address.trim()) return;
    start(null);
  }
  function lookUpMyLocation() {
    if (!navigator.geolocation) return;
    setStatus("loading"); setError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => start({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => { setError(t("Your location isn't available. Check that location access is allowed for this site, or type an address.", "Su ubicación no está disponible. Revise que este sitio tenga permiso para usar la ubicación, o escriba una dirección.")); setStatus("error"); },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    );
  }

  async function runLookup(where = point) {
    setStatus("loading");
    setError("");
    try {
      const q = where ? `lat=${where.lat.toFixed(5)}&lng=${where.lng.toFixed(5)}` : `address=${encodeURIComponent(address.trim())}`;
      const res = await fetch(`/api/lookup?${q}`, {
        headers: needsCheck ? { "CF-Turnstile-Token": token } : {},
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Lookup failed.");
      setResult(body);
      saveDistricts(body);
      const ids = body.officials.filter((o) => o.seat_status !== "pending_update").map((o) => o.bioguide_id);
      rememberRepresentatives(ids);
      setMine(new Set(ids));
      setStatus("done");
    } catch (err) {
      setError(t(err.message, ERR_ES[err.message] ?? "La búsqueda falló. Inténtelo de nuevo."));
      setStatus("error");
    } finally {
      setLookups((n) => n + 1); // triggers a fresh bot-check token
    }
  }

  // A remembered lookup puts the visitor's own officials first; the address box moves behind a link.
  const saved = savedDistricts();
  const returning = mine.size > 0 && Boolean(saved) && status !== "done";
  const forget = () => {
    forgetRepresentatives(); forgetDistricts(); setMine(new Set()); setResult(null); setStatus("idle"); setAddress("");
    requestAnimationFrame(() => { window.scrollTo({ top: 0 }); document.getElementById("address")?.focus(); });
  };
  const lookupForm = (
    <>
      {representativesOutdated() && status === "idle" && (
        <p className="notice">{t("A new Congress has begun, and some House districts changed. Look up your address again to see your current officials.", "Comenzó un nuevo Congreso y algunos distritos de la Cámara cambiaron. Busque su dirección de nuevo para ver a sus funcionarios actuales.")}</p>
      )}
      <form onSubmit={handleSubmit} className="lookup" onFocusCapture={arm} onPointerDownCapture={arm} onKeyDownCapture={arm}>
        <label htmlFor="address">{mine.size > 0 ? t("Look up another address", "Buscar otra dirección") : t("Your address", "Su dirección")}</label>
        <div className="row">
          <AddressInput id="address" placeholder={t("123 Main St, City, State", "123 Main St, ciudad, estado")} value={address} onChange={setAddress} />
          <button type="submit" disabled={status === "loading"}>
            {status === "loading" ? t("Looking up…", "Buscando…") : t("Find my officials", "Buscar mis funcionarios")}
          </button>
        </div>
        <p className="trust-line">
          {t("No ads. Your address is never stored. Every fact links to its source.", "Sin anuncios. Su dirección nunca se guarda. Cada dato enlaza a su fuente.")}{" "}
          <Link to="/methods">{t("How this site works", "Cómo funciona este sitio")}</Link>
        </p>
        {typeof navigator !== "undefined" && "geolocation" in navigator && (
          <p className="use-location">
            <button type="button" className="link" onClick={lookUpMyLocation} disabled={status === "loading"}>{t("Use my current location instead", "Usar mi ubicación actual")}</button>
          </p>
        )}
        {needsCheck && armed && <Turnstile siteKey={TURNSTILE_SITE_KEY} onToken={setToken} resetSignal={lookups} />}
        {GOOGLE_PLACES_KEY && <p className="note">{t("Suggestions as you type come from Google, which receives what you type in this box.", "Las sugerencias mientras escribe vienen de Google, que recibe lo que escribe en esta casilla.")}</p>}
      </form>
      {status === "error" && <p className="notice">{error}</p>}
    </>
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
