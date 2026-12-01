// Primary sources cited on /money (both languages) and in the table's column notes. FEC pages and the
// U.S. Code as published by the House Office of the Law Revision Counsel. Checked Dec 1, 2026.
const usc = (section) => `https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title52-section${section}&num=0&edition=prelim`;

export const SRC = {
  limits: "https://www.fec.gov/help-candidates-and-committees/candidate-taking-receipts/contribution-limits/",
  whoCanGive: "https://www.fec.gov/help-candidates-and-committees/candidate-taking-receipts/who-can-and-cant-contribute/",
  ssf: "https://www.fec.gov/help-candidates-and-committees/taking-receipts-ssf/who-can-and-cant-contribute-to-ssf/",
  pacTypes: "https://www.fec.gov/press/resources-journalists/political-action-committees-pacs/",
  definitions: usc(30101), // (11) person, (13) identification incl. occupation and employer, (17) independent expenditure
  reports: usc(30104), // (b)(3)(A) itemize over $200; (c) independent expenditures by others
  limitsLaw: usc(30116), // (a) limits; (d) party coordinated expenditures
  corporations: usc(30118), // corporations and labor organizations
  irsDonors: "https://www.irs.gov/charities-non-profits/public-disclosure-and-availability-of-exempt-organizations-returns-and-applications-contributors-identities-not-subject-to-disclosure",
  fecCandidates: "https://www.fec.gov/data/candidates/",
  fecByCandidate: (fecId, cycle) => `https://www.fec.gov/data/candidate/${fecId}/?cycle=${cycle}`,
  sizes: "https://api.open.fec.gov/developers/#/receipts/get_schedules_schedule_a_by_size_by_candidate_",
  states: "https://api.open.fec.gov/developers/#/receipts/get_schedules_schedule_a_by_state_by_candidate_",
  outside: "https://www.fec.gov/data/independent-expenditures/",
  totals: "https://api.open.fec.gov/developers/#/candidate/get_candidate__candidate_id__totals_",
};
