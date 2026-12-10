-- What each clerk prints about an amendment on a roll call, stored verbatim and kept apart because the
-- two chambers print different things:
--   House roll-call XML <amendment-author>: the author and the amendment's designation, as one string
--     ("Grothman of Wisconsin Part A Amendment No. 316"); the House prints no statement of purpose.
--   Senate roll-call XML <amendment_purpose>: the statement of purpose ("In the nature of a substitute.");
--     the Senate prints no author. <amendment_to_amendment_number> and
--     <amendment_to_amendment_to_amendment_number> name the amendment(s) it is offered to.
-- The site shows both under one label, "Amendment details as printed by the clerk", so the chambers read
-- alike. Written by scripts/ingest/votes.mjs (new votes; --amendments re-reads stored amendment votes).
alter table votes
  add column amendment_author  text,
  add column amendment_purpose text,
  add column amendment_to      text;
