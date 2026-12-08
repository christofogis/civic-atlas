// One place for the site's internal paths, so every page links to a destination the same way.
import { topicSlug } from "./policyAreas.js";

const q = (params) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== "").map(([k, v]) => [k, String(v)])).toString();
  return s ? `?${s}` : "";
};

// A member of Congress by bioguide ID. `hash` is a section: votes, bills, committees, money, trades, service.
export const memberPath = (id, hash) => `/member/${id}${hash ? `#${hash}` : ""}`;
export const memberVotesPath = (id, params = {}) => `/member/${id}/votes${q(params)}`;
// A bill: { congress, bill_type | type, number }.
export const billPath = (b) => `/bill/${b.congress}/${b.bill_type ?? b.type}/${b.number}`;
export const billsPath = (params = {}) => `/bills${q(params)}`;
// A committee or subcommittee by Congress.gov system code (HSAP, or HSAP15 for a subcommittee).
export const committeePath = (id) => `/committee/${id}`;
// The full committee a code belongs to, for a list that names only committees (HSAP15 -> HSAP).
export const parentCommitteePath = (id) => committeePath(String(id).slice(0, 4));
export const topicPath = (slug, congress) => `/topic/${slug}${q({ congress })}`;
// The same, from a policy area's name as the Library of Congress publishes it.
export const areaPath = (area, congress) => topicPath(topicSlug(area), congress);
export const hearingPath = (eventId) => `/hearing/${eventId}`;
// The hearings index. params: committee (code), member (bioguide ID: the committees they sit on), chamber, from, to, witness (organization text), type, congress.
export const hearingsPath = (params = {}) => `/hearings${q(params)}`;
// A state official by Open States ID, with or without the "ocd-person/" prefix.
export const statePersonPath = (id) => `/state/person/${String(id).replace(/^ocd-person\//, "")}`;
export const mapPath = (state, district) => `/map${q({ state, district })}`;
export const membersPath = (params = {}) => `/members${q(params)}`;
export const comparePath = (a, b) => `/compare${q({ a, b })}`;
export const nominationsPath = (params = {}) => `/nominations${q(params)}`;
export const electionsPath = (state) => `/elections${q({ state })}`;
export const onTheBallotPath = (year) => `/on-the-ballot${q({ year })}`;
export const storyPath = (b) => `/bill-of-the-week/${b.congress}/${b.bill_type ?? b.type}/${b.number}`;

// Anchors on a county page (/local/:id) for each supervisor and council member card.
export const supervisorAnchor = (district) => `supervisor-${district}`;
export const councilAnchor = (city, district) => `council-${city}-${district}`;
