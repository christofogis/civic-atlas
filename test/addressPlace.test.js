import test from "node:test";
import assert from "node:assert/strict";
import { namesPlace } from "../lib/addressPlace.js";

test("namesPlace: a state or ZIP code counts; a street or city alone doesn't", () => {
  for (const ok of ["1315 10th St, Sacramento, CA 95814", "24 Beacon St, Boston, MA 02133", "10911 Oak St, Los Alamitos CA",
    "Los Alamitos, California", "90720", "1600 Pennsylvania Ave NW, Washington, DC", "100 Main St, Springfield, IL", "Anaheim, ca"])
    assert.equal(namesPlace(ok), true, ok);
  for (const no of ["11292 Pine Street", "Springfield", "123 Main St", "500 Pennsylvania Ave", "12 Oak Ct", "Washington St", "  "])
    assert.equal(namesPlace(no), false, no);
});
