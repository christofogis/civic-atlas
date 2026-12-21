// Does a typed address name its state or ZIP code? A street or city alone ("11292 Pine Street",
// "Springfield") matches streets in many states and the geocoder picks one, so the lookup asks for
// more instead (Chris, Dec 17, 2026). Read from the typed text itself: Geocodio's API v2 no longer
// echoes the parsed input back (its top-level "input" object was removed), so the earlier check on
// input.address_components refused every address.
const ABBR = "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR GU VI AS MP".split(" ");
const NAMES = ["Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming", "District of Columbia", "Washington DC", "Puerto Rico", "Guam", "Virgin Islands", "American Samoa", "Northern Mariana Islands"];
// A ZIP code ends the address (a five-digit number at the start is a house number: "11292 Pine Street").
const ZIP = /(?:^|[\s,])\d{5}(?:-\d{4})?$/;
const CODES = new Set(ABBR);
const NAME = new RegExp(`\\b(?:${NAMES.map((n) => n.replace(/ /g, "\\s+")).join("|")})\\b(?!\\s+(?:St|Street|Ave|Avenue|Blvd|Boulevard|Rd|Road|Dr|Drive|Way|Pl|Place|Ct|Court|Ln|Lane)\\b)`, "i");

export function namesPlace(text) {
  const s = String(text ?? "").replace(/[,\s]*(?:USA?|United States)\.?\s*$/i, "").trim();
  if (!s) return false;
  if (ZIP.test(s) || NAME.test(s)) return true;
  // A two-letter state code as the last word: after a comma ("Anaheim, CA"), or after a city with
  // no comma ("Los Alamitos CA"). Without a comma, "CT" is read as Court, not Connecticut.
  const parts = s.split(",");
  const last = parts.at(-1).trim().split(/\s+/);
  const code = last.at(-1).replace(/\.$/, "").toUpperCase();
  if (!CODES.has(code)) return false;
  return parts.length > 1 ? last.length <= 2 || code !== "CT" : last.length >= 3 && code !== "CT";
}
