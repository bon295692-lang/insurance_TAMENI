import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  BANK_CARD_THEMES,
  CARD_BRAND_ASSETS,
  cardLevelFor,
  cardThemeBackground,
  detectCardBrand,
  formatCardPreviewCvv,
  formatCardPreviewExpiry,
  formatCardPreviewNumber,
  getCardTheme,
  lookupIssuer,
  maskCardPreviewNumber,
  normalizeBankName
} from "../src/lib/card-design.ts";

test("detects reference card brands using the full MADA BIN list", () => {
  assert.equal(detectCardBrand("4030240000000000"), "MADA");
  assert.equal(detectCardBrand("4111111111111111"), "VISA");
  assert.equal(detectCardBrand("5555555555554444"), "MASTERCARD");
  assert.equal(detectCardBrand("2221000000000009"), "MASTERCARD");
  assert.equal(detectCardBrand(""), "");
});

test("resolves reference dashboard bank themes by English and Arabic issuer names", () => {
  assert.equal(normalizeBankName("Al Rajhi Banking & Investment Corp."), "AL RAJHI BANKING INVESTMENT CORP");
  assert.equal(getCardTheme("al rajhi bank")?.id, "al-rajhi");
  assert.equal(getCardTheme("مصرف الراجحي")?.id, "al-rajhi");
  assert.equal(getCardTheme("مصرف الإنماء")?.id, "alinma");
  assert.equal(getCardTheme("SNB")?.id, "snb");
  assert.equal(getCardTheme("D360 BANK")?.id, "d360");
  assert.equal(cardThemeBackground(BANK_CARD_THEMES["AL RAJHI BANKING AND INVESTMENT CORP."]), "linear-gradient(135deg, #f0f3fc, #e3e9f7)");
  assert.equal(cardThemeBackground(null), "#20B2AA");
});

test("lookupIssuer maps local BIN rules to dashboard issuer names", () => {
  assert.deepEqual(lookupIssuer("4588123456789012"), {
    bankName: "AL RAJHI BANKING AND INVESTMENT CORP.",
    bankImage: "/assets/bks/rajhi.png"
  });
  assert.equal(lookupIssuer("4061000000000000").bankName, "THE SAUDI NATIONAL BANK");
  assert.equal(lookupIssuer("5270170045241240").bankName, "البنك المصدر للبطاقة");
});

test("formats preview card fields with reference placeholders", () => {
  assert.equal(formatCardPreviewNumber("4111111111111234"), "4111 1111 1111 1234");
  assert.equal(formatCardPreviewNumber(""), "•••• •••• •••• ••••");
  assert.equal(maskCardPreviewNumber("4242"), "•••• •••• •••• 4242");
  assert.equal(formatCardPreviewExpiry("05", "2033"), "05/2033");
  assert.equal(formatCardPreviewExpiry("", ""), "--/----");
  assert.equal(formatCardPreviewCvv("123"), "123");
  assert.equal(formatCardPreviewCvv(""), "•••");
  assert.equal(cardLevelFor("VISA"), "VISA SECURE");
  assert.equal(cardLevelFor("MASTERCARD"), "MASTERCARD");
});

test("all referenced card brand and bank theme assets exist in client public assets", () => {
  for (const asset of [
    ...Object.values(CARD_BRAND_ASSETS),
    ...Object.values(BANK_CARD_THEMES)
      .map((theme) => theme.image)
      .filter(Boolean)
  ]) {
    const diskPath = resolve("public", asset.replace(/^\//, ""));
    assert.equal(existsSync(diskPath), true, `missing asset ${asset}`);
  }
});
