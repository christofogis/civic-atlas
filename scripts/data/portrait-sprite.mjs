// Builds one sprite of every serving member's official portrait, so the home-page mosaic (?v=c) is a
// single image request instead of 535.
//
//   node scripts/data/portrait-sprite.mjs
//
// Reads the public member list (publishable key, no secret) and the portraits at unitedstates/images
// (225x275), shrinks each to 54x66 (cropped from the top, so faces stay in), and tiles them in
// alphabetical order by last name. Needs ImageMagick (`convert`, `montage`). Writes
// public/img/portraits.webp (jpg when this ImageMagick has no WebP) and public/data/portraits.json
// (file, tile size, columns, and the bioguide IDs in tile order). A member with no portrait gets no
// tile and is listed under "missing"; the page draws an initials tile. Re-run when membership changes (Jan 3).
import { mkdirSync, mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PostgrestClient } from "@supabase/postgrest-js";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "../../src/lib/config.js";

const W = 54, H = 66, COLS = 24;
const db = new PostgrestClient(`${SUPABASE_URL}/rest/v1`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } });
const { data: members, error } = await db.from("member_directory").select("bioguide_id,last_name,name").eq("serving", true).limit(1000);
if (error) throw error;
members.sort((a, z) => (a.last_name ?? "").localeCompare(z.last_name ?? "") || a.name.localeCompare(z.name));

const dir = mkdtempSync(join(tmpdir(), "portraits-"));
const got = [];
let next = 0;
async function worker() {
  while (next < members.length) {
    const m = members[next++];
    const res = await fetch(`https://unitedstates.github.io/images/congress/225x275/${m.bioguide_id}.jpg`);
    if (!res.ok) continue;
    const file = join(dir, `${m.bioguide_id}.jpg`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    execFileSync("convert", [file, "-resize", `${W}x${H}^`, "-gravity", "north", "-extent", `${W}x${H}`, file]);
    got.push(m.bioguide_id);
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
const ids = members.map((m) => m.bioguide_id).filter((id) => got.includes(id));
// Every serving member is treated the same: a portrait if the project has one, otherwise an initials tile.
// The members without one are recorded, so it's visible who they are and nobody is dropped silently.
const missing = members.filter((m) => !got.includes(m.bioguide_id)).map((m) => m.bioguide_id);
// A blocked or failed download would otherwise look like "most members have no photo".
if (ids.length < members.length * 0.9) throw new Error(`only ${ids.length} of ${members.length} portraits downloaded; not writing a sprite`);

const webp = execFileSync("convert", ["-list", "format"]).toString().split("\n").some((l) => /^\s*WEBP\b.*rw/.test(l));
const ext = webp ? "webp" : "jpg";
mkdirSync(new URL("../../public/img/", import.meta.url), { recursive: true });
const out = new URL(`../../public/img/portraits.${ext}`, import.meta.url).pathname;
execFileSync("montage", [...ids.map((id) => join(dir, `${id}.jpg`)), "-tile", `${COLS}x`, "-geometry", `${W}x${H}+0+0`, "-background", "#e6e9ec", "-quality", "55", out]);
writeFileSync(new URL("../../public/data/portraits.json", import.meta.url), JSON.stringify({ file: `/img/portraits.${ext}`, w: W, h: H, cols: COLS, rows: Math.ceil(ids.length / COLS), built: new Date().toISOString().slice(0, 10), ids, missing, members: members.length }));
console.log(`${ids.length} of ${members.length} serving members have a portrait; wrote portraits.${ext}`);
