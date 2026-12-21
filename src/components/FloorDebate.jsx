import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { date } from "../lib/format.js";
import { getLang, tr } from "../lib/lang.js";
import { Disclosure } from "./Fold.jsx";
import { PartyTag, PartyName } from "./PartyTag.jsx";

// "What each side said on the floor": for each recorded passage vote on a measure, one opening
// statement per party from the Congressional Record, chosen by a fixed rule
// (scripts/ingest/floorRecord.mjs; /methods#floor-statements), with an AI summary when one passed
// its check. Every side gets the same layout; sides are in alphabetical order of the party letter
// everywhere (D, I, R). Reusable: <FloorDebate congress={119} type="hr" number={1} />.
const PARTY_NAME = { D: "Democrat", R: "Republican", I: "Independent", L: "Libertarian" };
const partyOf = (letter) => PARTY_NAME[letter] ?? letter;
const chamberName = (c) => (c === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara"));

export async function loadFloorDebate(congress, type, number) {
  const key = (q) => q.eq("congress", congress).eq("bill_type", type).eq("number", number);
  const [debates, statements] = await Promise.all([
    key(db.from("floor_debates").select("vote_id,chamber,vote_date,question,status,sides,window_start,window_end"))
      .eq("status", "found").order("vote_date"),
    key(db.from("floor_statements").select("vote_id,party,chamber,bioguide_id,printed_name,speaker_name,state,record_date,granule_title,page,source_url,pdf_url,text,word_count,selected_by")),
  ]);
  if (debates.error) throw debates.error;
  if (statements.error) throw statements.error;
  const ids = debates.data.map((d) => d.vote_id);
  // Summaries are readable only once they passed their check and still match the statement.
  const sums = ids.length
    ? await db.from("floor_statement_summaries").select("vote_id,party,summary_en,summary_es").in("vote_id", ids)
    : { data: [] };
  const byKey = (rows) => new Map((rows ?? []).map((r) => [`${r.vote_id}|${r.party}`, r]));
  return { debates: debates.data, statements: byKey(statements.data), summaries: byKey(sums.error ? [] : sums.data) };
}

// When and where the debate was read: one day, or the span of Record days read before the vote.
function debateWhen(d) {
  const where = chamberName(d.chamber);
  if (!d.window_start || d.window_start === d.window_end) return `${where}, ${date(d.window_end ?? d.vote_date)}`;
  return tr(`${where}, ${date(d.window_start)} to ${date(d.window_end)}`, `${where}, del ${date(d.window_start)} al ${date(d.window_end)}`);
}

function Paragraphs({ text }) {
  return <div className="floor-text" lang="en">{String(text).split(/\n\n+/).map((p, i) => <p key={i}>{p}</p>)}</div>;
}

function Side({ d, letter, st, sum }) {
  const party = partyOf(letter);
  if (!st) {
    return (
      <div className="floor-side">
        <p className="floor-side-head"><PartyName party={party} /></p>
        <p className="fine">{tr(`No member of this party made a statement on the measure in this debate (${debateWhen(d)}).`,
          `Ningún miembro de este partido hizo una declaración sobre la medida en este debate (${debateWhen(d)}).`)}</p>
      </div>
    );
  }
  const es = getLang() === "es";
  const summary = sum ? (es ? sum.summary_es : sum.summary_en) : null;
  const cite = `${tr("Congressional Record", "Registro del Congreso")}, ${date(st.record_date)}${st.page ? `, ${tr("p.", "pág.")} ${st.page}` : ""}`;
  return (
    <div className="floor-side">
      <p className="floor-side-head"><PartyName party={party} /></p>
      <p className="floor-speaker">
        <Link to={`/member/${st.bioguide_id}`}>{st.speaker_name ?? st.printed_name}</Link>{" "}
        <PartyTag p={{ party, state: st.state, chamber: st.chamber }} />
      </p>
      <p className="fine">
        {chamberName(st.chamber)} · {date(st.record_date)} ·{" "}
        {st.selected_by === "manager" ? tr("floor manager's opening statement", "declaración inicial del responsable del debate") : tr("first statement by a member of this party", "primera declaración de un miembro de este partido")}
      </p>
      {summary && (
        <div className="parts-ai floor-summary">
          <p lang={es ? "es" : "en"}>{summary}</p>
          <span className="parts-ai-label">
            {tr("Summary by AI of what the speaker said, checked against the statement · ", "Resumen hecho por IA de lo que dijo el orador, verificado contra la declaración · ")}
            <a href={`#floor-${st.vote_id}-${letter}`}>{tr("Full statement", "Declaración completa (en inglés)")}</a>
            {" · "}<Link to="/methods#floor-statements">{tr("How it's made", "Cómo se hace")}</Link>
          </span>
        </div>
      )}
      <div id={`floor-${st.vote_id}-${letter}`}>
        <Disclosure title={tr("Full statement, as printed", "Declaración completa, tal como se publicó")} summary={tr(`${st.word_count.toLocaleString()} words`, `${st.word_count.toLocaleString("es-US")} palabras`)}>
          <Paragraphs text={st.text} />
        </Disclosure>
      </div>
      <p className="fine"><a href={st.source_url}>{cite}</a> · <a href={st.pdf_url}>PDF</a></p>
    </div>
  );
}

export default function FloorDebate({ congress, type, number, level = 3 }) {
  const [state, setState] = useState({ status: "loading" });
  useEffect(() => {
    let live = true;
    setState({ status: "loading" });
    loadFloorDebate(congress, String(type).toLowerCase(), number)
      .then((data) => live && setState({ status: "done", data }))
      .catch(() => live && setState({ status: "error" }));
    return () => { live = false; };
  }, [congress, type, number]);
  const H = `h${level}`, H2 = `h${level + 1}`;
  if (state.status === "loading") return null;
  if (state.status === "error") return null;   // an aid: the page reads the same without it
  const { debates, statements, summaries } = state.data;
  if (!debates.length) return null;
  return (
    <section className="section floor-debate" aria-labelledby={`floor-${congress}-${type}-${number}`}>
      <H id={`floor-${congress}-${type}-${number}`}>{tr("What each side said on the floor", "Lo que dijo cada lado en el pleno")}</H>
      <p className="fine">
        {tr("Before each recorded vote to pass this measure, the opening statement of each party in the debate, from the Congressional Record. The same fixed rule picks the statement for every party; statements appear in full, as printed.",
          "Antes de cada votación registrada para aprobar esta medida, la declaración inicial de cada partido en el debate, del Registro del Congreso. La misma regla fija elige la declaración de cada partido; las declaraciones aparecen completas, tal como se publicaron (en inglés).")}{" "}
        <Link to="/methods#floor-statements">{tr("How statements are chosen", "Cómo se eligen las declaraciones")}</Link>
      </p>
      {debates.map((d) => {
        // Summaries show only when every party's statement in this debate has one, so no side reads in
        // five lines while another is a long block (#9; principle 11). Otherwise, full statements only.
        const spoke = [...d.sides].filter((l) => statements.get(`${d.vote_id}|${l}`));
        const all = spoke.length > 0 && spoke.every((l) => summaries.get(`${d.vote_id}|${l}`));
        const some = spoke.some((l) => summaries.get(`${d.vote_id}|${l}`));
        return (
          <div key={d.vote_id} className="floor-vote">
            <H2>{chamberName(d.chamber)} · {date(d.vote_date)} · <span lang="en">{d.question}</span></H2>
            {!all && some && <p className="fine">{tr("Summaries are shown only when every side's statement has one; here, the full statements only.", "Los resúmenes se muestran solo cuando la declaración de cada lado tiene uno; aquí, solo las declaraciones completas.")}</p>}
            <div className="floor-sides">
              {[...d.sides].sort().map((letter) => (
                <Side key={letter} d={d} letter={letter} st={statements.get(`${d.vote_id}|${letter}`)} sum={all ? summaries.get(`${d.vote_id}|${letter}`) : null} />
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
