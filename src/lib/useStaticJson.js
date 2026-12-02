import { useEffect, useState } from "react";

// A small JSON file from public/data, fetched once per page load and shared by every component that
// asks for it. Missing or unreadable: null, and the caller shows the figure without a comparison.
const files = new Map();
export function useStaticJson(url) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let live = true;
    if (!files.has(url)) files.set(url, fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null));
    files.get(url).then((d) => live && setData(d));
    return () => { live = false; };
  }, [url]);
  return data;
}
