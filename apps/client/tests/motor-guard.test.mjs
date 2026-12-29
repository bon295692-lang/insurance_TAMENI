import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidMotorAppData } from "../src/lib/app-data.ts";

const base = {
  firstInsuranceFormCompleted: true,
  trackingData: { step: "insurance_form_submitted" },
};

test("motor guard accepts the first-form submitted state", () => {
  assert.equal(isValidMotorAppData(base), true);
});

test("motor guard accepts the details-submitted state", () => {
  assert.equal(
    isValidMotorAppData({
      ...base,
      trackingData: { step: "insurance_details_submitted" },
    }),
    true,
  );
});

test("motor guard rejects incomplete or unknown states", () => {
  assert.equal(isValidMotorAppData(null), false);
  assert.equal(isValidMotorAppData({ ...base, firstInsuranceFormCompleted: false }), false);
  assert.equal(isValidMotorAppData({ ...base, trackingData: { step: "draft" } }), false);
});
