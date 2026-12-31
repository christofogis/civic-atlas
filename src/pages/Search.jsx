import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { searchMembers } from "../lib/members.js";
import { ordinal, date } from "../lib/format.js";
import { extractBillRefs } from "../../lib/billrefs.js";
import { BILL_TYPES, congressesSince118 } from "../lib/suggest.js";
import { congressOn } from "../../lib/congress.js";
import { tr } from "../lib/lang.js";
import { PlainLead } from "../components/PlainSummary.jsx";
import { usePlainSummaries } from "../lib/plainSummaries.js";
import SectionCard, { Empty } from "../components/SectionCard.jsx";
import MemberLink from "../components/MemberLink.jsx";
import { matchByWords, parseBillQuery } from "../lib/suggest.js";
import { loadCommittees, fetchStatePeople, searchBillTitles } from "../lib/suggestData.js";
import { rankBills } from "../lib/suggest.js";
import MatchedName from "../components/MatchedName.jsx";
import { POLICY_AREAS, areaName, topicSlug } from "../lib/policyAreas.js";
import { statePersonPath, committeePath, topicPath } from "../lib/paths.js";
import { stateOfficeLabel } from "../lib/stateOffices.js";
import { PartyBadge } from "../components/PartyTag.jsx";
import { SITE_PAGES } from "../components/Layout.jsx";
import { billName } from "../../lib/billTitles.js";
import { parseMemberBillQuery, billQueryText, memberBillPairs } from "../lib/memberBill.js";
import { memberBillPath } from "../lib/votePaths.js";
import { billLabel } from "../lib/format.js";
import { BillHead } from "../components/BillStatusPill.jsx";
import { useBillStatuses, statusKey } from "../lib/useBillStatuses.js";
import TextReplaced from "../components/TextReplaced.jsx";
import { billPath } from "../lib/paths.js";

const BILL_COLUMNS = "congress,bill_type,number,title,short_title,name,latest_action_date,policy_area,sponsor_name";

async function searchBills(q) {
  // A bare number: that number in every bill type, newest Congress first.
  const bare = /^\s*(\d{1,5})\s*$/.exec(q);
  if (bare) {
    const { data, error } = await db.from("bill_list").select(BILL_COLUMNS).in("congress", congressesSince118(congressOn()))
      .in("bill_type", BILL_TYPES).eq("number", parseInt(bare[1], 10)).order("congress", { ascending: false }).limit(30);
    if (error) throw error;
    return { byNumber: true, bills: data };
  }
  const refs = extractBillRefs(q);
  if (refs.length) {
    const found = await Promise.all(refs.slice(0, 5).map(async (r) => {
      const { data, error } = await db.from("bill_list").select(BILL_COLUMNS)
        .eq("bill_type", r.bill_type).eq("number", r.number).order("congress", { ascending: false });
      if (error) throw error;
      return data;
    }));
    return { byNumber: true, bills: found.flat() };
  }
  // "Bill", "act" and "resolution" rarely help ("farm bill" should find the Farm, Food, and
  // National Security Act), and official House titles don't contain them.
  const words = q.replace(/\b(bills?|acts?|resolutions?)\b/gi, " ").trim();
  if (words.length < 3) return { byNumber: false, bills: [] };
  // Every title of every type, and acronyms derived from short and popular titles ("BAAJA"); an
  // exact acronym match first. Falls back to the bills table until bill_titles exists.
  const viaTitles = await searchBillTitles(q, { limit: 100 });
  if (viaTitles) return { byNumber: false, bills: rankBills(viaTitles, q, 30) };
  const { data, error } = await db.from("bill_list").select(BILL_COLUMNS)
    .textSearch("search", words, { type: "websearch", config: "english" })
    .order("latest_action_date", { ascending: false, nullsFirst: false }).limit(30);
  if (error) throw error;
  return { byNumber: false, bills: data };
}

export default function Search() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [input, setInput] = useState(q);
  const [state, setState] = useState({ status: "idle" });
  const plain = usePlainSummaries(state.bills ?? []);
  const stats = useBillStatuses(state.bills ?? []);

  useEffect(() => {
    setInput(q);
    if (!q.trim()) { setState({ status: "idle" }); return; }
    setState({ status: "loading" });
    // The same kinds of results the header box suggests; the extras (state officials, committees,
    // topics, pages) are searched by words only, and a failure in one leaves the rest showing.
    // "Schiff S.J.Res. 221": a member and a bill together offers that member's page on that bill,
    // beside the usual member and bill results for each part.
    const mb = parseMemberBillQuery(q);
    const words = !parseBillQuery(q) && !mb;
    Promise.all([searchMembers(mb ? mb.name : q), searchBills(mb ? billQueryText(mb.ref) : q),
      words ? fetchStatePeople(q).catch(() => []) : [],
      words ? loadCommittees().then((c) => matchByWords(c, q, (x) => x.name, 8)).catch(() => []) : []])
      .then(([members, bills, statePeople, committees]) => setState({ status: "done", members, ...bills, statePeople, committees,
        memberBills: mb ? memberBillPairs(members, bills.bills) : [],
        topics: words ? matchByWords(POLICY_AREAS, q, areaName, 6) : [],
        pages: words ? matchByWords(SITE_PAGES, q, (p) => tr(...p.title), 6) : [] }))
      .catch(() => setState({ status: "error" }));
  }, [q]);

  return (
    <main className="page">
      <h1>{tr("Search", "Buscar")}</h1>
      <form className="lookup" role="search" onSubmit={(e) => { e.preventDefault(); setParams(input.trim() ? { q: input.trim() } : {}); }}>
        <label htmlFor="q">{tr("A bill, a person or a topic you heard about", "Un proyecto, una persona o un tema del que oyó hablar")}</label>
        <div className="row">
          <input id="q" type="search" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Padilla, H.R. 1, farm bill" />
          <button type="submit">{tr("Search", "Buscar")}</button>
        </div>
      </form>

      {state.status === "loading" && <p>{tr("Searching…", "Buscando…")}</p>}
      {state.status === "error" && <p className="notice">{tr("Search isn't working right now. Try again shortly.", "La búsqueda no funciona en este momento. Inténtelo de nuevo en un momento.")}</p>}
      {state.status === "done" && (
        <>
          {state.memberBills?.length > 0 && (
            <SectionCard title={tr("A member's record on one bill", "El registro de un miembro sobre un proyecto")}>
              <ul className="plain">
                {state.memberBills.map(({ m, b }) => (
                  <li key={`${m.bioguide_id}-${b.congress}-${b.bill_type}-${b.number}`}>
                    <Link to={memberBillPath(m.bioguide_id, b)}>{tr(`Everything ${m.name} did on ${billLabel(b)}`, `Todo lo que hizo ${m.name} sobre ${billLabel(b)}`)}</Link>{" "}
                    <span className="fine">({ordinal(b.congress)} {tr("Congress", "Congreso")})</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}
          {/* Only kinds that matched are shown: "No members match" above the bill someone was looking for helped no one. */}
          {state.members.length > 0 && (
            <SectionCard title={tr("Members", "Miembros")}>
              <ul className="plain">
                {state.members.map((m) => (
                  <li key={m.bioguide_id}>
                    <MemberLink p={m} withTag />{" "}
                    <span className="fine">{m.chamber === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara")}{m.serving ? "" : tr(`, served until ${date(m.end_date)}`, `, en el cargo hasta el ${date(m.end_date)}`)}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}
          {state.bills.length > 0 && (
            <SectionCard title={tr("Bills", "Proyectos de ley")} sub={state.byNumber ? undefined : tr("Those that got furthest come first", "Primero los que llegaron más lejos")}>
              <ul className="bg-list">
                {state.bills.map((b) => (
                  <li key={`${b.congress}-${b.bill_type}-${b.number}`} className="bg-row">
                    <BillHead status={stats.get(statusKey(b))}><Link className="bg-name" lang="en" to={billPath(b)}>{billName(b)}</Link></BillHead>
                    <span className="bg-lead"><PlainLead map={plain} bill={b} /></span>
                    <TextReplaced bill={b} />
                    <MatchedName b={b} />
                    <span className="bg-meta">{[billLabel(b), `${ordinal(b.congress)} ${tr("Congress", "Congreso")}`, b.latest_action_date && `${tr("latest action", "última acción")} ${date(b.latest_action_date)}`].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
              </ul>
              {!state.byNumber && state.bills.length === 30 && <p className="fine">{tr("Showing the first 30. Add words to narrow the search.", "Se muestran los primeros 30. Agregue palabras para afinar la búsqueda.")}</p>}
            </SectionCard>
          )}
          {!state.members.length && !state.bills.length && ![state.statePeople, state.committees, state.topics, state.pages].some((x) => x?.length) && (
            <Empty>{state.byNumber ? tr("No bills match that number since the 118th Congress (2023).", "Ningún proyecto coincide con ese número desde el 118.º Congreso (2023).")
              : tr("Nothing matches. Try fewer words, a bill number, or a topic such as health or taxes.", "Nada coincide. Pruebe con menos palabras, un número de proyecto o un tema como salud o impuestos.")}</Empty>
          )}
          {state.statePeople?.length > 0 && (
            <SectionCard title={tr("State officials", "Funcionarios estatales")}>
              <ul className="plain">
                {state.statePeople.map((p) => (
                  <li key={p.id}><Link to={statePersonPath(p.id)}>{p.name}</Link> {p.party && <PartyBadge party={p.party} />}{" "}
                    <span className="fine">{p.role ? stateOfficeLabel(p.role, p.state) : p.state}</span></li>
                ))}
              </ul>
            </SectionCard>
          )}
          {state.committees?.length > 0 && (
            <SectionCard title={tr("Committees", "Comités")}>
              <ul className="plain">{state.committees.map((c) => <li key={c.committee_id}><Link to={committeePath(c.committee_id)}>{c.name}</Link></li>)}</ul>
            </SectionCard>
          )}
          {state.topics?.length > 0 && (
            <SectionCard title={tr("Topics", "Temas")}>
              <ul className="plain">{state.topics.map((a) => <li key={a}><Link to={topicPath(topicSlug(a))}>{areaName(a)}</Link></li>)}</ul>
            </SectionCard>
          )}
          {state.pages?.length > 0 && (
            <SectionCard title={tr("Pages", "Páginas")}>
              <ul className="plain">{state.pages.map((p) => <li key={p.to}><Link to={p.to}>{tr(...p.title)}</Link></li>)}</ul>
            </SectionCard>
          )}
        </>
      )}
    </main>
  );
}
