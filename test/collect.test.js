import { test } from "node:test";
import assert from "node:assert/strict";
import { collectForUi } from "../src/loop.js";

const empty = () => ({ places: [], weather: null, bus: null, steps: [] });

test("collectForUi gathers places, weather and bus data for the page", () => {
  let turn = empty();
  turn = collectForUi(
    turn,
    "find_lunch_places",
    { query: "laksa" },
    JSON.stringify({ places: [{ name: "A", rating: 4.2, distance_m: 300 }] }),
  );
  turn = collectForUi(
    turn,
    "find_lunch_places",
    { query: "noodles" },
    JSON.stringify({
      places: [
        { name: "A", rating: 4.2, distance_m: 300 },
        { name: "B", rating: null, distance_m: 450 },
      ],
    }),
  );
  turn = collectForUi(
    turn,
    "get_rain_forecast",
    {},
    JSON.stringify({ area: "Kallang", forecast: "Fair", valid_period: "12 pm to 2 pm" }),
  );
  turn = collectForUi(
    turn,
    "get_bus_arrivals",
    { stop_code: "07371" },
    JSON.stringify({ stop_code: "07371", services: [] }),
  );

  assert.deepEqual(turn.places.map((p) => p.name), ["A", "B"]);
  assert.equal(turn.weather.forecast, "Fair");
  assert.equal(turn.bus.stop_code, "07371");
  assert.deepEqual(turn.steps.map((s) => s.tool), [
    "find_lunch_places",
    "find_lunch_places",
    "get_rain_forecast",
    "get_bus_arrivals",
  ]);
});

test("collectForUi records the step but no data when a tool fails", () => {
  const before = empty();
  const after = collectForUi(
    before,
    "get_rain_forecast",
    {},
    JSON.stringify({ error: "Forecast API returned 503" }),
  );

  assert.equal(after.weather, null);
  assert.equal(after.steps.length, 1);
  assert.equal(before.steps.length, 0, "input turn is left unchanged");
});

test("collectForUi ignores a result that is not JSON", () => {
  const after = collectForUi(empty(), "find_lunch_places", { query: "x" }, "not json");
  assert.deepEqual(after.places, []);
  assert.equal(after.steps.length, 1);
});
