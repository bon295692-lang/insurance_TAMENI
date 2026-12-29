import { test } from "node:test";
import assert from "node:assert/strict";
import {
  digitsOnly,
  formatCardNumber,
  luhnCheck,
  validateCardNumber,
  validateExpiryDate,
  validateExpiryMonth,
  validateExpiryYear,
  validateCvv,
} from "../src/lib/payment.ts";

test("digitsOnly strips non-digits", () => {
  assert.equal(digitsOnly("4242-4242 4242_4242"), "4242424242424242");
});

test("formatCardNumber groups digits in blocks of four", () => {
  assert.equal(formatCardNumber("4242424242424242"), "4242 4242 4242 4242");
});

test("luhnCheck accepts valid test numbers and rejects invalid ones", () => {
  assert.equal(luhnCheck("4242424242424242"), true);
  assert.equal(luhnCheck("4242424242424241"), false);
});

test("validateCardNumber enforces required, length, and Luhn", () => {
  assert.equal(validateCardNumber(""), "رقم البطاقة مطلوب");
  assert.equal(validateCardNumber("42424242"), "رقم البطاقة قصير جداً");
  assert.equal(validateCardNumber("12345678901234567890"), "رقم البطاقة طويل جداً");
  assert.equal(validateCardNumber("4242424242424241"), "رقم البطاقة غير صحيح");
  assert.equal(validateCardNumber("4242424242424242"), null);
});

test("expiry validators reject impossible values", () => {
  assert.equal(validateExpiryMonth(""), "الشهر مطلوب");
  assert.equal(validateExpiryMonth("13"), "الشهر غير صحيح");
  assert.equal(validateExpiryYear(""), "السنة مطلوبة");
  assert.equal(validateExpiryYear("20"), "السنة غير صحيحة");
  assert.equal(validateExpiryYear("2029"), null);
});

test("cvv validation enforces 3 or 4 digits", () => {
  assert.equal(validateCvv(""), "رمز الأمان مطلوب");
  assert.equal(validateCvv("12"), "رمز الأمان يجب أن يكون 3 أو 4 أرقام");
  assert.equal(validateCvv("1234"), null);
});

test("validateExpiryDate combines four-digit year and month boundaries", () => {
  assert.equal(validateExpiryDate("12", "2029"), null);
  assert.equal(validateExpiryDate("00", "2029"), "الشهر غير صحيح");
  assert.equal(validateExpiryDate("13", "2029"), "الشهر غير صحيح");
  assert.equal(validateExpiryDate("12", "20"), "السنة غير صحيحة");
  assert.equal(validateExpiryDate("12", "2020"), "البطاقة منتهية الصلاحية");
});
