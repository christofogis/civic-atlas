import { tr } from "./lang.js";
import { date } from "./format.js";
import { congressEnds } from "../../lib/whatNext.js";

// What happens to a bill the President neither signs nor vetoes (#75). Constitution, Art. I, §7; the
// Congressional Research Service, "Bill Presentment and the Pocket Veto at the Conclusion of a Congress"
// (IN11569, Dec 17, 2026): a bill sent up before a Congress ends can still be signed until its 10-day
// deadline, but left unsigned after the final adjournment it does not become law.
export const CRS_POCKET = "https://www.congress.gov/crs-product/IN11569";
export const outlastsCongress = (deadline, congress) => deadline >= congressEnds(congress);
export function ifUnsigned(deadline, congress) {
  return outlastsCongress(deadline, congress)
    ? tr(`This Congress ends at noon on ${date(congressEnds(congress))}, before that deadline. The President can still sign through ${date(deadline)}. A bill left unsigned then doesn't become law (a "pocket veto").`,
      `Este Congreso termina al mediodía del ${date(congressEnds(congress))}, antes de ese plazo. El Presidente aún puede firmar hasta el ${date(deadline)}. Un proyecto sin firmar para entonces no se convierte en ley (un "veto de bolsillo").`)
    : tr("If the President does neither, it becomes law without a signature. The exception: if Congress has adjourned for good by then, it doesn't (a \"pocket veto\").",
      "Si el Presidente no hace ninguna de las dos cosas, se convierte en ley sin firma. La excepción: si para entonces el Congreso levantó sus sesiones definitivamente, no lo hace (un \"veto de bolsillo\").");
}
