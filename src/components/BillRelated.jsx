import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { date } from "../lib/format.js";
import { areaName, topicSlug } from "../lib/policyAreas.js";
import { tr } from "../lib/lang.js";
import { billsPath, committeePath, memberPath, topicPath } from "../lib/paths.js";
import { pickFor } from "../lib/weeklyBill.js";
import { storyPath } from "../lib/paths.js";
import BillLink from "./BillLink.jsx";
import Clamp from "./Clamp.jsx";
import SectionCard from "./SectionCard.jsx";
import { billName } from "../../lib/billTitles.js";
import { BillHead, bsClass } from "./BillStatusPill.jsx";
import { useBillStatuses, statusKey } from "../lib/useBillStatuses.js";

const LIMIT = 5;
const COLS = "congress,bill_type,number,title,short_title,name,latest_action_date";

// Where to go next from a bill: more bills in its policy area, more by its sponsor, its committees,
// and its weekly story when it was a pick. Five most recently acted-on each, same for every bill.
export default function BillRelated({ bill, sponsor, referrals }) {
  const [topic, setTopic] = useState(null);
  const [bySponsor, setBySponsor] = useState(null);
  const [pick, setPick] = useState(null);
  const { congress, bill_type: type, number } = bill;

  useEffect(() => {
    let live = true;
    const others = (q) => q.neq("number", number).order("latest_action_date", { ascending: false, nullsFirst: false }).limit(LIMIT + 1);
    if (bill.policy_area) {
      others(db.from("bill_list").select(COLS).eq("congress", congress).eq("policy_area", bill.policy_area).or(`bill_type.neq.${type},number.neq.${number}`))
        .then(({ data }) => live && setTopic(data ?? []), () => live && setTopic([]));
    }
    if (bill.sponsor_bioguide_id) {
      db.from("bill_list").select(COLS).eq("sponsor_bioguide_id", bill.sponsor_bioguide_id)
        .order("latest_action_date", { ascending: false, nullsFirst: false }).limit(LIMIT + 1)
        .then(({ data }) => live && setBySponsor((data ?? []).filter((b) => !(b.congress === congress && b.bill_type === type && b.number === number)).slice(0, LIMIT)), () => live && setBySponsor([]));
    }
    pickFor(bill).then((p) => live && setPick(p), () => {});
    return () => { live = false; };
  }, [congress, type, number]);

  const stats = useBillStatuses([...(topic ?? []), ...(bySponsor ?? []), ...(pick ? [pick] : [])].filter((x) => x?.number));
  const list = (rows) => (
    <ul className="plain">
      {rows.slice(0, LIMIT).map((b) => (
        <li key={`${b.congress}-${b.bill_type}-${b.number}`} className={bsClass(stats.get(statusKey(b))).trim() || undefined}><BillHead status={stats.get(statusKey(b))}><BillLink b={b} /> <Clamp lines={1}>{billName(b)}</Clamp>{b.latest_action_date && <span className="fine"> · {date(b.latest_action_date)}</span>}</BillHead></li>
      ))}
    </ul>
  );
  const parents = referrals.filter((r) => !r.committees?.parent_id);
  if (!pick && !(topic?.length) && !(bySponsor?.length) && !referrals.length) return null;
  return (
    <SectionCard className="related" title={tr("Related", "Relacionado")}>
      {pick && <p><Link to={storyPath(bill)}>{tr("Read this bill's weekly story", "Lea la historia semanal de este proyecto")}</Link></p>}
      {topic?.length > 0 && (
        <>
          <h3 className="small">{tr("More in this topic", "Más sobre este tema")}: {areaName(bill.policy_area)}</h3>
          {list(topic)}
          <p className="fine"><Link to={topicPath(topicSlug(bill.policy_area), congress)}>{tr("The topic page", "La página del tema")}</Link> · <Link to={billsPath({ congress, issue: bill.policy_area })}>{tr("Every bill on this topic", "Todos los proyectos de este tema")}</Link></p>
        </>
      )}
      {bySponsor?.length > 0 && sponsor && (
        <>
          <h3 className="small">{tr("More by this sponsor", "Más de este patrocinador")}: {sponsor.name}</h3>
          {list(bySponsor)}
          <p className="fine"><Link to={billsPath({ sponsor: sponsor.bioguide_id })}>{tr("All bills by this sponsor", "Todos los proyectos de este patrocinador")}</Link> · <Link to={memberPath(sponsor.bioguide_id)}>{tr("Their page", "Su página")}</Link></p>
        </>
      )}
      {parents.length > 0 && (
        <p className="fine">{tr("Committees", "Comités")}: {parents.map((r, i) => <span key={r.committee_id}>{i ? "; " : ""}<Link to={committeePath(r.committee_id)}>{r.committees?.name ?? r.committee_id}</Link></span>)}</p>
      )}
    </SectionCard>
  );
}
