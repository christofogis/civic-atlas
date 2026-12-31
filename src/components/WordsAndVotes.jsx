import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { date, billLabel } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { voteUrl } from "../lib/voteUrl.js";
import { votePath } from "../lib/votePaths.js";
import { TextChangedLine } from "./TextChangedNote.jsx";
import { Position } from "./Explain.jsx";
import { wordsAndVotes, excerpt, billKey } from "../../lib/wordsVotes.js";

// "Their words and their votes" (member pages): every bill the member spoke about on the floor in
// the debate before a recorded vote to pass it, newest first, with a link to each of their remarks
// in the Congressional Record and their own recorded votes to pass that bill. The same rule for
// every member (scripts/ingest/floor-debates.mjs; /methods#words-and-votes). It lines up dated
// records only: nothing here compares them, and a member who didn't speak simply has no entry.
// Reusable: <WordsAndVotes bioguide="A000375" />.
const chamberName = (c) => (c === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara"));
const BILLS_SHOWN = 8, TURNS_SHOWN = 3;

export async function loadWordsAndVotes(bioguide) {
  const [turns, stmts] = await Promise.all([
    db.from("floor_turns").select("granule_id,seq,congress,bill_type,number,chamber,record_date,page,source_url,pdf_url,word_count,excerpt")
      .eq("bioguide_id", bioguide).order("record_date", { ascending: false }).limit(1000),
    // Opening statements chosen for bill pages are turns too; they fill in until the index has a vote.
    db.from("floor_statements").select("granule_id,congress,bill_type,number,chamber,record_date,page,source_url,pdf_url,word_count,text")
      .eq("bioguide_id", bioguide).order("record_date", { ascending: false }).limit(200),
  ]);
  if (turns.error && stmts.error) throw turns.error;
  const indexed = turns.error ? [] : turns.data;
  const have = new Set(indexed.map((t) => `${t.granule_id}|${t.page}|${billKey(t.congress, t.bill_type, t.number)}`));
  const extra = (stmts.error ? [] : stmts.data)
    .filter((s) => !have.has(`${s.granule_id}|${s.page}|${billKey(s.congress, s.bill_type, s.number)}`))
    .map(({ text, ...s }) => ({ ...s, seq: null, excerpt: excerpt(text) }));
  const all = [...indexed, ...extra];
  if (!all.length) return [];
  const keys = [...new Set(all.map((t) => billKey(t.congress, t.bill_type, t.number)))];
  const bills = new Map(), votes = [];
  for (let i = 0; i < keys.length; i += 40) {
    const part = keys.slice(i, i + 40).map((k) => k.split("|"));
    const [b, v] = await Promise.all([
      db.from("bills").select("congress,bill_type,number,short_title,name,title")
        .or(part.map(([c, t, n]) => `and(congress.eq.${c},bill_type.eq.${t},number.eq.${n})`).join(",")),
      db.from("member_votes").select("vote_id,chamber,voted_at,question,result,position,source_url,bill_congress,bill_type,bill_number")
        .eq("bioguide_id", bioguide)
        .or(part.map(([c, t, n]) => `and(bill_congress.eq.${c},bill_type.eq.${t},bill_number.eq.${n})`).join(","))
        .limit(1000),
    ]);
    if (v.error) throw v.error;
    for (const x of b.data ?? []) bills.set(billKey(x.congress, x.bill_type, x.number), x);
    votes.push(...v.data);
  }
  return wordsAndVotes(all, votes, bills);
}

function Turn({ t }) {
  const cite = `${tr("Congressional Record", "Registro del Congreso")}${t.page ? `, ${tr("p.", "pág.")} ${t.page}` : ""}`;
  return (
    <li>
      <span className="wv-date">{date(t.record_date)}</span> · {chamberName(t.chamber)} · <a href={t.source_url}>{cite}</a>
      {" "}<span className="fine">· {tr(`${t.word_count.toLocaleString("en-US")} words`, `${t.word_count.toLocaleString("es-US")} palabras`)}</span>
      {t.excerpt && (
        <details className="wv-excerpt">
          <summary>{tr("Opening words, as printed", "Primeras palabras, tal como se publicaron (en inglés)")}</summary>
          <blockquote lang="en">{t.excerpt}</blockquote>
        </details>
      )}
    </li>
  );
}

function Entry({ e }) {
  const [allTurns, setAllTurns] = useState(false);
  const turns = allTurns ? e.turns : e.turns.slice(0, TURNS_SHOWN);
  return (
    <li className="wv-bill">
      <h4>
        <Link to={`/bill/${e.congress}/${e.bill_type}/${e.number}`}>{billLabel(e)}</Link>
        {e.title && <span className="wv-title" lang="en"> · {e.title}</span>}
      </h4>
      <p className="wv-label">{tr("Spoke on the floor", "Habló en el pleno")}</p>
      <ul className="plain wv-list">{turns.map((t) => <Turn key={`${t.granule_id}|${t.seq ?? t.page}`} t={t} />)}</ul>
      {e.turns.length > TURNS_SHOWN && (
        <button type="button" className="link fine" aria-expanded={allTurns} onClick={() => setAllTurns(!allTurns)}>
          {allTurns ? tr("Show fewer", "Mostrar menos") : tr(`Show all ${e.turns.length} remarks`, `Mostrar las ${e.turns.length} intervenciones`)}
        </button>
      )}
      <p className="wv-label">{tr("Recorded votes to pass it", "Votos registrados para aprobarlo")}</p>
      {e.votes.length ? (
        <ul className="plain wv-list">
          {e.votes.map((v) => (
            <li key={v.vote_id}>
              <span className="wv-date">{date(v.voted_at)}</span> · {chamberName(v.chamber)} · <Link to={votePath(v)} lang="en">{v.question}</Link>
              {" "}· <Position v={v} position={v.position} />
              {" "}<span className="fine">· {tr("Result", "Resultado")}: <span lang="en">{v.result}</span></span>
              <TextChangedLine v={v} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="fine">{tr("No recorded position by this member on a vote to pass this bill.", "Este miembro no tiene un voto registrado en una votación para aprobar este proyecto.")}</p>
      )}
    </li>
  );
}

export default function WordsAndVotes({ bioguide }) {
  const [state, setState] = useState({ status: "loading" });
  const [allBills, setAllBills] = useState(false);
  useEffect(() => {
    let live = true;
    setState({ status: "loading" });
    setAllBills(false);
    loadWordsAndVotes(bioguide)
      .then((entries) => live && setState({ status: "done", entries }))
      .catch(() => live && setState({ status: "error" }));
    return () => { live = false; };
  }, [bioguide]);
  // An aid: the page reads the same without it. A member with no indexed remarks gets no section.
  if (state.status !== "done" || !state.entries.length) return null;
  const { entries } = state;
  const shown = allBills ? entries : entries.slice(0, BILLS_SHOWN);
  return (
    <section className="section words-votes" aria-labelledby="words-votes">
      <h3 id="words-votes">{tr("Their words and their votes", "Sus palabras y sus votos")}</h3>
      <p className="fine">
        {tr("Each bill this member spoke about on the floor in the debate before a recorded vote to pass it (119th Congress on), newest first: when they spoke, with a link to their remarks in the Congressional Record, and their own recorded votes to pass that bill, with dates. The same rule lists remarks for every member; the site does not compare remarks with votes.",
          "Cada proyecto sobre el que este miembro habló en el pleno durante el debate previo a una votación registrada para aprobarlo (desde el 119.º Congreso), del más reciente al más antiguo: cuándo habló, con un enlace a sus palabras en el Registro del Congreso, y sus propios votos registrados para aprobar ese proyecto, con fechas. La misma regla enumera las intervenciones de todos los miembros; el sitio no compara las intervenciones con los votos.")}{" "}
        <Link to="/methods#words-and-votes">{tr("What's included", "Qué se incluye")}</Link>
      </p>
      <ul className="plain wv-bills">{shown.map((e) => <Entry key={e.key} e={e} />)}</ul>
      {entries.length > BILLS_SHOWN && (
        <button type="button" className="link" aria-expanded={allBills} onClick={() => setAllBills(!allBills)}>
          {allBills ? tr("Show fewer bills", "Mostrar menos proyectos") : tr(`Show all ${entries.length} bills`, `Mostrar los ${entries.length} proyectos`)}
        </button>
      )}
    </section>
  );
}
