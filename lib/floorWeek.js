// House floor items are dated by the Monday of their week (docs.house.gov). A week counts as current
// or ahead through its Friday; after that it's over and must not read as "coming up" (#93: on Sunday
// Dec 27 the Dec 21 schedule still showed as upcoming).
export function floorWeekLive(weekDate, today) {
  if (!weekDate || !today) return false;
  const fri = new Date(`${weekDate}T12:00:00Z`); fri.setUTCDate(fri.getUTCDate() + 4);
  return fri.toISOString().slice(0, 10) >= today;
}
