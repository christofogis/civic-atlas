// /learn: the page shell with the hub's own title and description in its preview tags (no database read).
import { serveWithMeta } from "../lib/seoPage.js";
import { learnMeta } from "../lib/pageMeta.js";

export const onRequest = (context) => serveWithMeta(context, async (url, lang) => learnMeta({ url, lang }));
