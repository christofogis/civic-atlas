import { Link } from "react-router-dom";
import { memberPath } from "../lib/paths.js";
import { PartyTag } from "./PartyTag.jsx";

// A member's name linked to their page, optionally followed by the D-CA-12 style party tag.
// `p` needs bioguide_id (or `id`) and name; `name` overrides the text (e.g. last name only).
export default function MemberLink({ p, name, withTag = false, hash }) {
  const id = p.bioguide_id ?? p.id;
  return (
    <>
      <Link to={memberPath(id, hash)}>{name ?? p.name}</Link>
      {withTag && p.party && <> <PartyTag p={p} /></>}
    </>
  );
}
