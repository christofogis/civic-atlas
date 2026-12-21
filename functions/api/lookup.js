// GET /api/lookup?address=...      the officials for an address
// GET /api/lookup?lat=..&lng=..     the officials for a location (the browser's, with permission)
//
// Privacy: the address or location is sent to Geocodio to find the districts and is never
// stored, logged, or cached here. The districts and the officials are returned, and, only in a
// state whose House lines change with the next Congress, the geocoded point (rounded to about
// 10 m) so the browser can find the new district on the Census lines it already loads for the
// map. The point is not logged or put in saved or shared links.
import { congressOn } from "../../lib/congress.js";
import { districtsFromGeocodio } from "../../lib/geocodio.js";
import { GEOCODIO_CD120 } from "../../lib/redistrict.js";
import { isCheckRequest, verifyTurnstile } from "../../lib/turnstile.js";
import { stateDistrictsFromGeocodio } from "../../lib/stateleg.js";
import { boeFor, localFor, officialsFor } from "../../lib/officials.js";
import { namesPlace } from "../../lib/addressPlace.js";

const json = (body, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const address = params.get("address")?.trim() ?? "";
  const lat = Number(params.get("lat")), lng = Number(params.get("lng"));
  const byPoint = params.has("lat") && params.has("lng");
  if (byPoint) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return json({ error: "That location couldn't be used." }, 400);
    }
  } else if (address.length < 5 || address.length > 200) {
    return json({ error: "Enter a street address, city and state, or a ZIP code." }, 400);
  }
  if (!env.GEOCODIO_API_KEY) return json({ error: "Address lookup is not configured." }, 500);
  // Bot check before spending a Geocodio lookup. Enforced once TURNSTILE_SECRET_KEY is set.
  const token = request.headers.get("CF-Turnstile-Token");
  const automatedCheck = isCheckRequest(request.headers.get("X-Check-Token"), env.LOOKUP_CHECK_TOKEN);
  if (!automatedCheck && !(await verifyTurnstile(token, env.TURNSTILE_SECRET_KEY, request.headers.get("CF-Connecting-IP")))) {
    return json({ error: "Please complete the verification and try again." }, 403);
  }

  // Automated checks may rehearse a future date (?as_of=2027-01-03): districts and seat holders as
  // they would be that day. Ignored for everyone else.
  const asOfParam = params.get("as_of");
  const asOf = automatedCheck && /^\d{4}-\d{2}-\d{2}$/.test(asOfParam ?? "") ? asOfParam : null;

  // Ask for the districts of the Congress in session by date (cd119, then cd120 from Jan 3,
  // 2027) rather than Geocodio's default, so the map can't switch ahead of or behind our data.
  const congressNow = congressOn(asOf ?? new Date());
  // Option (a), off unless GEOCODIO_CD120: also ask for the next lines while they're ahead (one more
  // billed lookup per request). Our map files have next lines only for the 120th.
  const askNext = GEOCODIO_CD120 && congressNow === 119;
  // Geocodio returns one Congress's districts per call even when asked for two (checked live
  // Nov 29, 2026: fields=cd119,cd120 came back with 119th districts only), so the next lines take a
  // second call, made below only in a changed state with a precise point.
  // A street or city with no state or ZIP ("11292 Pine Street", "Springfield") matches streets in many states, and Geocodio
  // picks one; ask for more instead of showing someone else's officials (Chris, Dec 17, 2026).
  // Checked before the address service is called, from the typed text: Geocodio's API v2 no longer returns the parsed input (lib/addressPlace.js).
  if (!byPoint && !namesPlace(address)) return json({ error: "Add the city and state, or a ZIP code." }, 400);
  const fields = `fields=cd${congressNow},stateleg&limit=1&api_key=${env.GEOCODIO_API_KEY}`;
  // Five decimal places is about a meter: plenty for districts, and no more precise than needed.
  const geo = await fetch(byPoint
    ? `https://api.geocod.io/v2.1/reverse?q=${lat.toFixed(5)},${lng.toFixed(5)}&${fields}`
    : `https://api.geocod.io/v2.1/geocode?q=${encodeURIComponent(address)}&${fields}`);
  if (geo.status === 422) return json({ error: byPoint ? "That location couldn't be used." : "That address couldn't be found." }, 404);
  if (!geo.ok) return json({ error: "The address service is unavailable. Try again shortly." }, 502);

  const geoJson = await geo.json();
  const place = districtsFromGeocodio(geoJson, askNext ? congressNow : null);
  if (!place?.state) return json({ error: byPoint ? "That location couldn't be used." : "That address couldn't be found." }, 404);
  const load = env.ASSETS ? async (path) => (await env.ASSETS.fetch(new URL(path, request.url))).json() : null;
  const local = await localFor(geoJson, byPoint ? { lat, lng } : null, load);
  const stateDistricts = stateDistrictsFromGeocodio(geoJson);
  stateDistricts.boe = await boeFor(place.state, byPoint ? { lat, lng } : geoJson.results?.[0]?.location, load);

  const approximate = place.districts.length > 1 || !["rooftop", "range_interpolation", "point"].includes(place.accuracy_type);
  const point = await pointForNewLines(place.state, congressNow, approximate, byPoint ? { lat, lng } : geoJson.results?.[0]?.location, load);
  // With option (a), the next Congress's district(s) from Geocodio, in the same changed states only.
  // A reverse lookup at the same (unrounded) point, asking only for the next Congress's district:
  // two more billed lookups (the point plus one field), and only in the nine changed states.
  let nextDistricts = null;
  if (askNext && point) {
    const at = byPoint ? { lat, lng } : geoJson.results?.[0]?.location;
    try {
      const next = await fetch(`https://api.geocod.io/v2.1/reverse?q=${at.lat.toFixed(5)},${at.lng.toFixed(5)}&fields=cd${congressNow + 1}&limit=1&api_key=${env.GEOCODIO_API_KEY}`);
      if (next.ok) nextDistricts = districtsFromGeocodio(await next.json(), congressNow + 1)?.districts ?? null;
    } catch { nextDistricts = null; }   // the browser's polygon test answers instead
  }

  try {
    return json({ ...(await officialsFor({
      state: place.state, districts: place.districts, congress: place.congress,
      stateDistricts, local,
      asOf,
      approximate,
    })), ...(point ? { point } : {}), matched: matchedPlace(geoJson.results?.[0], byPoint), ...(nextDistricts?.length ? { next_districts: nextDistricts } : {}),
      // For the site's own lookup check only: which Congresses Geocodio returned districts for.
      ...(automatedCheck ? { check_congresses: (geoJson.results?.[0]?.fields?.congressional_districts ?? []).map((d) => d.congress_number ?? null) } : {}) });
  } catch {
    return json({ error: "Couldn't load officials right now. Try again shortly." }, 502);
  }
}

// The point is returned only while the next Congress's lines are still ahead, only in a state
// whose lines change (public/maps/meta.json), and only for a precise match: a ZIP code's center
// says nothing about which new district a home is in.
async function pointForNewLines(state, congressNow, approximate, location, load) {
  if (congressNow !== 119 || approximate || location?.lat == null || location?.lng == null || !load) return null;
  try {
    const meta = await load("/maps/meta.json");
    if (!(meta?.changed120 ?? []).includes(state)) return null;
  } catch { return null; }
  return { lat: Math.round(location.lat * 1e4) / 1e4, lng: Math.round(location.lng * 1e4) / 1e4 };
}

// What the lookup matched, shown at the top of the results so the reader can see whose officials these
// are: Geocodio's own formatted address and place, and how precise the match was. Returned to the
// browser that asked; never stored.
function matchedPlace(r, byPoint = false) {
  if (!r) return null;
  const c = r.address_components ?? {};
  return {
    address: byPoint ? null : (r.formatted_address ?? null),
    // API v2 renamed state to state_province and zip to postal_code; accept either.
    city: c.city ?? null, county: c.county ?? null, state: c.state_province ?? c.state ?? null, zip: c.postal_code ?? c.zip ?? null,
    accuracy_type: r.accuracy_type ?? null,
    by_location: Boolean(byPoint),
  };
}
