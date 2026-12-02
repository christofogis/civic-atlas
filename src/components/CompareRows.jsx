import { tr } from "../lib/lang.js";

// Figures beside the chamber median, as aligned rows: what is measured, the member's figure with its
// counts, a bar with the median marked, and the median. Same rows for every member; a figure that
// can't be calculated says why in the same place. Used for votes and bills on member pages.
// Plain blocks, not a table: each cell carries its own hidden label, so a row reads whole aloud and
// stacks on a phone without a scrolling table.
export function CompareRows({ children }) {
  return (
    <div className="cmp">
      <div className="cmp-row cmp-headrow" aria-hidden="true">
        <span />
        <span>{tr("This member", "Este miembro")}</span>
        <span />
        <span>{tr("Chamber median", "Mediana de la cámara")}</span>
      </div>
      {children}
    </div>
  );
}

// A group heading inside the rows ("119th Congress, Senate").
export const CompareGroup = ({ children }) => <h4 className="cmp-group">{children}</h4>;

const pctText = (x) => `${(Math.round(x * 1000) / 10).toFixed(1)}%`;
const clamp = (x) => `${Math.max(0, Math.min(100, x * 100))}%`;

// value and median are fractions (0–1). `counts` is "1,234 of 1,293"; `missing` replaces the figure
// when it isn't calculated; `after` goes under the row (a link to the votes behind it).
export function CompareRow({ label, value, counts, median, missing, after }) {
  return (
    <div className={`cmp-row${missing ? " cmp-row-missing" : ""}`}>
      <span className="cmp-label">{label}</span>
      {missing ? (
        <span className="cmp-missing">{missing}</span>
      ) : (
        <>
          <span className="cmp-value"><span className="visually-hidden">{tr("This member", "Este miembro")}: </span><strong>{pctText(value)}</strong>{counts && <small>{counts}</small>}</span>
          <span className="cmp-bar" aria-hidden="true">
            <span className="cmp-track"><span className="cmp-fill" style={{ width: clamp(value) }} />{median != null && <span className="cmp-mark" style={{ left: clamp(median) }} />}</span>
          </span>
          <span className="cmp-median"><span className="cmp-median-label">{tr("Chamber median", "Mediana de la cámara")} </span>{median != null ? pctText(median) : "—"}</span>
        </>
      )}
      {after && <span className="cmp-after">{after}</span>}
    </div>
  );
}
