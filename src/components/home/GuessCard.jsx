import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { tr } from "../../lib/lang.js";
import { QUESTIONS, questionOfTheDay, optionLabels, answerIndex } from "../../lib/guessQuestions.js";

// Home variant B, "Guess first". One question a day from the record, chosen by the date alone
// (lib/guessQuestions.js), asked before the answer is shown. The guess lives in this component's
// state only: it is not sent, stored, scored or counted. The reveal gives the recorded figure, its
// source and a page to learn more; it never says right or wrong.
export default function GuessCard({ index }) {
  const i = Number.isInteger(index) && index >= 0 && index < QUESTIONS.length ? index : questionOfTheDay();
  const Q = QUESTIONS[i];
  const [d, setD] = useState(null);
  const [bad, setBad] = useState(false);
  const [guess, setGuess] = useState(null); // a number (slider) or an option index (choice)
  const [revealed, setRevealed] = useState(false);
  const id = useId();
  useEffect(() => { setD(null); setBad(false); setGuess(null); setRevealed(false); Q.load().then(setD).catch(() => setBad(true)); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  const slider = Q.kind === "slider";
  const mid = (Q.min + Q.max) / 2;
  const shownGuess = slider ? (guess ?? mid) : guess;
  const truth = d ? Q.value(d) : null;
  const labels = slider ? null : optionLabels(Q);
  const right = d && !slider ? answerIndex(Q, truth) : null;

  return (
    <section className="guess" aria-labelledby={`${id}-q`}>
      <h2 id={`${id}-q`} className="guess-q">{d ? Q.q(d) : Q.q0()}</h2>
      {bad && <p className="notice">{tr("Couldn't load the figures for this question.", "No se pudieron cargar las cifras de esta pregunta.")}</p>}
      {!revealed && !bad && (
        <>
          {slider ? (
            <div className="guess-slider">
              <label htmlFor={`${id}-r`} className="guess-readout">
                <span className="visually-hidden">{tr("Your guess: ", "Su estimación: ")}</span>
                <output htmlFor={`${id}-r`}>{Q.show(shownGuess, d)}</output>
              </label>
              <input id={`${id}-r`} type="range" min={Q.min} max={Q.max} step={Q.step} value={shownGuess}
                onChange={(e) => setGuess(Number(e.target.value))}
                aria-valuetext={Q.show(shownGuess, d)} />
              <div className="guess-ends" aria-hidden="true"><span>{Q.show(Q.min, d)}</span><span>{Q.show(Q.max, d)}</span></div>
            </div>
          ) : (
            <div className="guess-choices" role="radiogroup" aria-label={tr("Your guess", "Su estimación")}>
              {(labels ?? []).map((l, k) => (
                <button type="button" key={l} role="radio" aria-checked={guess === k} className={guess === k ? "on" : ""} onClick={() => setGuess(k)}>{l}</button>
              ))}
            </div>
          )}
          <p className="guess-act">
            <button type="button" className="guess-go" disabled={!d || (!slider && guess == null)} onClick={() => { if (slider && guess == null) setGuess(mid); setRevealed(true); }}>
              {tr("Show the record", "Ver el registro")}
            </button>
            <span className="note">{tr("Your guess stays on this device.", "Su estimación se queda en este dispositivo.")}</span>
          </p>
        </>
      )}
      {revealed && d && (
        <div className="guess-answer" aria-live="polite">
          <p className="guess-fig">{slider ? Q.show(truth, d) : labels[right]}</p>
          <p className="guess-you">
            {tr("You guessed ", "Usted estimó ")}<strong>{slider ? Q.show(shownGuess, d) : labels[guess]}</strong>
            {tr(". The record says ", ". El registro dice ")}<strong>{slider ? Q.show(truth, d) : labels[right]}</strong>.
          </p>
          <p>{Q.fact(d)}</p>
          <p className="guess-src">
            {tr("Source: ", "Fuente: ")}<a href={Q.source.href} rel="noopener">{Q.source.label}</a>.{" "}
            <Link to={Q.more.to}>{tr(Q.more.label[0], Q.more.label[1])}</Link>
            {" "}<button type="button" className="link" onClick={() => { setRevealed(false); setGuess(null); }}>{tr("Guess again", "Estimar de nuevo")}</button>
          </p>
        </div>
      )}
      {!revealed && <p className="guess-src fine">{tr("A new question each day, from the record the site already shows.", "Una pregunta nueva cada día, del registro que el sitio ya muestra.")}</p>}
    </section>
  );
}
