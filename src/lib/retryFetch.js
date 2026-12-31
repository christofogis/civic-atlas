// One more try when the database cancels a read at its 3-second limit (Postgres 57014): the first read of
// something not in memory can be slow, and the same read right after is usually quick. Only that error, only
// once; anything else is passed on as it came.
export const retryFetch = (base = fetch) => async (input, init) => {
  const res = await base(input, init);
  if (res.status !== 500 || init?.signal?.aborted) return res;
  const body = await res.clone().text().catch(() => "");
  return body.includes('"57014"') ? base(input, init) : res;
};
