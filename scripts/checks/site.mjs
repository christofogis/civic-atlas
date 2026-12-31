// Opens key pages of the live site in a real browser and checks each shows what it should.
// Run nightly by .github/workflows/site-check.yml; a failure opens a GitHub issue.
//   node scripts/checks/site.mjs [base-url]
import { chromium } from "playwright";
import { PAGES } from "./pages.mjs";

const BASE = process.argv[2] ?? "https://civic-atlas-cub.pages.dev";
// Feeds fetched directly: [path, content-type fragment, text that must appear]
const FEEDS = [
  ["/api/feed/member/P000145", "rss", "<item>"],
  ["/api/feed/bill/119/hr/1", "rss", "Became law"],
  ["/api/calendar/committee/SSFI", "calendar", "BEGIN:VCALENDAR"],
  ["/api/calendar/member/P000145", "calendar", "END:VCALENDAR"],
  ["/manifest.webmanifest", "manifest", "Civic Atlas"],
  ["/sw.js", "javascript", "civic-atlas-v"],
];
const FAILURE_TEXT = /Couldn't load|isn't working right now|not found/i;

const browser = await chromium.launch();
const failures = [];
for (const [path, expected] of PAGES) {
  const page = await browser.newPage();
  const errors = [];
  const badRequests = [], good = new Set();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", async (r) => {
    if (r.ok()) good.add(r.url());
    if (r.status() >= 400 && !r.url().includes("challenges.cloudflare.com")) {
      badRequests.push({ url: r.url(), text: `${r.status()} ${decodeURIComponent(r.url()).slice(0, 220)} ${(await r.text().catch(() => "")).slice(0, 200)}` });
    }
  });
  try {
    // The bot check on the home page keeps polling, so "network idle" never comes there.
    await page.goto(BASE + path, { waitUntil: /^\/(\?|$)/.test(path) ? "load" : "networkidle", timeout: 45_000 });
    await page.waitForFunction(() => !document.body.innerText.includes("Loading…"), null, { timeout: 30_000 }).catch(() => {});
    const text = await page.innerText("body");
    const missing = expected.filter((t) => !text.includes(t));
    if (missing.length) failures.push(`${path}: missing ${missing.map((m) => `"${m}"`).join(", ")}`);
    if (FAILURE_TEXT.test(text)) failures.push(`${path}: shows an error message`);
    if (errors.length) failures.push(`${path}: script error: ${errors[0].slice(0, 200)}`);
    for (const b of badRequests) {
      // Not the site's fault or already recovered: GitHub's per-machine limit (runners share addresses), and a
      // slow first read that the site's own retry then answered. Printed, so a pattern can still be seen.
      const recovered = b.text.includes('"57014"') && good.has(b.url);
      if (recovered || (b.url.startsWith("https://api.github.com/") && /rate limit/i.test(b.text))) console.log(`note ${path}: ${recovered ? "slow first read, answered on retry" : "GitHub rate limit on this machine"}: ${b.text.slice(0, 160)}`);
      else failures.push(`${path}: request failed: ${b.text}`);
    }
    console.log(`${missing.length || errors.length ? "FAIL" : "ok  "} ${path}`);
  } catch (err) {
    failures.push(`${path}: ${err.message.split("\n")[0]}`);
    console.log(`FAIL ${path}`);
  }
  await page.close();
}
await browser.close();
for (const [path, type, must] of FEEDS) {
  try {
    const res = await fetch(BASE + path);
    const body = await res.text();
    const ok = res.ok && (res.headers.get("content-type") ?? "").includes(type) && body.includes(must);
    if (!ok) failures.push(`${path}: HTTP ${res.status}, ${res.headers.get("content-type")}, ${body.slice(0, 120)}`);
    console.log(`${ok ? "ok  " : "FAIL"} ${path}`);
  } catch (err) {
    failures.push(`${path}: ${err.message}`);
  }
}
if (failures.length) {
  console.log(`\n${failures.length} problem(s):\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log("\nall pages ok");
