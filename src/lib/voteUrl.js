// Roll-call records are stored as the XML the ingest reads (the official data files). People get
// each chamber's own page for the same vote instead: the Senate's XML has no styling and opens as
// raw markup. Any other URL passes through unchanged.
//   Senate: …/roll_call_votes/vote1192/vote_119_2_00270.xml → same path, .htm
//   House:  clerk.house.gov/evs/2026/roll270.xml → clerk.house.gov/Votes/2026270
export function voteUrl(url) {
  if (!url) return url;
  if (/^https:\/\/www\.senate\.gov\/legislative\/LIS\/roll_call_votes\/.+\.xml$/.test(url)) return url.replace(/\.xml$/, ".htm");
  const h = url.match(/^https:\/\/clerk\.house\.gov\/evs\/(\d{4})\/roll(\d+)\.xml$/);
  if (h) return `https://clerk.house.gov/Votes/${h[1]}${Number(h[2])}`;
  return url;
}
