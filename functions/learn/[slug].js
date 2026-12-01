// /learn/:slug: one explainer's title and description in the preview tags (no database read); an
// unknown slug gets a 404 status with the page shell, which shows "not found".
import { serveWithMeta } from "../../lib/seoPage.js";
import { learnMeta } from "../../lib/pageMeta.js";

export const onRequest = (context) => serveWithMeta(context, async (url, lang) => learnMeta({ url, lang, slug: context.params.slug }));
