import { Link } from "react-router-dom";

// Labeled counts as bars, each a link to the records it counts. The longest bar is the largest count.
// rows: [{ key, name, value, to, on }]. Used by the Congress page and the topic pages.
const N = (n) => Number(n).toLocaleString();
export default function CountBars({ rows, label }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="rp-bars cg-bars" aria-label={label}>
      {rows.map((r) => {
        const inner = <><span className="rp-name">{r.name}</span><span className="rp-track"><span className="rp-fill" style={{ width: `${Math.max((100 * r.value) / max, r.value ? 1 : 0)}%`, background: "var(--chart-1)" }} /></span><span className="rp-num">{N(r.value)}</span><span className="rp-go" aria-hidden="true">›</span></>;
        return <li key={r.key}><Link className={`rp-bar${r.on ? " on" : ""}`} to={r.to} preventScrollReset aria-current={r.on || undefined}>{inner}</Link></li>;
      })}
    </ul>
  );
}
