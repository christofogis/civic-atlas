import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { tr } from "../lib/lang.js";
import { partyName } from "../lib/format.js";
import { db } from "../lib/db.js";
import { myRepresentatives } from "../lib/myReps.js";
import { PartyTag, PartyName, PartyBadge } from "./PartyTag.jsx";
import { MineRep } from "./Mine.jsx";
import { memberPath } from "../lib/paths.js";
import { partyGroups } from "../lib/voteGroups.js";
import DownloadCsv from "./DownloadCsv.jsx";
import { recordLabel } from "../lib/votePlain.js";
import { getLang } from "../lib/lang.js";
import { memberPositionColumns } from "../lib/voteSearch.js";

// The Clerk's table order: Republican, Democratic, Independent, anything else; positions as recorded,
// the Yes-type word first, then the No-type word, Present, Not Voting, then any other word.
const PARTY_ORDER = ["Republican", "Democrat", "Independent"];
const POSITION_ORDER = ["Yea", "Aye", "Guilty", "Nay", "No", "Not Guilty", "Present", "Not Voting"];
const rank = (list, x) => { const i = list.indexOf(x); return i < 0 ? list.length : i; };
// Spanish pages: "Sí (Yea)"; English pages show the clerk's word as is.
const word = (p) => (getLang() === "es" && recordLabel(p) !== p ? `${recordLabel(p)} (${p})` : p);
const norm = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// How each member voted on one roll call, like the Clerk's page: a tally by party, then everyone, with
// filters by name, party, state and position. Loaded only when this is shown. Members the visitor looked
// up on the home page (kept only in this browser tab) are marked. showMine=false leaves out the
// "Your representatives" line, for a page that lists them itself. csv = { vote, filename } adds a
// spreadsheet download of the members shown (the vote page).
export default function VoteBreakdown({ voteId, showMine = true, csv = null }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(false);
  const [f, setF] = useState({ q: "", party: "", state: "", position: "" });
  const mine = useMemo(() => myRepresentatives(), []);

  useEffect(() => {
    db.from("vote_position_details").select("bioguide_id,name,last_name,position,party_at_vote,state_at_vote")
      .eq("vote_id", voteId).order("last_name").limit(1000)
      .then(({ data, error: e }) => (e ? setError(true) : setRows(data)));
  }, [voteId]);

  const { positions, parties, count, byPosition, states, shown } = useMemo(() => {
    const list = rows ?? [];
    const positions = [...new Set(list.map((r) => r.position))].sort((x, y) => rank(POSITION_ORDER, x) - rank(POSITION_ORDER, y) || x.localeCompare(y));
    const parties = [...new Set(list.map((r) => r.party_at_vote))].sort((x, y) => rank(PARTY_ORDER, x) - rank(PARTY_ORDER, y) || String(x).localeCompare(String(y)));
    const count = (party, pos) => list.filter((r) => (!party || r.party_at_vote === party) && (!pos || r.position === pos)).length;
    const q = norm(f.q).trim();
    const shown = list.filter((r) => (!f.state || r.state_at_vote === f.state) && (!f.party || r.party_at_vote === f.party)
      && (!f.position || r.position === f.position) && (!q || norm(r.name).includes(q)));
    const byPosition = positions.map((pos) => [pos, shown.filter((r) => r.position === pos)]);
    const states = [...new Set(list.map((r) => r.state_at_vote))].sort();
    return { positions, parties, count, byPosition, states, shown };
  }, [rows, f]);

  if (error) return <p className="fine">{tr("Couldn't load how members voted.", "No se pudo cargar cómo votaron los miembros.")}</p>;
  if (!rows) return <p className="fine">{tr("Loading…", "Cargando…")}</p>;
  const myRows = rows.filter((r) => mine.has(r.bioguide_id));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="breakdown">
      <table className="tally-table">
        <thead><tr><th>{tr("Party", "Partido")}</th>{positions.map((p) => <th key={p}>{word(p)}</th>)}</tr></thead>
        <tbody>
          {parties.map((party) => (
            <tr key={party}><th scope="row" className="row-head"><PartyName party={party} /></th>{positions.map((p) => <td key={p}>{count(party, p)}</td>)}</tr>
          ))}
          <tr className="total"><th scope="row" className="row-head">{tr("Total", "Total")}</th>{positions.map((p) => <td key={p}><strong>{count(null, p)}</strong></td>)}</tr>
        </tbody>
      </table>
      {showMine && myRows.length > 0 && (
        <p><strong>{tr("Your representatives", "Sus representantes")}:</strong> {myRows.map((r, i) => (
          <span key={r.bioguide_id}>{i ? "; " : ""}<Link to={memberPath(r.bioguide_id)}>{r.name}</Link> — {word(r.position)}</span>
        ))}</p>
      )}
      <div className="filters breakdown-filters">
        <label>{tr("Name", "Nombre")}{" "}<input type="search" value={f.q} onChange={set("q")} placeholder={tr("Search names", "Buscar nombres")} /></label>
        <label>{tr("Party", "Partido")}{" "}
          <select value={f.party} onChange={set("party")}>
            <option value="">{tr("All", "Todos")}</option>
            {parties.map((p) => <option key={p} value={p}>{partyName(p)}</option>)}
          </select>
        </label>
        <label>{tr("State", "Estado")}{" "}
          <select value={f.state} onChange={set("state")}>
            <option value="">{tr("All", "Todos")}</option>
            {states.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label>{tr("Vote", "Voto")}{" "}
          <select value={f.position} onChange={set("position")}>
            <option value="">{tr("All", "Todos")}</option>
            {positions.map((p) => <option key={p} value={p}>{word(p)}</option>)}
          </select>
        </label>
      </div>
      {byPosition.every(([, list]) => list.length === 0) && <p className="fine">{tr("No members match.", "Ningún miembro coincide.")}</p>}
      {byPosition.map(([pos, list]) => list.length > 0 && (
        <div key={pos}>
          <h3 className="small">{word(pos)} ({list.length})</h3>
          {partyGroups(list).map(([party, members]) => (
            <div key={party} className="names-party">
              <h4 className="names-party-head"><PartyBadge party={party} /> {partyPlural(party)} ({members.length})</h4>
              <p className="names">
                {members.map((r, i) => (
                  <span key={r.bioguide_id} className={mine.has(r.bioguide_id) ? "mine" : ""}>
                    {i ? ", " : ""}{mine.has(r.bioguide_id) && <MineRep />}<Link to={memberPath(r.bioguide_id)}>{r.name}</Link> <PartyTag p={{ party: r.party_at_vote, state: r.state_at_vote }} />
                  </span>
                ))}
              </p>
            </div>
          ))}
        </div>
      ))}
      {csv && <DownloadCsv rows={shown} filename={csv.filename} columns={memberPositionColumns(csv.vote)} />}
      <p className="fine">{tr("Party and state as recorded by the clerk at the time of the vote. Positions are the clerk's words.", "Partido y estado tal como los registró el secretario al momento de la votación. Los votos son las palabras del secretario: Yea/Aye = sí; Nay/No = no.")}</p>
    </div>
  );
}

// A "How members voted" button that opens the breakdown in place: the toggle the bill page's vote
// table uses, for lists where a vote's question links off the site to the Clerk's own page.
export function VoteBreakdownToggle({ voteId, showMine = true }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" className="link fine" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? tr("Hide how members voted", "Ocultar cómo votaron") : tr("How members voted", "Cómo votaron los miembros")}
      </button>
      {open && <VoteBreakdown voteId={voteId} showMine={showMine} />}
    </div>
  );
}

const PLURALS = { Democrat: ["Democrats", "Demócratas"], Republican: ["Republicans", "Republicanos"], Independent: ["Independents", "Independientes"] };
function partyPlural(p) { const x = PLURALS[p]; return x ? tr(x[0], x[1]) : p; }
