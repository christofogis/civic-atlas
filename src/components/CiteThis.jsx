import { useState } from "react";
import { tr } from "../lib/lang.js";
import { citeText } from "../lib/cite.js";

// "Cite this page": copies "Title. Civic Atlas, <URL>, data as of <date>." for a member, bill or vote
// page. `title` is the page's own name, `path` its address (the canonical path, without filters or
// the language switch), `asOf` the time the data behind it was last refreshed (see lib/cite.js).
// If the browser won't copy, the line is shown to select by hand. No third-party service is involved.
export default function CiteThis({ title, path, asOf }) {
  const [state, setState] = useState("idle");   // idle | copied | manual
  const line = citeText({ title, url: `${window.location.origin}${path ?? window.location.pathname}`, asOf });
  async function copy() {
    try {
      await navigator.clipboard.writeText(line);
      setState("copied");
      setTimeout(() => setState("idle"), 3000);
    } catch { setState("manual"); }
  }
  return (
    <div className="cite-this fine">
      <button type="button" className="link fine" onClick={copy}>{tr("Cite this page", "Citar esta página")}</button>
      <span className="visually-hidden" aria-live="polite">{state === "copied" ? tr("Citation copied", "Cita copiada") : ""}</span>
      {state === "copied" && <span aria-hidden="true"> · {tr("Copied", "Copiado")}</span>}
      {state === "manual" && (
        <input type="text" readOnly className="cite-line" value={line} aria-label={tr("Citation", "Cita")} onFocus={(e) => e.target.select()} />
      )}
    </div>
  );
}
