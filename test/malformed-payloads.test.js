import { test } from "node:test";
import assert from "node:assert/strict";
import { CT_HUB_2, formatForecast, formatPlaces } from "../src/tools.js";

test("formatPlaces keeps a place with no location, without a distance", () => {
  const places = [
    { displayName: { text: "No pin" }, rating: 4 },
    { displayName: { text: "Half pin" }, location: { latitude: 1.31 } },
  ];

  assert.deepEqual(formatPlaces(places, CT_HUB_2), [
    { name: "No pin", rating: 4, distance_m: null },
    { name: "Half pin", rating: null, distance_m: null },
  ]);
});

test("formatForecast reports Unknown when an item has no forecasts list", () => {
  const payload = { data: { items: [{ valid_period: { text: "12 pm to 2 pm" } }] } };

  assert.deepEqual(formatForecast(payload, "Kallang"), {
    area: "Kallang",
    forecast: "Unknown",
    valid_period: "12 pm to 2 pm",
  });
});
