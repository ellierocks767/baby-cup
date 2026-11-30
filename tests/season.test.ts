import assert from "node:assert/strict";
import { test } from "node:test";
import { placementPoints, standings } from "../lib/season";

test("placement points follow the published tiers", () => {
  assert.equal(placementPoints(1), 100);
  assert.equal(placementPoints(4), 50);
  assert.equal(placementPoints(8), 35);
  assert.equal(placementPoints(9), 20);
  assert.equal(placementPoints(16), 20);
  assert.equal(placementPoints(17), 0);
});

test("standings count the best three finishes and drop a zero score", () => {
  const rows = standings([
    [
      { id: "ada", name: "Ada", placement: 1 },
      { id: "bea", name: "Bea", placement: 2 },
      { id: "cam", name: "Cam", placement: 17 },
    ],
    [
      { id: "ada", name: "Ada", placement: 1 },
      { id: "bea", name: "Bea", placement: 1 },
    ],
    [
      { id: "ada", name: "Ada", placement: 4 },
      { id: "bea", name: "Bea", placement: 2 },
    ],
    [{ id: "bea", name: "Bea", placement: 2 }],
  ]);
  assert.deepEqual(rows.map((row) => [row.name, row.points, row.rank]), [
    ["Ada", 250, 1],
    ["Bea", 250, 2],
  ]);
  assert.deepEqual(rows[0].best, [1, 1, 4]);
});
