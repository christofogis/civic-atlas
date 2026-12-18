import { useEffect, useState } from "react";
import { saveDistricts } from "../lib/savedDistricts.js";
import Turnstile from "./Turnstile.jsx";
import { TURNSTILE_SITE_KEY, GOOGLE_PLACES_KEY } from "../lib/config.js";
import { useLang } from "../lib/i18n.jsx";
import { rememberRepresentatives, representativesOutdated } from "../lib/myReps.js";
import AddressInput from "./AddressInput.jsx";

// The address lookup box, used wherever the site needs the visitor's districts (home, First time voting,
// Your ballot, ...), so a "look up your address" step happens on the page that asked for it instead of
// sending people to the home page (Chris, Dec 17, 2026). Runs /api/lookup (with the Turnstile check when
// configured), keeps only the district numbers and member IDs on this device, never the address, and
// hands the result to onResult. onStatus reports idle | loading | done | error.
const ERR_ES = {
  "Enter a street address, city and state, or a ZIP code.": "Escriba una dirección con ciudad y estado, o un código postal.",
  "Address lookup is not configured.": "La búsqueda de direcciones no está configurada.",
  "Please complete the verification and try again.": "Complete la verificación e inténtelo de nuevo.",
  "That address couldn't be found.": "No se encontró esa dirección.",
  "The address service is unavailable. Try again shortly.": "El servicio de direcciones no está disponible. Inténtelo de nuevo en un momento.",
  "Couldn't load officials right now. Try again shortly.": "No se pudieron cargar los funcionarios. Inténtelo de nuevo en un momento.",
  "Lookup failed.": "La búsqueda falló.",
  "Add the city and state, or a ZIP code.": "Agregue la ciudad y el estado, o un código postal.",
  "That location couldn't be used.": "No se pudo usar esa ubicación.",
};

export default function AddressLookup({ id = "address", label, button, initialAddress = "", onResult, onStatus, children }) {
  const { t } = useLang();
  const [address, setAddress] = useState(initialAddress);
  const [status, setStatusRaw] = useState("idle");
  const setStatus = (s) => { setStatusRaw(s); onStatus?.(s); };
  const [error, setError] = useState("");
  const [token, setToken] = useState("");
  const [lookups, setLookups] = useState(0);
  const needsCheck = Boolean(TURNSTILE_SITE_KEY);
  // The bot check's script is heavy, so it loads only once someone starts using the form.
  const [armed, setArmed] = useState(false);
  const arm = () => { if (!armed) setArmed(true); };
  const [waiting, setWaiting] = useState(false);
  const [point, setPoint] = useState(null);

  useEffect(() => { if (initialAddress.trim()) start(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (waiting && token) { setWaiting(false); runLookup(point); } }, [waiting, token]); // eslint-disable-line react-hooks/exhaustive-deps
  // If the bot check never loads (blocked script, flaky network), say so instead of "Looking up…" forever.
  useEffect(() => {
    if (!waiting) return;
    const id = setTimeout(() => {
      setWaiting(false);
      setError(t("The security check didn't load. Reload the page and try again.", "La verificación de seguridad no se cargó. Vuelva a cargar la página e inténtelo de nuevo."));
      setStatus("error");
    }, 20000);
    return () => clearTimeout(id);
  }, [waiting]); // eslint-disable-line react-hooks/exhaustive-deps

  function start(nextPoint = null) {
    setPoint(nextPoint);
    arm();
    if (needsCheck && !token) { setWaiting(true); setStatus("loading"); return; }
    runLookup(nextPoint);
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
      const res = await fetch(`/api/lookup?${q}`, { headers: needsCheck ? { "CF-Turnstile-Token": token } : {} });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Lookup failed.");
      saveDistricts(body);
      rememberRepresentatives(body.officials.filter((o) => o.seat_status !== "pending_update").map((o) => o.bioguide_id));
      setStatus("done");
      onResult?.(body);
    } catch (err) {
      setError(t(err.message, ERR_ES[err.message] ?? "La búsqueda falló. Inténtelo de nuevo."));
      setStatus("error");
    } finally {
      setLookups((n) => n + 1); // a fresh bot-check token for the next lookup
    }
  }

  return (
    <>
      {representativesOutdated() && status === "idle" && (
        <p className="notice">{t("A new Congress has begun, and some House districts changed. Look up your address again to see your current officials.", "Comenzó un nuevo Congreso y algunos distritos de la Cámara cambiaron. Busque su dirección de nuevo para ver a sus funcionarios actuales.")}</p>
      )}
      <form onSubmit={(e) => { e.preventDefault(); if (address.trim()) start(null); }} className="lookup" onFocusCapture={arm} onPointerDownCapture={arm} onKeyDownCapture={arm}>
        <label htmlFor={id}>{label ?? t("Your address", "Su dirección")}</label>
        <div className="row">
          <AddressInput id={id} placeholder={t("123 Main St, City, State", "123 Main St, ciudad, estado")} value={address} onChange={setAddress} />
          <button type="submit" disabled={status === "loading"}>
            {status === "loading" ? t("Looking up…", "Buscando…") : (button ?? t("Find my officials", "Buscar mis funcionarios"))}
          </button>
        </div>
        {typeof navigator !== "undefined" && "geolocation" in navigator && (
          <p className="use-location">
            <button type="button" className="link" onClick={lookUpMyLocation} disabled={status === "loading"}>{t("Use my current location instead", "Usar mi ubicación actual")}</button>
          </p>
        )}
        {children}
        {needsCheck && armed && <Turnstile siteKey={TURNSTILE_SITE_KEY} onToken={setToken} resetSignal={lookups} />}
        {GOOGLE_PLACES_KEY && <p className="note">{t("Suggestions as you type come from Google, which receives what you type in this box.", "Las sugerencias mientras escribe vienen de Google, que recibe lo que escribe en esta casilla.")}</p>}
      </form>
      {status === "error" && <p className="notice">{error}</p>}
    </>
  );
}
