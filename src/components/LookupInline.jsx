import { useState } from "react";
import { tr } from "../lib/lang.js";
import AddressLookup from "./AddressLookup.jsx";

// "Look up your address" anywhere on the site: opens the address box right here instead of sending the
// visitor to the home page (Chris, Dec 17, 2026). After a lookup the page reloads, so everything on it that
// reads the saved districts fills in. `open` shows the box at once (pages that need an address to show
// anything). onDone replaces the reload (e.g. a page whose districts are in its link). Use inside a block element (div), not a <p>, since the box is a form.
export default function LookupInline({ label, open: startOpen = false, id, onDone }) {
  const [open, setOpen] = useState(startOpen);
  const [boxId] = useState(() => id ?? `lookup-${Math.random().toString(36).slice(2, 8)}`);
  const reload = () => (onDone ? onDone() : window.location.reload());
  if (open) return <div className="lookup-inline"><AddressLookup id={boxId} onResult={reload} /></div>;
  return (
    <button type="button" className="link" onClick={() => { setOpen(true); requestAnimationFrame(() => document.getElementById(boxId)?.focus()); }}>
      {label ?? tr("Look up your address", "Busque su dirección")}
    </button>
  );
}
