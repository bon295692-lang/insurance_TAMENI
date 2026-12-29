import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { API_ENDPOINTS } from "../src/lib/api/protocol.ts";
import {
  ENDPOINT_CONFIDENCE_VALUES,
  ENDPOINT_INTEGRATION_MATRIX,
  getEndpointIntegrationEntry,
} from "../src/lib/api/endpoint-matrix.ts";

const ROOT = path.resolve(import.meta.dirname, "../../..");

test("endpoint integration matrix covers every declared API endpoint exactly once", () => {
  const declaredKeys = Object.keys(API_ENDPOINTS);
  const entryKeys = ENDPOINT_INTEGRATION_MATRIX.map((entry) => entry.key);
  assert.equal(new Set(entryKeys).size, entryKeys.length);
  assert.deepEqual([...entryKeys].sort(), [...declaredKeys].sort());
  for (const key of declaredKeys) {
    const entry = getEndpointIntegrationEntry(key);
    assert.ok(entry, `missing matrix entry for ${key}`);
    assert.equal(entry.path, API_ENDPOINTS[key]);
    assert.ok(entry.method.length > 0);
  }
});

test("endpoint integration matrix uses only audited confidence labels and never claims live success", () => {
  for (const entry of ENDPOINT_INTEGRATION_MATRIX) {
    for (const field of ["auditConfidence", "requestConfidence", "responseConfidence", "liveResponseConfidence"]) {
      assert.equal(
        ENDPOINT_CONFIDENCE_VALUES.includes(entry[field]),
        true,
        `${entry.key}.${field} has invalid confidence '${entry[field]}'`,
      );
    }
    assert.equal(entry.liveResponseConfidence, "unverified", `${entry.key} live responses are unobserved`);
    assert.ok(entry.confidenceDetail.length > 20);
    assert.ok(entry.implementation.length > 0);
    assert.ok(entry.tests.length > 0);
  }
});

test("endpoint integration matrix links every implementation and test path to existing files", () => {
  for (const entry of ENDPOINT_INTEGRATION_MATRIX) {
    for (const file of [...entry.implementation, ...entry.tests]) {
      const absolute = path.join(ROOT, file);
      assert.equal(fs.existsSync(absolute), true, `${entry.key} path does not exist: ${file}`);
    }
  }
});

test("confirmed confidence rows are limited to directly observed request/edge behavior", () => {
  const confirmed = ENDPOINT_INTEGRATION_MATRIX.filter((entry) => entry.auditConfidence === "confirmed");
  assert.deepEqual(confirmed.map((entry) => entry.key).sort(), ["breinit", "userInit"]);
  for (const entry of confirmed) {
    assert.equal(entry.requestConfidence, "confirmed");
    assert.equal(entry.responseConfidence, "inferred");
    assert.equal(entry.liveResponseConfidence, "unverified");
  }
  const inferred = ENDPOINT_INTEGRATION_MATRIX.filter((entry) => entry.auditConfidence === "inferred");
  assert.deepEqual(
    inferred.map((entry) => entry.key).sort(),
    ["captcha", "chatEnabled", "health", "iam", "socketIo", "vehicleCreateRequest"],
  );
});
