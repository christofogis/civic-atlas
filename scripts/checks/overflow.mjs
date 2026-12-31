// Layout overflow scan: loads each page at several widths, opens every folded section (that's where
// wide content hides), and reports anything that runs past the right edge of the screen or gets cut
// off by the card it sits in. Content inside its own sideways-scrolling box is allowed (that's on
// purpose, e.g. wide tables with a scroll hint). Prints one OVERFLOW line per problem and a summary;
// exits 1 when any page overflows, so it can run as a check.
//   node scripts/checks/overflow.mjs [base-url] [path,path,...] [width,width,...]
import { chromium } from "playwright";

const BASE = process.argv[2] || "https://civic-atlas-cub.pages.dev";
const DEFAULT_PATHS = [
  "/", "/members", "/member/S001150", "/member/T000491", "/member/S001150/votes", "/member/S001150/bill/119/hr/1",
  "/bills", "/bill/119/hr/2347", "/votes", "/vote/senate/119/1/100", "/vote/house/119/1/17",
  "/week", "/your-week", "/bill-of-the-week", "/committees", "/hearings", "/leadership", "/new-congress", "/new-congress?list=house-Democrat", "/nominations",
  "/topics", "/issues", "/compare", "/approval", "/map",
  "/money", "/money/compare?committee=SSBK&congress=119&employer=anthropic", "/trades",
  "/court", "/elections", "/on-the-ballot", "/my-ballot", "/measures", "/first-time-voter", "/local/ca-orange",
  "/learn", "/who-does-what", "/government", "/constitution", "/electoral-college", "/budget", "/glossary", "/quiz", "/story",
  "/methods", "/corrections", "/status",
];
const PATHS = process.argv[3] ? process.argv[3].split(",").map((s) => s.trim()).filter(Boolean) : DEFAULT_PATHS;
const WIDTHS = (process.argv[4] || "390,768,834,1024,1280,1440").split(",").map(Number);

const browser = await chromium.launch();
let problems = 0;
for (const width of WIDTHS) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  await page.goto(BASE);
  await page.evaluate(() => {
    localStorage.setItem("civic-atlas:my-reps", JSON.stringify({ c: 119, ids: ["P000145", "S001150", "T000491"] }));
    localStorage.setItem("civic-atlas:my-districts", "st=CA&cg=119&cd=45&su=36&sl=70&bo=4&co=ca-orange&sd=1&pl=Los+Alamitos&pt=c&cc=1");
  });
  for (const path of PATHS) {
    try {
      await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 });
    } catch { await page.waitForTimeout(3000); }
    await page.waitForFunction(() => !/Loading|Cargando/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => {});
    // Open every folded section on the page (not the menu), then let lazy sections load.
    await page.evaluate(() => { for (const d of document.querySelectorAll("main details:not([open])")) d.open = true; });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1200);
    const found = await page.evaluate((w) => {
      const out = [];
      const name = (el) => `${el.tagName.toLowerCase()}${typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 3).join(".") : ""}`;
      const sw = document.documentElement.scrollWidth;
      for (const el of document.body.querySelectorAll("*")) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const cs = getComputedStyle(el);
        if (cs.position === "absolute" && r.width <= 2) continue;       // visually-hidden helpers
        // Walk up: allowed if inside a scrolling box; a problem if past the screen edge, or past the
        // edge of an ancestor that hides overflow (content cut off).
        let p = el.parentElement, verdict = null;
        while (p && p !== document.body) {
          const o = getComputedStyle(p).overflowX;
          if (o === "auto" || o === "scroll") { verdict = "ok"; break; }
          if (o === "hidden" || o === "clip") {
            const pr = p.getBoundingClientRect();
            if (r.right > pr.right + 2 && r.left < pr.right) verdict = `cut off by ${name(p)} (${Math.round(r.right - pr.right)}px)`;
            else verdict = "ok";
            break;
          }
          p = p.parentElement;
        }
        if (verdict === "ok") continue;
        if (!verdict && r.right > w + 1) verdict = `past the screen edge (${Math.round(r.right - w)}px)`;
        if (!verdict) continue;
        // Report the outermost offender only: skip if the parent was already reported.
        if (out.some((x) => x.el.contains(el))) continue;
        out.push({ el, text: `${name(el)} ${verdict} "${(el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 60)}"` });
        if (out.length >= 6) break;
      }
      return { sw, items: out.map((x) => x.text) };
    }, width);
    if (found.items.length || found.sw > width) {
      problems++;
      console.log(`OVERFLOW ${path} @${width} (page width ${found.sw}) :: ${found.items.join(" | ")}`);
    }
  }
  await page.close();
}
await browser.close();
console.log(`overflow scan: ${problems} page/width combinations with problems (${PATHS.length} pages x ${WIDTHS.length} widths)`);
process.exit(problems ? 1 : 0);
