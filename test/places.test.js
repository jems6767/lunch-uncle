import { test } from "node:test";
import assert from "node:assert/strict";
import { CT_HUB_2, formatPlaces, placesSearchBody } from "../src/tools.js";

test("placesSearchBody centres the search on CT Hub 2", () => {
  const body = placesSearchBody("chicken rice", true);
  assert.deepEqual(body.locationBias.circle.center, CT_HUB_2);
  assert.equal(body.textQuery, "chicken rice");
  assert.equal(body.openNow, true);
});

test("formatPlaces measures from CT Hub 2, not somewhere else", () => {
  const places = [
    { displayName: { text: "Next door" }, rating: 4.1, location: CT_HUB_2 },
    // Bedok, about 7.4 km away. Must not look walkable.
    { displayName: { text: "Bedok stall" }, location: { latitude: 1.3236, longitude: 103.9273 } },
  ];

  const [nextDoor, bedok] = formatPlaces(places, CT_HUB_2);
  assert.equal(nextDoor.distance_m, 0);
  assert.ok(bedok.distance_m > 7000, `got ${bedok.distance_m}`);
});
