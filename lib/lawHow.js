// How a bill became law, from the record (#90): a veto followed by enactment means Congress overrode
// the veto; "without signature" in the latest action means the 10-day rule; otherwise it was signed.
// The date is became_law_date; the law number may not be assigned yet.
export function lawHow(b) {
  if (!b?.became_law_date) return null;
  if (b.vetoed_date && b.vetoed_date <= b.became_law_date) return "override";
  if (/without (the President'?s )?signature/i.test(String(b.latest_action_text ?? ""))) return "unsigned";
  return "signed";
}

export const LAW_HOW = {
  signed: { en: "signed", es: "firmada el" },
  unsigned: { en: "became law without signature", es: "se convirtió en ley sin firma el" },
  override: { en: "veto overridden", es: "veto anulado el" },
};
