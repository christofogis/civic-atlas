// /bill-of-the-week/:congress/:type/:number: the weekly bill's story page, with the bill's own
// preview card (the same one its bill page uses) and a title that says what the page is.
import { serveWithMeta, cachedRow } from "../../../../lib/seoPage.js";
import { matchPage, billStoryMeta } from "../../../../lib/pageMeta.js";

export const onRequest = (context) => serveWithMeta(context, async (url, lang, today) => {
  const page = matchPage(url.pathname);
  if (!page || page.kind !== "billStory") throw new Error("not a story path");
  const row = await cachedRow(context, `bills?congress=eq.${page.congress}&bill_type=eq.${page.type}&number=eq.${page.number}` +
    "&select=congress,bill_type,number,title,short_title,name,introduced_date,latest_action_date,latest_action_text,law_number," +
    "reported_date,passed_house_date,failed_house_date,passed_senate_date,failed_senate_date,presented_date,vetoed_date,became_law_date");
  return row && billStoryMeta(row, { url, lang, today });
});
