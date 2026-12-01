import { Link } from "react-router-dom";
import { seatLabel } from "../lib/format.js";
import { mapPath, membersPath } from "../lib/paths.js";

const NO_DISTRICT = new Set(["DC", "PR", "GU", "VI", "AS", "MP"]);

// A congressional seat's label ("U.S. Representative, California District 12") linked to where that
// seat is shown: a House district opens the map on it; a Senate seat or a delegate's opens the list of
// that state's members. Same for every seat and party.
export default function SeatLink({ s }) {
  const label = seatLabel(s);
  if (!s?.state) return label;
  const to = s.chamber === "house" && !NO_DISTRICT.has(s.state) ? mapPath(s.state, s.district ?? 0) : membersPath({ state: s.state, chamber: s.chamber });
  return <Link to={to}>{label}</Link>;
}
