import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDateTime, leadStatusClass, leadStatusLabels } from "../src/lib/format.ts";

test("formatDateTime returns a non-empty representation", () => {
  const value = formatDateTime("2026-01-15T10:30:00.000Z");
  assert.equal(typeof value, "string");
  assert.ok(value.length > 0);
  assert.equal(formatDateTime("not-a-date"), "not-a-date");
});

test("leadStatusLabels covers all pipeline statuses", () => {
  for (const key of ["NEW", "REVIEWING", "QUOTED", "CONVERTED", "LOST"]) {
    assert.ok(leadStatusLabels[key]);
  }
});

test("leadStatusClass maps statuses to badge classes", () => {
  assert.match(leadStatusClass("CONVERTED"), /emerald/);
  assert.match(leadStatusClass("REVIEWING"), /amber/);
  assert.match(leadStatusClass("LOST"), /red/);
  assert.match(leadStatusClass("NEW"), /slate/);
});
