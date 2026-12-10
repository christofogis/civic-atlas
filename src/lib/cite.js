// "Cite this page": a one-line citation for a member, bill or vote page, to paste into a story or a
// footnote. "Title. Civic Atlas, <URL>, data as of <date and time>." The time is the latest finish
// of the ingest jobs behind that page (data_freshness), in Washington time. No archive service is
// involved: the line only names this site and the page.
import { getLang } from "./lang.js";

// "Dec 9, 2026, 4:47 a.m. ET" / "9 dic 2026, 4:47 ET". Null when there is no usable time.
export function asOfText(ts, lang = getLang()) {
  const d = ts ? new Date(ts) : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  const parts = Object.fromEntries(new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", {
    timeZone: "America/New_York", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: lang !== "es",
  }).formatToParts(d).map((p) => [p.type, p.value]));
  const day = lang === "es" ? `${parts.day} ${parts.month.replace(".", "")} ${parts.year}` : `${parts.month} ${parts.day}, ${parts.year}`;
  const time = lang === "es" ? `${parts.hour}:${parts.minute}` : `${parts.hour}:${parts.minute} ${String(parts.dayPeriod).replace(/^(.)M$/i, "$1.m.").toLowerCase()}`;
  return `${day}, ${time} ET`;
}

// The newest finish time among freshness rows [{job, last_success_at}] whose job passes `match`
// (a string for an exact job name, or a RegExp). Null when none.
export function latestIngest(freshness, match) {
  const ok = (job) => (match instanceof RegExp ? match.test(job) : job === match);
  let best = null;
  for (const f of freshness ?? []) if (f?.last_success_at && ok(f.job) && (!best || f.last_success_at > best)) best = f.last_success_at;
  return best;
}

export function citeText({ title, url, asOf, lang = getLang() }) {
  const t = String(title ?? "").replace(/\s+/g, " ").trim().replace(/[.\s]+$/, "");
  const when = asOfText(asOf, lang);
  return lang === "es"
    ? `${t}. Civic Atlas, ${url}${when ? `, datos al ${when}` : ""}.`
    : `${t}. Civic Atlas, ${url}${when ? `, data as of ${when}` : ""}.`;
}
