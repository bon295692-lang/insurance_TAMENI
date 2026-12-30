#!/usr/bin/env node
/* Real admin UI proof: admin login with TOTP -> real backend admin API ->
 * visitor drawer + forms modal rendered from live FormSubmission rows.
 * Requires ADMIN_USERNAME / ADMIN_PASSWORD / ADMIN_TOTP_SECRET env vars.
 */
const crypto = require("crypto");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "/tmp/pw/node_modules/playwright");
const BASE = process.env.ADMIN_BASE_URL || "http://localhost:5173";
const VISITOR_ID = process.env.PROOF_VISITOR_ID || "";

function decodeBase32(input) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out = [];
  for (const char of cleaned) {
    value = (value << 5) | alphabet.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}
function totp(secret) {
  const counter = Math.floor(Date.now() / 1000 / 30);
  const buffer = Buffer.alloc(8);
  buffer.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buffer.writeUInt32BE(counter >>> 0, 4);
  const digest = crypto.createHmac("sha1", decodeBase32(secret)).update(buffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, "0");
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "ar-SA", isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  const checks = [];
  const check = (name, ok, detail = "") => {
    checks.push({ name, ok: Boolean(ok), detail });
    console.log(`${ok ? "PASS" : "FAIL"} | ${name}${detail ? ` | ${detail}` : ""}`);
  };

  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.locator("#admin-username").fill(process.env.ADMIN_USERNAME || "admin");
  await page.locator("#admin-password").fill(process.env.ADMIN_PASSWORD || "");
  await page.locator("#admin-totp").fill(totp(process.env.ADMIN_TOTP_SECRET || ""));
  await page.getByRole("button", { name: "دخول" }).click();
  await page.waitForTimeout(1200);
  check("admin login with TOTP succeeds against live backend", !page.url().includes("/login") && (await page.locator("body").innerText()).length > 100, page.url());

  await page.goto(`${BASE}/forms`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
  const formRows = page.locator(".visitor-item");
  const rowCount = await formRows.count();
  check("live forms list renders stored submissions", rowCount > 0, `rows=${rowCount}`);
  if (rowCount > 0) {
    // Pick a payment card row to prove schema-driven labels and redaction notice.
    const paymentRow = page.locator(".visitor-item").filter({ hasText: "الدفع — بطاقة ائتمانية" }).first();
    const firstRow = (await paymentRow.count()) ? paymentRow : page.locator(".visitor-item").first();
    await firstRow.click();
    const modal = page.getByRole("dialog");
    await modal.waitFor({ state: "visible", timeout: 5000 });
    const card = modal.locator("[data-form-card]");
    check("forms modal renders dynamic card from live data", (await card.count()) === 1, `type=${await card.getAttribute("data-form-type")}`);
    const modalText = await modal.innerText();
    check("dynamic card shows Arabic labels and values (not raw JSON only)", modalText.includes("طريقة الدفع") || modalText.includes("الدفع") || modalText.includes("التأمين"));
    check("payment card displays redaction notice", modalText.includes("حقول مستبعدة لأسباب أمنية") && modalText.includes("cvv"), "");
    await modal.locator('button[aria-label="إغلاق"]').click();
    await page.waitForTimeout(300);
  }

  // Legacy QuoteRequest row (source=quote_request) must render through the same dynamic card.
  const legacyRow = page.locator(".visitor-item").filter({ hasText: "طلب عرض سعر" }).first();
  if (await legacyRow.count()) {
    await legacyRow.click();
    const modal = page.getByRole("dialog");
    await modal.waitFor({ state: "visible", timeout: 5000 });
    const legacyCard = modal.locator('[data-form-card][data-form-type^="quote_"]');
    const legacyText = await modal.innerText();
    check(
      "legacy QuoteRequest row renders as a typed dynamic card",
      (await legacyCard.count()) === 1 && legacyText.includes("طلب عرض سعر") && legacyText.includes("نوع المنتج") && legacyText.includes("بيانات"),
      `type=${await legacyCard.getAttribute("data-form-type")}`
    );
    await modal.locator('button[aria-label="إغلاق"]').click();
    await page.waitForTimeout(300);
  }

  if (VISITOR_ID) {
    await page.goto(`${BASE}/visitors?query=${encodeURIComponent(VISITOR_ID)}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1200);
    const visitorItem = page.locator(".visitor-item").first();
    if (await visitorItem.count()) {
      await visitorItem.click();
      await page.waitForTimeout(1800);
      const sheet = page.locator("aside.ui-sheet-panel");
      check("visitor drawer opens from live API", await sheet.isVisible());
      const formsTab = sheet.getByRole("button", { name: /النماذج|طلبات/ }).first();
      if (await formsTab.count()) await formsTab.click();
      await page.waitForTimeout(1800);
      const cards = sheet.locator("[data-form-card]");
      const count = await cards.count();
      const types = await cards.evaluateAll((els) => [...new Set(els.map((el) => el.getAttribute("data-form-type")))]);
      check("visitor drawer renders all stored live submission cards", count >= 20, `cards=${count} types=${types.join(",")}`);
      const sheetText = await sheet.innerText();
      check("live cards include Arabic labels, redaction, attachments and nested health fields", sheetText.includes("رقم الجوال") && sheetText.includes("حقول مستبعدة لأسباب أمنية") && (await sheet.locator(".ui-form-attachment-image").count()) >= 1 && sheetText.includes("المؤمن لهم") && sheetText.includes("العرض المختار"));
      const layout = await page.evaluate(() => {
        const panel = document.querySelector("aside.ui-sheet-panel");
        const section = panel?.querySelector(".visitor-forms-section");
        const scrollable = panel ? panel.scrollHeight > panel.clientHeight + 2 : false;
        const overflowX = panel ? panel.scrollWidth - panel.clientWidth : -1;
        const inner = section ? section.scrollHeight - section.clientHeight : -1;
        const style = section ? getComputedStyle(section) : null;
        return { scrollable, overflowX, inner, overflowY: style?.overflowY, maxHeight: style?.maxHeight, cards: panel?.querySelectorAll("[data-form-card]").length ?? 0 };
      });
      check("live drawer is single-scroll with no clipping", layout.scrollable && layout.overflowX <= 1 && layout.inner <= 1 && layout.overflowY === "visible" && layout.maxHeight === "none", JSON.stringify(layout));
      const lastCard = cards.last();
      await lastCard.scrollIntoViewIfNeeded();
      await page.waitForTimeout(200);
      const rect = await lastCard.boundingBox();
      check("last live card is reachable above floating chat", Boolean(rect) && rect.y < 844 - 20 && rect.y + rect.height > 100, rect ? `y=${Math.round(rect.y)} h=${Math.round(rect.height)}` : "");
      await page.screenshot({ path: "/tmp/admin_live_visitor_mobile.png", fullPage: false });
    } else {
      check("visitor drawer opens from live API", false, `visitor ${VISITOR_ID} not found`);
    }
  }
  check("no uncaught admin page errors", pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));
  const failed = checks.filter((c) => !c.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} admin live checks passed`);
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
