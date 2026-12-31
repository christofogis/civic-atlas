import { test } from "node:test";
import assert from "node:assert/strict";
import { retryFetch } from "../src/lib/retryFetch.js";
const run = async (...replies) => { let n = 0; const r = await retryFetch(async () => { const [s, b] = replies[n++]; return new Response(b, { status: s }); })("x", {}); return [r.status, n]; };
test("a database timeout is retried once; other errors aren't", async () => {
  assert.deepEqual(await run([500, '{"code":"57014"}'], [200, "[]"]), [200, 2]);
  assert.deepEqual(await run([500, '{"code":"57014"}'], [500, '{"code":"57014"}']), [500, 2]);
  assert.deepEqual(await run([500, '{"code":"XX000"}']), [500, 1]);
  assert.deepEqual(await run([200, "[]"]), [200, 1]);
});
