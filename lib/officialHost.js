// Is a link on an official government site? Government hosts (.gov, .us) plus official legislature
// sites on other domains. The same rule picks state officials' photos (Nov 28, 2026) and the sources
// and websites listed on their pages (#48): campaign, caucus, news and encyclopedia sites are left out,
// because in some states one party's links come from its caucus site and the other's don't.
export const OFFICIAL_HOSTS = ["senate.mn", "lawmakerdocuments.blob.core.usgovcloudapi.net"];
export function isOfficialUrl(url) {
  let host;
  try { host = new URL(url).hostname.toLowerCase(); } catch { return false; }
  return /\.(gov|us)$/.test(host) || OFFICIAL_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}
