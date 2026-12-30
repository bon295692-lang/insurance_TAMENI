#!/usr/bin/env node
/*
 * Live browser proof for client form submissions:
 *   real client UI (http://localhost:3000) -> real backend API (http://localhost:4000)
 *   -> PostgreSQL FormSubmission -> admin API/card rendering.
 *
 * Prerequisites:
 *   - backend running with a local development DATABASE_URL (see run instructions)
 *   - client production server running with NEXT_PUBLIC_API_URL=http://localhost:4000
 *     and DEMO_CHAT_DISABLED=1 (to expose the contact form widget)
 * Run with Playwright:
 *   PLAYWRIGHT_MODULE=/tmp/pw/node_modules/playwright node tools/audit/forms_live_proof.cjs
 */
const fs = require("fs");
const path = require("path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "/tmp/pw/node_modules/playwright");
const BASE = process.env.CLIENT_BASE_URL || "http://localhost:3000";
const API = process.env.BACKEND_URL || "http://localhost:4000";
const OUT = process.env.FORMS_PROOF_OUT || "/tmp/forms_live_proof.json";

const RAW_KEYS = new Set([
  "lastPage",
  "selectedInsuranceSavedAt",
  "healthSelectedQuoteSavedAt",
  "finalPaymentMethod",
  "taam_phone_number",
  "taam_national_id",
  "taam_nationality",
  "salama_network_provider",
  "nafath_verification_code"
]);

const validMotor = {
  firstInsuranceFormCompleted: true,
  trackingData: { step: "insurance_form_submitted", status: "success", timestamp: new Date().toISOString() },
  insuranceType: "new",
  TypeOfInsuranceContract: "thirdparty",
  documentOwnerName: "أحمد محمد العتيبي",
  nationalIdIqama: "1000000008",
  phoneNumber: "0551234510",
  serialNumber: "1234567",
  modelYear: "2022",
  EstimatedValue: "50000",
  PurposeOfUse: "شخصي",
  ManufactureYear: "2022",
  CarMakeModel: "تويوتا",
  CarModel: "كامري",
  RepairLocation: "الورشة",
  InsuranceStartDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  vicinfomainVehicle: { make: "تويوتا", model: "كامري", year: 2022, plateNumber: "ABC1234", vin: "JTDBR32E720123456" }
};
const selectedInsurance = {
  company: { compname: "شركة اختبار التأمين التعاوني", name: "شركة اختبار التأمين التعاوني", logo: "/assets/photos/walaa.jpg", basePrice: 800 },
  selectedOptions: [{ id: "opt-1", label: "تغطية إضافية للاختبار", price: 50, checked: true }],
  totalPrice: 977.5,
  carValue: 50000,
  insuranceType: "thirdparty",
  productTitle: "تأمين ضد الغير",
  timestamp: new Date().toISOString()
};
const healthMembers = [
  {
    id: "member-1",
    memberType: "employee",
    idNumber: "1000000008",
    fullName: "أحمد محمد العتيبي",
    dobMonth: "1",
    dobYear: "1400",
    isMarried: false,
    insuranceClass: "A",
    mobileNumber: "0551234510"
  },
  {
    id: "member-2",
    memberType: "dependent",
    idNumber: "1000000016",
    fullName: "سارة أحمد العتيبي",
    dobMonth: "2",
    dobYear: "1410",
    isMarried: false,
    insuranceClass: "A",
    mobileNumber: "0551234511"
  }
];
const healthDeclarations = {
  "1000000008": { idNumber: "1000000008", q1: false, q2: true, q3: false, saved: true },
  "1000000016": { idNumber: "1000000016", q1: false, q2: false, q3: false, saved: true }
};
const healthQuote = {
  id: "acig-1",
  companyName: "شركة المجموعة المتحدة للتأمين التعاوني",
  companyLogo: "/assets/photos/acig.png",
  productTitle: "التأمين الصحي للمجاميع الصغيرة والمتوسطة (منتج 1)",
  bullets: ["جميع فئات التأمين متاحة", "التأمين الطبي من أسيج للمنشآت الصغيرة والمتوسطة"],
  totalWithoutVat: 300.59,
  vatRate: 0.15
};

function encodeSeed(seed) {
  const out = {};
  for (const [key, value] of Object.entries(seed)) {
    out[key] = RAW_KEYS.has(key) ? String(value) : JSON.stringify(value);
  }
  return out;
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "ar-SA" });
  const page = await context.newPage();
  const submissions = [];
  const network = [];
  const pageErrors = [];
  page.on("response", async (response) => {
    const url = new URL(response.url());
    if (url.origin === API) {
      network.push(`${response.status()} ${response.request().method()} ${url.pathname}`);
    }
    if (url.pathname !== "/api/v1/form-submissions" || response.request().method() !== "POST") return;
    let requestBody = null;
    let responseBody = null;
    try {
      requestBody = response.request().postDataJSON();
    } catch {
      requestBody = null;
    }
    try {
      responseBody = await response.json();
    } catch {
      responseBody = null;
    }
    submissions.push({
      receivedAt: Date.now(),
      status: response.status(),
      formType: requestBody?.formType ?? null,
      step: requestBody?.step ?? null,
      requestBody,
      responseBody
    });
  });
  page.on("console", (message) => {
    if (message.type() === "error") pageErrors.push(`console: ${message.text().slice(0, 300)}`);
  });
  page.on("pageerror", (error) => pageErrors.push(`pageerror: ${error.message}`));

  async function openWith(seed, route) {
    await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
    await page.evaluate((encoded) => {
      localStorage.clear();
      for (const [key, value] of Object.entries(encoded)) localStorage.setItem(key, value);
    }, encodeSeed(seed));
    await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
  }

  function findSubmission(t0, formType) {
    return submissions.find((item) => item.receivedAt >= t0 && item.formType === formType);
  }

  async function waitFor(t0, formType, timeout = 12000) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      const hit = findSubmission(t0, formType);
      if (hit) return hit;
      await page.waitForTimeout(120);
    }
    return null;
  }

  const results = [];
  async function flow(name, expectedType, expectedStep, fn) {
    const t0 = Date.now();
    let error = "";
    try {
      await fn();
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
    const hit = await waitFor(t0, expectedType, error ? 1500 : 10000);
    await page.waitForTimeout(450);
    const ok = Boolean(hit) && !error && hit.status === 201;
    results.push({
      name,
      expectedType,
      expectedStep,
      ok,
      error,
      formType: hit?.responseBody?.formSubmission?.formType ?? null,
      formSubmissionId: hit?.responseBody?.formSubmission?.id ?? null,
      visitorId: hit?.responseBody?.formSubmission?.visitorId ?? null,
      step: hit?.requestBody?.step ?? null,
      redactedFields: hit?.responseBody?.formSubmission?.redactedFields ?? [],
      requestFields: hit?.requestBody?.formData ? Object.keys(hit.requestBody.formData) : [],
      requestBody: hit?.requestBody ?? null,
      status: hit?.status ?? null
    });
    console.log(`${ok ? "PASS" : "FAIL"} | ${name} -> ${expectedType}${expectedStep ? `/${expectedStep}` : ""}${hit ? ` id=${hit.responseBody?.formSubmission?.id}` : ""}${error ? ` | error=${error}` : ""}`);
    if (!ok) {
      const bodyText = await page.locator("body").innerText().catch(() => "");
      console.log("  page-url:", page.url());
      console.log("  page-text:", bodyText.slice(0, 250).replace(/\s+/g, " "));
      console.log("  outbox:", await page.evaluate(() => localStorage.getItem("taam_form_outbox")).catch(() => null));
    }
    return ok;
  }

  // 1) Contact form (ChatWidget on a chat-enabled page)
  await flow("contact", "contact", "contact", async () => {
    await openWith({}, "/6i4o8p2a1s");
    const chatButton = page.locator('button[aria-label="chat"]');
    await chatButton.waitFor({ state: "visible", timeout: 6000 });
    await chatButton.click();
    const chat = page.locator(".chat-widget-container");
    await chat.locator("#fullName").waitFor({ state: "visible", timeout: 4000 });
    await chat.locator("#fullName").fill("أحمد محمد العتيبي");
    await chat.locator('input[name="idNumber"]').fill("1000000008");
    await chat.locator('input[name="phone"]').fill("0551234510");
    await chat.locator('button[type="submit"]').click();
  });

  // 2) Motor start / basic data (home CTA -> renew alias -> DetailsStartForm)
  await flow("booking_start", "booking", "insurance_form_submitted", async () => {
    await openWith({}, "/");
    await page.getByRole("button", { name: "ابدأ الآن" }).first().click();
    await page.waitForTimeout(1200);
    await page.locator("#nationalIdIqama").waitFor({ state: "visible", timeout: 8000 });
    await page.locator("#nationalIdIqama").fill("1000000008");
    await page.locator("#documentOwnerName").fill("أحمد محمد العتيبي");
    await page.locator("#phoneNumber").fill("0551234510");
    await page.locator("#serialNumber").fill("1234567");
    await page.waitForTimeout(600);
    await page.locator("#verificationCode").fill("1234");
    await page.locator('button[type="submit"][form="details-start-form"]:visible').first().click();
  });

  // 3) Motor details
  await flow("booking_details", "booking", "insurance_details_submitted", async () => {
    await openWith({ motorAppData: validMotor }, "/8k2m9q4h7n");
    await page.locator("#EstimatedValue").waitFor({ state: "visible", timeout: 6000 });
    await page.locator("#EstimatedValue").fill("50000");
    await page.locator("#PurposeOfUse").click();
    await page.getByRole("option", { name: "شخصي" }).click();
    await page.locator('form button[type="submit"]:visible').first().click();
  });

  // 4) Motor quote selection (booking/update step insurance_selection_thirdparty)
  await flow("booking_selection", "booking", "insurance_selection_thirdparty", async () => {
    await openWith({ motorAppData: validMotor }, "/3p7w1e5r9t");
    await page.getByRole("button", { name: "اشترِ الآن" }).first().waitFor({ state: "visible", timeout: 6000 });
    await page.getByRole("button", { name: "اشترِ الآن" }).first().click();
  });

  // 5) Edit booking appointment
  await flow("booking_edit", "booking", undefined, async () => {
    await openWith({}, "/6p2a8s4d1f");
    await page.locator("#booking-name").waitFor({ state: "visible", timeout: 6000 });
    await page.locator("#booking-name").fill("أحمد محمد");
    await page.locator("#booking-phone").fill("0551234510");
    await page.locator("#booking-id").fill("1000000008");
    const future = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    await page.locator("#booking-date").fill(future);
    await page.locator("#booking-time").selectOption("09:00 ص");
    await page.locator('form button[type="submit"]').click();
  });

  // 6) Health step 1 — proposer data
  await flow("health_step1", "health_care", "healthcare step1", async () => {
    await openWith({}, "/4k8m2p6h3n");
    await page.locator("#documentOwnerName").waitFor({ state: "visible", timeout: 6000 });
    await page.locator("#documentOwnerName").fill("أحمد محمد العتيبي");
    await page.locator("#nationalIdIqama").fill("1000000008");
    await page.locator("#phoneNumber").fill("0551234510");
    await page.locator('form input[type="checkbox"]').check();
    await page.locator('form button[type="submit"]').click();
  });

  // 7) Health step 3 — declarations
  await flow("health_step3", "health_care", "healthcare step3", async () => {
    await openWith({ healthMembers, healthDeclarations }, "/0n3q7w2e8r");
    await page.getByRole("button", { name: "التالي" }).waitFor({ state: "visible", timeout: 6000 });
    await page.locator('input[type="checkbox"]').check();
    await page.getByRole("button", { name: "التالي" }).click();
  });

  // 8) Health step 4 — selected quote
  await flow("health_step4", "health_care", "healthcare step4", async () => {
    await openWith({ healthMembers, healthDeclarations }, "/3t6y1u5i9o");
    await page.getByRole("button", { name: "اشترِ الآن" }).first().waitFor({ state: "visible", timeout: 6000 });
    await page.getByRole("button", { name: "اشترِ الآن" }).first().click();
  });

  // 9) Card payment (cardNumber/cvv must be redacted, lastfour retained)
  await flow("payment_card", "payment", "credit_card", async () => {
    await openWith(
      {
        motorAppData: validMotor,
        selectedInsurance,
        selectedInsuranceSavedAt: Date.now()
      },
      "/8r2t6y4u1i"
    );
    const modal = page.locator(".payment-loading-modal");
    if (await modal.count()) {
      await modal.click({ position: { x: 8, y: 8 } }).catch(() => undefined);
      await page.waitForTimeout(200);
    }
    await page.locator("#card-number").waitFor({ state: "visible", timeout: 6000 });
    await page.locator("#card-number").fill("4242424242424242");
    await page.locator("#card-holder-name").fill("AHMAD MOHAMMED");
    await page.locator("#expiry-month").selectOption("12");
    await page.locator("#expiry-year").selectOption(String(new Date().getFullYear() + 2));
    await page.locator("#card-cvv").fill("123");
    await page.locator('form button[type="submit"]').click();
  });

  // 10) Bank transfer with receipt image (image attachment must be retained)
  await flow("payment_bank_transfer", "payment", "bank_transfer", async () => {
    await openWith(
      {
        motorAppData: validMotor,
        selectedInsurance,
        selectedInsuranceSavedAt: Date.now()
      },
      "/5n7m9q3w8e"
    );
    const notice = page.getByRole("button", { name: "متابعة" });
    if (await notice.count()) {
      await notice.click();
      await page.waitForTimeout(150);
    }
    await page.locator("#receipt-upload").setInputFiles({
      name: "receipt-proof.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=",
        "base64"
      )
    });
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /إرسال إيصال التحويل/ }).click();
  });

  // 11) Payment OTP
  await flow("otp", "otp_verification", "otp", async () => {
    await openWith(
      {
        lastfour: "4242",
        brandType: "VISA",
        bankimage: "/assets/bks/visa.png",
        finalPaymentAmount: 350
      },
      "/1o5p9l3s7d"
    );
    await page.locator("#otp-verification-code").waitFor({ state: "visible", timeout: 6000 });
    await page.locator("#otp-verification-code").fill("4321");
    await page.getByRole("button", { name: "تأكيد" }).click();
  });

  // 12) Card ATM PIN (pin must be redacted)
  await flow("pin", "pin_verification", "pin", async () => {
    await openWith(
      {
        lastfour: "4242",
        brandType: "VISA",
        bankimage: "/assets/bks/visa.png"
      },
      "/0b6n2m8q4w"
    );
    const inputs = page.locator('input[aria-label^="خانة"]');
    await inputs.first().waitFor({ state: "visible", timeout: 6000 });
    await inputs.nth(0).fill("1");
    await inputs.nth(1).fill("2");
    await inputs.nth(2).fill("3");
    await inputs.nth(3).fill("4");
  });

  // 13) Alinma app confirmation
  await flow("alinma", "alinma_verification", "confirm", async () => {
    await openWith(
      {
        lastfour: "4242",
        brandType: "VISA",
        bankimage: "/assets/bks/visa.png",
        finalPaymentAmount: 350
      },
      "/7l1z5x9c4v"
    );
    const confirm = page.locator(".alinma-confirm-btn");
    await confirm.waitFor({ state: "visible", timeout: 6000 });
    await confirm.click();
  });

  // 14) Birthdate
  await flow("birthdate", "birthdate", "birthdate", async () => {
    await openWith({}, "/1x7z3c9v2b");
    await page.locator("#birth-day").waitFor({ state: "visible", timeout: 6000 });
    await page.locator("#birth-day").selectOption("15");
    await page.locator("#birth-month").selectOption("5");
    await page.locator("#birth-year").selectOption("1990");
    await page.getByRole("button", { name: "تأكيد" }).click();
  });

  // 15) Phone verification — info step
  await flow("phone_info", "phone_verification", "motasel info", async () => {
    await openWith({}, "/6i4o8p2a1s");
    await page.locator("#phoneNumber").waitFor({ state: "visible", timeout: 6000 });
    await page.locator("#phoneNumber").fill("0551234510");
    await page.locator("#idNumber").fill("1000000008");
    await page.locator("#networkProvider").click();
    await page.getByRole("option", { name: "STC" }).click();
    await page.locator("#btnEnter").click();
  });

  // 16) Phone verification — OTP step (verificationCode must be redacted)
  await flow("phone_verify1", "phone_verification", "motasel verification", async () => {
    await openWith(
      {
        taam_phone_number: "0551234510",
        taam_national_id: "1000000008",
        taam_nationality: "السعودية",
        salama_network_provider: "STC"
      },
      "/9d3f7g1h5j"
    );
    await page.locator("#verificationCode").waitFor({ state: "visible", timeout: 6000 });
    await page.locator("#verificationCode").fill("654321");
    await page.locator("#btnNext").click();
  });

  // 17) Nafath standalone login (password must be redacted)
  await flow("naflogin", "naflogin", "login", async () => {
    await openWith({}, "/7j1k5l9z3x");
    const form = page.locator("#naflogin-page form");
    await form.waitFor({ state: "visible", timeout: 6000 });
    const inputs = form.locator("input");
    await inputs.nth(0).fill("1000000008");
    await inputs.nth(1).fill("TestPass123!");
    await form.locator('button[type="submit"]').click();
  });

  // 18) Nafath OTP
  await flow("nafotp", "nafotp", "otp", async () => {
    await openWith({}, "/0c4v8b2n6m");
    await page.locator('input[aria-label="otp-1"]').waitFor({ state: "visible", timeout: 6000 });
    for (let i = 0; i < 4; i += 1) {
      await page.locator(`input[aria-label="otp-${i + 1}"]`).fill("5678"[i]);
    }
    await page.locator('form button[type="submit"]').click();
  });

  // 19) Nafath push/approval verification (auto-starts on mount)
  await flow("nafath_linking", "nafath_verification", undefined, async () => {
    await openWith({}, "/1u5i9o3p7a");
    await page.waitForTimeout(1800);
  });

  // 20) Nafath face capture with image upload (attachment must be retained)
  await flow("nafthpic", "nafthpic", "face", async () => {
    await openWith({}, "/4s2d6f8g4h");
    await page.getByRole("button", { name: "ابدأ" }).waitFor({ state: "visible", timeout: 8000 });
    await page.getByRole("button", { name: "ابدأ" }).click();
    const upload = page.locator('input[type="file"]');
    await upload.waitFor({ state: "attached", timeout: 4000 });
    await upload.setInputFiles({
      name: "face-proof.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=",
        "base64"
      )
    });
  });

  // 21) Rajhi login (password must be redacted)
  await flow("rajlogin", "rajlogin", "login", async () => {
    await openWith({}, "/3q7w1e5r9x");
    const username = page.getByPlaceholder("أدخل الهوية الوطنية أو اسم المستخدم");
    const password = page.getByPlaceholder("ادخل كلمة المرور");
    await username.waitFor({ state: "visible", timeout: 6000 });
    await username.fill("1000000008");
    await password.fill("TestPass123!");
    await page.locator('form button[type="submit"]').click();
  });

  // 22) Policy issued (auto-emits on mount)
  await flow("policy", "policy", "policy", async () => {
    await openWith(
      {
        motorAppData: validMotor,
        selectedInsurance,
        selectedInsuranceSavedAt: Date.now(),
        finalPaymentMethod: "credit_card"
      },
      "/5q9w3e7r2t"
    );
    await page.waitForTimeout(1600);
  });

  // 23) IBAN request
  await flow("ipan", "ipan", "iban", async () => {
    await openWith({}, "/4f8g2h6j3k");
    await page.locator("#iban-input").waitFor({ state: "visible", timeout: 6000 });
    await page.locator("#iban-input").fill("SA4420000001234567891234");
    await page.locator("#iban-input").press("Tab");
    await page.getByRole("button", { name: "تأكيد" }).click();
  });

  // 24) IAM login flow action (SubmitLogin -> naflogin step iam_login)
  await flow("iam_login", "naflogin", "iam_login", async () => {
    await openWith({}, "/2h8j4k6l9z");
    const form = page.locator("form").first();
    await form.waitFor({ state: "visible", timeout: 6000 });
    await form.locator('input[type="text"]').first().fill("1000000008");
    await form.locator('input[type="password"]').first().fill("TestPass123!");
    await form.locator('button[type="submit"]').click();
  });

  const summary = {
    base: BASE,
    api: API,
    generatedAt: new Date().toISOString(),
    results,
    network: network.slice(-80),
    pageErrors: pageErrors.slice(0, 20)
  };
  fs.writeFileSync(OUT, JSON.stringify(summary, null, 2));
  const failures = results.filter((item) => !item.ok);
  console.log(`\n${results.length - failures.length}/${results.length} flows passed; report=${OUT}`);
  if (pageErrors.length) console.log("page errors:", pageErrors.slice(0, 5).join(" | "));
  await browser.close();
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
