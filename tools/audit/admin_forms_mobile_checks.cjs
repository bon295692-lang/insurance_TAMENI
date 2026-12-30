/* Mobile/desktop drawer regression checks for dynamic form cards (Stage 4).
 * Uses mocked admin API; run with Playwright installed (see README/dev notes).
 */
const { chromium } = require("/tmp/pw/node_modules/playwright");
const BASE = process.env.ADMIN_URL || "http://127.0.0.1:5173";
const now = new Date().toISOString();
const longArabic = "هذا نص عربي طويل جدًا لاختبار التفاف النص داخل بطاقة النموذج على شاشة الجوال دون أي تمرير أفقي أو قص للحقول أو القيم، ويشمل مسافات وكلمات متعددة لضمان ظهور كامل المحتوى.";
const longLatin = "LONG_UNBROKEN_REFERENCE_VALUE_ABCDEFGHIJKLMNOPQRSTUVWXYZ_0123456789_ABCDEFGHIJKLMNOPQRSTUVWXYZ_0123456789";
const forms = [
  {
    id: "f-booking",
    visitorId: "v1",
    formType: "booking",
    title: "نموذج الحجز",
    step: "insurance_details_submitted",
    productType: "motor",
    status: "submitted",
    source: "form_submission",
    createdAt: now,
    redactedFields: [],
    formData: {
      documentOwnerName: "أحمد العتيبي",
      phoneNumber: "0551234510",
      serialNumber: longLatin,
      TypeOfInsuranceContract: "thirdparty",
      CarMakeModel: "تويوتا كامري",
      notes: longArabic,
      futureField: "قيمة مستقبلية محفوظة",
      trackingData: { step: "insurance_details_submitted", timestamp: now }
    },
    visitor: { id: "v1", city: "الرياض", country: "SA", device: "iPhone", status: "active" },
    applications: [],
    offersCount: 0
  },
  {
    id: "f-payment",
    visitorId: "v1",
    formType: "payment",
    title: "الدفع",
    step: "bank_transfer",
    productType: "motor",
    status: "submitted",
    source: "form_submission",
    createdAt: now,
    redactedFields: ["cardNumber", "cvv"],
    formData: {
      paymentMethod: "bank_transfer",
      amount: 350,
      currency: "SAR",
      orderType: "motor",
      receipt: {
        fileName: "receipt.png",
        dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=",
        size: 1024
      }
    },
    visitor: { id: "v1", city: "الرياض", country: "SA", device: "iPhone", status: "active" },
    applications: [],
    offersCount: 0
  },
  {
    id: "f-health",
    visitorId: "v1",
    formType: "health_care",
    title: "التأمين الطبي",
    step: "healthcare step3",
    productType: "health",
    status: "submitted",
    source: "form_submission",
    createdAt: now,
    redactedFields: [],
    formData: {
      UID: "1012345678",
      documentOwnerName: "سارة",
      members: [
        {
          fullName: "سارة",
          idNumber: "1012345678",
          mobileNumber: "0551234510",
          memberType: "employee",
          isMain: true,
          birthDate: "01-1990",
          insuranceClass: "أ",
          isMarried: false
        }
      ],
      declarations: { "1012345678": { q1: false, q2: true, q3: false, saved: true } },
      step: "healthcare step3"
    },
    visitor: { id: "v1", city: "الرياض", country: "SA", device: "iPhone", status: "active" },
    applications: [],
    offersCount: 0
  },
  {
    id: "f-legacy",
    visitorId: "v1",
    formType: "motor",
    title: "تأمين المركبات",
    step: "",
    productType: "motor",
    status: "submitted",
    source: "quote_request",
    createdAt: now,
    redactedFields: [],
    formData: {
      fullName: "ليجاسي",
      phone: "0551234510",
      city: "جدة",
      consent: true,
      vehicle: { make: "تويوتا", model: "كامري", year: 2022, usage: "private" }
    },
    visitor: { id: "v1", city: "الرياض", country: "SA", device: "iPhone", status: "active" },
    applications: [],
    offersCount: 0
  }
];
const visitor = {
  id: "v1", createdAt: now, lastSeenAt: now, ipHash: "abc", country: "SA", city: "الرياض", device: "iPhone",
  status: "active", hasSession: true, formsCount: forms.length, chatsCount: 0, hasPaymentCard: false, card: null,
  name: "أحمد العتيبي", phone: "0551234510", nationalId: "1087654310", productType: "motor", currentPage: "/quote/motor", statusNote: ""
};
const viewports = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 }
];
(async () => {
  const browser = await chromium.launch({ headless: true });
  let failures = 0;
  const check = (name, ok, details = "") => {
    if (!ok) failures += 1;
    console.log(`${ok ? "PASS" : "FAIL"} | ${name}${details ? ` | ${details}` : ""}`);
  };
  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport,
      locale: "ar-SA",
      isMobile: viewport.width < 641,
      hasTouch: viewport.width < 641
    });
    await context.route("**/api/v1/**", (route) => {
      const path = new URL(route.request().url()).pathname.replace(/^\/api\/v1/, "");
      const send = (body) =>
        route.fulfill({
          status: 200,
          headers: {
            "access-control-allow-origin": BASE,
            "access-control-allow-credentials": "true",
            "content-type": "application/json"
          },
          body: JSON.stringify(body)
        });
      if (path === "/admin/me") return send({ admin: { id: "1", username: "admin", role: "SUPERADMIN" }, csrfToken: "x" });
      if (path === "/admin/visitors") return send({ items: [visitor] });
      if (path === "/admin/forms") return send(forms);
      return send({ items: [], totals: {}, leadsByStatus: {}, recentLeads: [] });
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await page.goto(`${BASE}/dashboard`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
    await page.locator(".visitor-item").first().click();
    await page.waitForTimeout(700);
    const label = `${viewport.width}x${viewport.height}`;
    const aside = page.locator("aside.ui-sheet-panel");
    check(`${label}: visitor drawer opens with all cards`, (await aside.isVisible()) && (await page.locator("[data-form-card]").count()) === forms.length);
    const layout = await page.evaluate(({ longArabic, longLatin }) => {
      const panel = document.querySelector("aside.ui-sheet-panel");
      const section = panel?.querySelector(".visitor-forms-section");
      const cards = [...(panel?.querySelectorAll("[data-form-card]") ?? [])];
      const sectionStyle = section ? getComputedStyle(section) : null;
      const nestedScrollers = [];
      for (const node of panel?.querySelectorAll("*") ?? []) {
        if (node === panel) continue;
        const style = getComputedStyle(node);
        const scrollable = ["auto", "scroll"].includes(style.overflowY) && node.scrollHeight > node.clientHeight + 2;
        if (scrollable) nestedScrollers.push(`${node.tagName}.${node.className}`);
      }
      const clippedCards = cards.filter((card) => {
        const rect = card.getBoundingClientRect();
        const panelRect = panel.getBoundingClientRect();
        return rect.width > panelRect.width + 1;
      }).length;
      return {
        panelScrollable: panel.scrollHeight > panel.clientHeight + 2,
        panelOverflowX: panel.scrollWidth - panel.clientWidth,
        documentOverflowX: document.documentElement.scrollWidth - window.innerWidth,
        sectionDisplay: sectionStyle?.display,
        sectionOverflowY: sectionStyle?.overflowY,
        sectionMaxHeight: sectionStyle?.maxHeight,
        sectionInnerScroll: section ? section.scrollHeight - section.clientHeight : 0,
        nestedScrollerCount: nestedScrollers.length,
        nestedScrollers: nestedScrollers.slice(0, 3),
        clippedCards,
        cardWidthsOk: cards.every((card) => card.scrollWidth <= card.clientWidth + 1),
        fieldWidthsOk: [...panel.querySelectorAll(".ui-form-field, .ui-form-value-wrap")].every((el) => el.scrollWidth <= el.clientWidth + 1),
        imageWidthOk: [...panel.querySelectorAll(".ui-form-attachment-image")].every((img) => img.getBoundingClientRect().width <= panel.getBoundingClientRect().width),
        hasAllText: panel.innerText.includes("أحمد العتيبي") && panel.innerText.includes("قيمة مستقبلية محفوظة") && panel.innerText.includes(longArabic) && panel.innerText.includes(longLatin) && panel.innerText.includes("حقول مستبعدة لأسباب أمنية") && panel.innerText.includes("تحويل بنكي") && panel.innerText.includes("سارة") && panel.innerText.includes("ليجاسي")
      };
    }, { longArabic, longLatin });
    check(`${label}: drawer is the single scroll container`, layout.panelScrollable && layout.sectionDisplay === "block" && layout.sectionOverflowY === "visible" && layout.sectionMaxHeight === "none" && layout.sectionInnerScroll <= 1, JSON.stringify({ display: layout.sectionDisplay, overflowY: layout.sectionOverflowY, maxHeight: layout.sectionMaxHeight, inner: layout.sectionInnerScroll }));
    check(`${label}: no nested scroll containers inside drawer`, layout.nestedScrollerCount === 0, layout.nestedScrollers.join("; "));
    check(`${label}: no horizontal clipping or overflow`, layout.panelOverflowX <= 1 && layout.documentOverflowX <= 1 && layout.clippedCards === 0 && layout.cardWidthsOk && layout.fieldWidthsOk && layout.imageWidthOk, JSON.stringify({ panelOverflowX: layout.panelOverflowX, docOverflowX: layout.documentOverflowX, clippedCards: layout.clippedCards, cardWidthsOk: layout.cardWidthsOk, fieldWidthsOk: layout.fieldWidthsOk, imageWidthOk: layout.imageWidthOk }));
    check(`${label}: all dynamic field values are present`, layout.hasAllText);
    let allReachable = true;
    for (let i = 0; i < forms.length; i += 1) {
      const card = page.locator("[data-form-card]").nth(i);
      await card.scrollIntoViewIfNeeded();
      await page.waitForTimeout(80);
      const rect = await card.boundingBox();
      const panelRect = await aside.boundingBox();
      if (!rect || !panelRect) { allReachable = false; break; }
      // Cards taller than the viewport are valid; require substantial visibility and no clipping.
      const intersects = rect.y < panelRect.y + panelRect.height - 40 && rect.y + rect.height > panelRect.y + 40;
      const widthFits = rect.width <= panelRect.width + 1;
      if (!intersects || !widthFits) { allReachable = false; break; }
    }
    check(`${label}: every card can be scrolled into view without clipping`, allReachable);
    const last = page.locator("[data-form-card]").last();
    await last.scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      const panel = document.querySelector("aside.ui-sheet-panel");
      if (panel) panel.scrollTop = panel.scrollHeight;
    });
    await page.waitForTimeout(200);
    const lastRect = await last.boundingBox();
    check(`${label}: bottom padding clears floating chat for last card`, Boolean(lastRect) && lastRect.y + lastRect.height <= viewport.height - 60, lastRect ? `bottom=${Math.round(lastRect.y + lastRect.height)} viewport=${viewport.height}` : "no rect");
    const firstSummary = page.locator("[data-form-card]").first().locator("summary");
    await firstSummary.scrollIntoViewIfNeeded();
    await firstSummary.click();
    await page.waitForTimeout(150);
    const rawLayout = await page.evaluate(() => {
      const pre = document.querySelector(".ui-form-raw-json");
      return pre ? { overflowY: getComputedStyle(pre).overflowY, overflowX: getComputedStyle(pre).overflowX, scrollHeight: pre.scrollHeight, clientHeight: pre.clientHeight, scrollWidth: pre.scrollWidth, clientWidth: pre.clientWidth } : null;
    });
    check(`${label}: raw JSON wraps without nested scrollbars`, Boolean(rawLayout) && rawLayout.overflowY === "visible" && rawLayout.overflowX === "visible" && rawLayout.scrollHeight <= rawLayout.clientHeight + 2 && rawLayout.scrollWidth <= rawLayout.clientWidth + 2, JSON.stringify(rawLayout));
    check(`${label}: no uncaught page errors`, pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));
    await page.screenshot({ path: `/tmp/admin_forms_mobile_${viewport.width}.png`, fullPage: false });
    await context.close();
  }
  await browser.close();
  console.log(`\n${failures === 0 ? "ALL PASS" : `${failures} FAILURES`}`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
