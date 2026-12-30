#!/usr/bin/env node
/*
 * Admin dashboard redesign regression suite.
 *
 * Covers: login, 13 viewports x 16 routes (overflow, headers, JS errors, failed
 * requests), 30 functional interactions against a stateful local mock of the
 * existing /api/v1/admin contract, mobile sheet/modal fit, Escape handling and
 * landscape orientation.
 *
 * Usage:
 *   ADMIN_BASE_URL=http://127.0.0.1:5173 \
 *   ADMIN_E2E_OUT=/tmp/admin-e2e \
 *   PLAYWRIGHT_MODULE=/tmp/pw/node_modules/playwright \
 *   node tools/audit/admin_redesign_e2e.cjs
 *
 * The Playwright module is optional in the repo (not a project dependency);
 * provide it via PLAYWRIGHT_MODULE or make `playwright` resolvable.
 * Mocks exist only in this test tool; application code calls the real API.
 */
const fs = require('fs');
const path = require('path');
let chromium;
const moduleCandidates = [process.env.PLAYWRIGHT_MODULE, 'playwright', '/tmp/pw/node_modules/playwright'].filter(Boolean);
let lastRequireError;
for (const candidate of moduleCandidates) {
  try { ({ chromium } = require(candidate)); break; } catch (error) { lastRequireError = error; }
}
if (!chromium) throw new Error('Unable to load Playwright. Set PLAYWRIGHT_MODULE to the playwright package path. ' + lastRequireError);
const BASE = process.env.ADMIN_BASE_URL || 'http://127.0.0.1:5173';
const OUT = process.env.ADMIN_E2E_OUT || '/tmp/admin-e2e';
fs.mkdirSync(OUT, { recursive: true });
const now = Date.now();
const iso = (ms) => new Date(now - ms).toISOString();

function makeState() {
  const visitors = [
    { id: 'visitor-1', createdAt: iso(86400000), lastSeenAt: iso(60000), ipHash: 'a1b2c3d4e5f6', country: 'SA', city: 'الرياض', device: 'Chrome / Android', status: 'active', hasSession: true, formsCount: 1, chatsCount: 1, hasPaymentCard: true, card: { last4: '4242', brand: 'VISA', status: 'CAPTURED', amount: 499, createdAt: iso(3600000) }, name: 'أحمد العتيبي', phone: '0551234510', nationalId: '1087654310', productType: 'motor', currentPage: '/quote/motor', statusNote: '' },
    { id: 'visitor-2', createdAt: iso(172800000), lastSeenAt: iso(120000), ipHash: 'b2c3d4e5f6a1', country: 'SA', city: 'جدة', device: 'Safari / iOS', status: 'active', hasSession: true, formsCount: 1, chatsCount: 0, hasPaymentCard: false, card: null, name: 'سارة القحطاني', phone: '0551234520', nationalId: '1087654320', productType: 'health', currentPage: '/quote/health', statusNote: '' },
    { id: 'visitor-3', createdAt: iso(259200000), lastSeenAt: iso(3600000), ipHash: 'c3d4e5f6a1b2', country: 'SA', city: 'الدمام', device: 'Chrome / Windows', status: 'blocked', hasSession: false, formsCount: 1, chatsCount: 0, hasPaymentCard: false, card: null, name: 'خالد الشهري', phone: '0551234530', nationalId: '1087654330', productType: 'health', currentPage: '/', statusNote: 'محظور يدوياً' }
  ];
  const forms = [
    { id: 'form-1', visitorId: 'visitor-1', formType: 'motor', title: 'تأمين المركبات', step: 'quote', productType: 'motor', status: 'submitted', createdAt: iso(7200000), formData: { fullName: 'أحمد العتيبي', phone: '0551234510', city: 'الرياض', vehicle: { make: 'تويوتا', model: 'كامري', year: 2022 } }, visitor: { id: 'visitor-1', city: 'الرياض', country: 'SA', device: 'Chrome / Android', status: 'active' }, applications: [], offersCount: 6 },
    { id: 'form-2', visitorId: 'visitor-2', formType: 'health', title: 'تأمين صحي', step: 'details', productType: 'health', status: 'submitted', createdAt: iso(14400000), formData: { fullName: 'سارة القحطاني', phone: '0551234520', city: 'جدة' }, visitor: { id: 'visitor-2', city: 'جدة', country: 'SA', device: 'Safari / iOS', status: 'active' }, applications: [], offersCount: 3 }
  ];
  const lead = { id: 'lead-1a2b3c4d', productType: 'motor', status: 'QUOTED', inputJson: { fullName: 'أحمد العتيبي', phone: '0551234510', city: 'الرياض', email: 'ahmed@example.com', vehicle: { make: 'تويوتا', model: 'كامري', year: 2022 } }, createdAt: iso(7200000), visitor: { id: 'visitor-1', city: 'الرياض', country: 'SA', status: 'active', device: 'Chrome / Android', lastSeenAt: iso(60000) }, offers: [{ id: 'offer-1', provider: 'التعاونية', premium: 1850, currency: 'SAR', expiresAt: iso(-86400000), createdAt: iso(3600000), metadataJson: { notes: 'عرض شامل' } }], applications: [] };
  const cards = [{ id: 'card-1', pspRef: 'PSP-998877', amount: 499, currency: 'SAR', status: 'CAPTURED', last4: '4242', brand: 'VISA', createdAt: iso(3600000), applicationId: 'lead-1a2b3c4d', orderRef: 'ORD-123456', productType: 'motor', visitor: { id: 'visitor-1', city: 'الرياض', country: 'SA', status: 'active', device: 'Chrome / Android' } }];
  const threads = [{ id: 'thread-1', visitorId: 'visitor-1', status: 'open', createdAt: iso(7200000), updatedAt: iso(300000), visitor: { id: 'visitor-1', city: 'الرياض', country: 'SA', status: 'active', device: 'Chrome / Android' }, assignedAdmin: { id: '1', username: 'admin' }, messages: [{ id: 'm1', senderType: 'visitor', senderId: 'visitor-1', body: 'مرحبا، أريد عرض تأمين لسيارتي', createdAt: iso(600000) }, { id: 'm2', senderType: 'admin', senderId: '1', body: 'أهلاً بك، تفضل بتعبئة النموذج', createdAt: iso(540000) }] }];
  const settings = { bankTransferDetails: { bankName: 'البنك الأهلي السعودي', accountName: 'شركة تأميني', iban: 'SA0380000000608010167519', accountNumber: '608010167519', swiftCode: 'NCBKSAJE' }, siteUrl: 'https://taameeni.example', allowedCountries: ['SA', 'AE', 'KW'], blockedIps: ['203.0.113.7'], quickReplies: ['مرحباً بك، كيف يمكنني مساعدتك اليوم؟', 'تم استلام طلبك وسيتم التواصل معك قريباً.'], blockedCards: ['400000'] };
  const flags = [{ key: 'chat_enabled', enabled: true, updatedAt: iso(86400000), rulesJson: null }, { key: 'payments_enabled', enabled: true, updatedAt: iso(43200000), rulesJson: null }];
  const admins = [{ id: '1', username: 'admin', role: 'SUPERADMIN', disabledAt: null, createdAt: iso(864000000), sessionsCount: 1 }, { id: '2', username: 'moderator', role: 'OPS_MANAGER', disabledAt: null, createdAt: iso(86400000), sessionsCount: 0 }];
  const adminSessions = [{ id: 'as1', admin: { id: '1', username: 'admin', role: 'SUPERADMIN' }, createdAt: iso(3600000), expiresAt: iso(-82800000) }];
  const archived = [{ id: 'arch-1', createdAt: iso(172800000), lastSeenAt: iso(86400000), country: 'SA', city: 'المدينة المنورة', device: 'Safari / iOS', status: 'archived', name: 'نورة الحربي', phone: '0531112222', nationalId: '1012345678', formsCount: 1, hasPaymentCard: false, card: null }];
  const audit = { items: [{ id: 'a1', action: 'admin.login', targetType: 'admin', targetId: '1', reason: null, createdAt: iso(3600000), actor: { id: '1', username: 'admin', role: 'SUPERADMIN' } }, { id: 'a2', action: 'lead.update', targetType: 'lead', targetId: 'lead-1a2b3c4d', reason: 'تحديث الحالة', createdAt: iso(7200000), actor: { id: '1', username: 'admin', role: 'SUPERADMIN' } }], nextCursor: null };
  return { visitors, forms, lead, cards, threads, settings, flags, admins, adminSessions, archived, audit, requests: [] };
}
function cors() { return { 'access-control-allow-origin': BASE, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', 'content-type': 'application/json; charset=utf-8' }; }
async function attachMocks(context, state, { loggedIn = true } = {}) {
  let authed = loggedIn;
  await context.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace(/^\/api\/v1/, '');
    const method = req.method();
    let body = {};
    try { body = req.postData() ? JSON.parse(req.postData()) : {}; } catch {}
    state.requests.push({ method, path: p + url.search, body });
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors(), body: '' });
    const send = (data, status = 200) => route.fulfill({ status, headers: cors(), body: JSON.stringify(data) });
    if (p === '/admin/me') {
      if (!authed) return send({ error: { message: 'UNAUTHORIZED', code: 'UNAUTHORIZED' } }, 401);
      return send({ admin: { id: '1', username: 'admin', role: 'SUPERADMIN' }, csrfToken: 'mock-csrf' });
    }
    if (p === '/admin/auth/login' && method === 'POST') {
      authed = true;
      return send({ admin: { id: '1', username: 'admin', role: 'SUPERADMIN' }, csrfToken: 'mock-csrf', expiresAt: iso(-86400000) });
    }
    if (p === '/admin/auth/logout') { authed = false; return send({ ok: true }); }
    if (!authed) return send({ error: { message: 'UNAUTHORIZED', code: 'UNAUTHORIZED' } }, 401);
    if (p === '/admin/dashboard') return send({ totals: { visitors: state.visitors.length, leads: 1, payments: state.cards.length, verifications: 1 }, leadsByStatus: { NEW: 0, REVIEWING: 0, QUOTED: 1 }, recentLeads: [state.lead] });
    if (p === '/admin/visitors' && method === 'GET') {
      const q = (url.searchParams.get('query') || '').trim().toLowerCase();
      const items = state.visitors.filter((v) => !q || `${v.name} ${v.phone} ${v.nationalId} ${v.city} ${v.country}`.toLowerCase().includes(q)).map((v) => ({ ...v }));
      return send({ items });
    }
    if (p.startsWith('/admin/visitors/') && method === 'PATCH') {
      const id = p.split('/')[3];
      const idx = state.visitors.findIndex((v) => v.id === id);
      if (body.action === 'delete') state.visitors = state.visitors.filter((v) => v.id !== id);
      else if (body.action === 'archive' && idx >= 0) {
        const v = state.visitors.splice(idx, 1)[0];
        state.archived.unshift({ ...v, status: 'archived' });
      } else if (body.action === 'block' && idx >= 0) { state.visitors[idx].status = 'blocked'; state.visitors[idx].statusNote = 'محظور يدوياً'; state.visitors[idx].hasSession = false; }
      else if (body.action === 'unblock' && idx >= 0) { state.visitors[idx].status = 'active'; state.visitors[idx].statusNote = ''; state.visitors[idx].hasSession = true; }
      else if (body.action === 'unarchive') {
        const aidx = state.archived.findIndex((v) => v.id === id);
        if (aidx >= 0) { const v = state.archived.splice(aidx, 1)[0]; state.visitors.unshift({ ...v, status: 'active', hasSession: true, phone: v.phone || '', nationalId: v.nationalId || '', formsCount: v.formsCount || 0 }); }
      }
      return send({ ok: true });
    }
    if (p === '/admin/forms') {
      const q = (url.searchParams.get('query') || '').trim().toLowerCase();
      const vid = url.searchParams.get('visitorId') || '';
      const rows = state.forms.filter((f) => (!q || `${f.title} ${f.step} ${f.productType} ${f.visitorId}`.toLowerCase().includes(q)) && (!vid || f.visitorId === vid));
      return send(rows);
    }
    if (p === '/admin/leads' && method === 'GET') return send({ items: [state.lead], nextCursor: null });
    if (p.startsWith('/admin/leads/') && method === 'GET') return send(state.lead);
    if (p.startsWith('/admin/leads/') && method === 'PATCH') { state.lead = { ...state.lead, status: body.status || state.lead.status }; return send(state.lead); }
    if (p.endsWith('/offers') && method === 'POST') { state.lead.offers.push({ id: `offer-${state.lead.offers.length + 1}`, provider: body.provider, premium: body.premium, currency: body.currency || 'SAR', expiresAt: body.expiresAt || null, createdAt: iso(0), metadataJson: { notes: body.notes } }); return send(state.lead.offers[state.lead.offers.length - 1]); }
    if (p === '/admin/archived-visitors') return send({ items: state.archived.filter((v) => !(url.searchParams.get('query') || '').trim() || `${v.name} ${v.phone}`.includes(url.searchParams.get('query'))) });
    if (p === '/admin/chat/threads' && method === 'GET') return send({ items: state.threads });
    if (p.match(/^\/admin\/chat\/threads\/[^/]+\/messages$/) && method === 'POST') {
      const id = p.split('/')[4];
      const th = state.threads.find((t) => t.id === id);
      if (th) { th.messages.push({ id: `m${th.messages.length + 1}`, senderType: 'admin', senderId: '1', body: body.body, createdAt: iso(0) }); th.updatedAt = iso(0); }
      return send({ ok: true });
    }
    if (p.match(/^\/admin\/chat\/threads\/[^/]+$/) && method === 'PATCH') { return send({ ok: true }); }
    if (p === '/admin/cards') return send({ items: state.cards });
    if (p.startsWith('/admin/settings/')) {
      const key = p.split('/admin/settings/')[1];
      if (method === 'PATCH') { state.settings[key] = body.value; return send({ key, value: state.settings[key], updatedAt: iso(0) }); }
      return send({ key, value: state.settings[key], updatedAt: iso(3600000) });
    }
    if (p === '/admin/admins' && method === 'GET') return send({ admins: state.admins });
    if (p === '/admin/admins' && method === 'POST') { state.admins.push({ id: `admin-${state.admins.length + 1}`, username: body.username, role: body.role, disabledAt: null, createdAt: iso(0), sessionsCount: 0 }); return send({ ok: true }); }
    if (p.match(/^\/admin\/admins\/[^/]+\/delete$/) && method === 'POST') { const id = p.split('/')[3]; state.admins = state.admins.filter((a) => a.id !== id); return send({ ok: true }); }
    if (p === '/admin/admin-sessions') return send({ sessions: state.adminSessions });
    if (p === '/admin/change-password') return send({ ok: true });
    if (p === '/admin/audit') return send(state.audit);
    if (p === '/admin/feature-flags' && method === 'GET') return send({ items: state.flags });
    if (p.match(/^\/admin\/feature-flags\//) && method === 'PATCH') return send({ ok: true });
    if (p === '/admin/export') return send({ filename: 'cards.csv', content: 'id,last4\n1,4242\n' });
    if (p === '/admin/import') return send({ imported: 2 });
    return send({ ok: true, items: [], value: null });
  });
  return state;
}
async function newPage(browser, state, viewport, mobile = false, loggedIn = true) {
  const context = await browser.newContext({ viewport, locale: 'ar-SA', isMobile: mobile, hasTouch: mobile });
  await attachMocks(context, state, { loggedIn });
  const page = await context.newPage();
  const errors = [];
  const failures = [];
  page.on('pageerror', (e) => errors.push('pageerror:' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console:' + m.text()); });
  page.on('requestfailed', (req) => { const u = req.url(); if (u.includes('/api/v1') || u.startsWith(BASE)) failures.push(`${req.method()} ${u} :: ${req.failure()?.errorText}`); });
  return { context, page, errors, failures };
}
const routes = ['/dashboard','/visitors','/forms','/leads','/leads/lead-1a2b3c4d','/archive','/cards-print','/sp','/payments','/verifications','/chat','/admins','/ops','/audit','/settings','/unknown-route'];
(async () => {
  const browser = await chromium.launch({ headless: true });
  const report = { base: BASE, startedAt: new Date().toISOString(), viewportResults: [], functional: [], login: null, errors: [] };

  // 1) Login flow
  {
    const state = makeState();
    const { context, page, errors, failures } = await newPage(browser, state, { width: 1440, height: 900 }, false, false);
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, 'login_desktop.png') });
    const loginForm = await page.locator('.ui-login-form').isVisible();
    const cardRect = await page.locator('.ui-login-form').boundingBox();
    await page.fill('#admin-username', 'admin');
    await page.fill('#admin-password', 'a-strong-password');
    await page.fill('#admin-totp', '123456');
    await page.getByRole('button', { name: 'دخول' }).click();
    await page.waitForURL('**/dashboard', { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(700);
    const afterLoginUrl = page.url();
    const headerVisible = await page.locator('.admin-header').isVisible();
    const expected401 = errors.filter((e) => /401/.test(e) && /\/admin\/me/.test(JSON.stringify(state.requests.find((r) => r.path.startsWith('/admin/me')) || {})) || /401/.test(e));
    const unexpected = errors.filter((e) => !/status of 401/.test(e));
    report.login = { loginForm, cardRect, afterLoginUrl, headerVisible, expected401Count: errors.length - unexpected.length, unexpectedErrors: unexpected, failures, loginPost: state.requests.some((r) => r.path === '/admin/auth/login' && r.method === 'POST') };
    await context.close();
  }

  // 2) Responsive matrix all required widths + landscape
  const viewports = [
    ['320', { width: 320, height: 568 }, true], ['360', { width: 360, height: 640 }, true], ['375', { width: 375, height: 667 }, true],
    ['390', { width: 390, height: 844 }, true], ['414', { width: 414, height: 896 }, true], ['430', { width: 430, height: 932 }, true],
    ['768', { width: 768, height: 1024 }, false], ['1024', { width: 1024, height: 768 }, false], ['1280', { width: 1280, height: 800 }, false],
    ['1440', { width: 1440, height: 900 }, false], ['1920', { width: 1920, height: 1080 }, false],
    ['844-landscape', { width: 844, height: 390 }, true], ['932-landscape', { width: 932, height: 430 }, true]
  ];
  const onlyVp = process.env.E2E_ONLY_VIEWPORT || '';
  for (const [label, viewport, mobile] of viewports.filter(([l]) => !onlyVp || l === onlyVp)) {
    const state = makeState();
    const { context, page, errors, failures } = await newPage(browser, state, viewport, mobile, true);
    const entry = { label, viewport, mobile, routes: [], errors: [], failures: [], maxScrollOverflow: 0 };
    for (const route of routes) {
      const beforeErrors = errors.length;
      await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch((e) => entry.errors.push(`goto ${route}: ${e.message}`));
      await page.waitForTimeout(280);
      const metrics = await page.evaluate(() => ({
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        headerVisible: Boolean(document.querySelector('.admin-header, .ui-archive-header')),
        title: document.title,
        textLen: (document.body.innerText || '').trim().length
      })).catch((e) => ({ error: e.message, innerWidth: viewport.width, scrollWidth: 9999 }));
      const overflow = Math.max(0, (metrics.scrollWidth || 0) - (metrics.innerWidth || viewport.width), (metrics.bodyScrollWidth || 0) - (metrics.innerWidth || viewport.width));
      entry.maxScrollOverflow = Math.max(entry.maxScrollOverflow, overflow);
      if (overflow > 1) { entry.errors.push(`overflow ${route}: ${overflow}px`); console.log('OVERFLOW', label, route, overflow); }
      if (!metrics.headerVisible) entry.errors.push(`no header visible ${route}`);
      if (!metrics.textLen) entry.errors.push(`empty page ${route}`);
      entry.routes.push({ route, overflow, headerVisible: metrics.headerVisible, title: metrics.title });
    }
    entry.errors = [...entry.errors, ...errors];
    entry.failures = failures;
    if (errors.length) entry.errors.push('JS/console errors: ' + errors.slice(0, 5).join(' | '));
    report.viewportResults.push(entry);
    console.log('viewport', label, 'routes', entry.routes.length, 'overflow', entry.maxScrollOverflow, 'pageErrors', errors.length, 'failures', failures.length);
    await context.close();
  }

  if (process.env.E2E_ONLY_VIEWPORT) { await browser.close(); return; }
  // 3) Functional interactions
  const state = makeState();
  const { context, page, errors, failures } = await newPage(browser, state, { width: 1440, height: 900 }, false, true);
  const checks = [];
  const check = (name, ok, detail = '') => { checks.push({ name, ok: Boolean(ok), detail }); console.log('check', ok ? 'PASS' : 'FAIL', name, detail); };
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  check('dashboard visitor rows rendered', (await page.locator('.visitor-item').count()) === 3, `count=${await page.locator('.visitor-item').count()}`);
  check('reference header tabs rendered', (await page.locator('.content-tabs .tab-btn').count()) === 3);
  // header search
  await page.locator('input[aria-label="بحث في نماذج المستخدمين"]').fill('أحمد');
  await page.waitForTimeout(700);
  const searchDropdown = page.locator('.admin-header-center .absolute.left-2');
  check('global search results shown', await searchDropdown.isVisible() && (await searchDropdown.innerText()).includes('أحمد'), (await searchDropdown.innerText().catch(() => '')).slice(0, 80));
  await searchDropdown.getByRole('button').filter({ hasText: 'أحمد' }).first().click().catch(async () => { await searchDropdown.locator('button').nth(1).click(); });
  await page.waitForTimeout(500);
  check('search navigates to filtered visitor view', page.url().includes('/visitors?query='), page.url());
  // quick replies modal
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'ردود سريعة' }).click();
  await page.waitForTimeout(400);
  const quickModal = page.getByRole('dialog');
  check('quick replies modal opens with data', await quickModal.isVisible() && (await quickModal.innerText()).includes('الرسائل الجاهزة'));
  await quickModal.locator('input').fill('رد اختبار جديد');
  await quickModal.getByRole('button', { name: 'إضافة' }).click();
  await page.waitForTimeout(500);
  check('quick reply added and PATCH persisted', (await quickModal.innerText()).includes('رد اختبار جديد') && state.requests.some((r) => r.method === 'PATCH' && r.path === '/admin/settings/quickReplies'));
  await quickModal.getByRole('button', { name: 'إغلاق' }).click();
  await page.keyboard.press('Escape');
  // profile menu
  await page.getByRole('button', { name: 'حساب المشرف' }).click();
  await page.waitForTimeout(200);
  const profileMenu = page.locator('.admin-profile-wrap [role="menu"]');
  const menuText = await profileMenu.innerText().catch(() => '');
  check('profile menu exposes all legacy routes', ['الزوار والرئيسية','النماذج','الطلبات','الدردشة','المدفوعات والبطاقات','التحقق','الأرشيف','طباعة البطاقات','طلبات SP','المشرفون','العمليات','سجل التدقيق','الإعدادات'].every((x) => menuText.includes(x)), menuText.replace(/\s+/g, ' ').slice(0, 120));
  await page.getByRole('button', { name: 'حساب المشرف' }).click();
  // notifications -> lead detail
  await page.getByRole('button', { name: 'الإشعارات' }).click();
  await page.waitForTimeout(200);
  check('notifications dropdown shows recent lead', (await page.locator('.admin-dropdown').innerText()).includes('تأمين سيارة'));
  await page.locator('.admin-dropdown button.admin-dropdown-item').first().click();
  await page.waitForTimeout(500);
  check('notification navigates to lead detail', page.url().includes('/leads/lead-1a2b3c4d'), page.url());
  // chats dropdown -> chat + send message
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'المحادثات' }).click();
  await page.waitForTimeout(500);
  check('chats dropdown lists threads', (await page.locator('.admin-dropdown').innerText()).includes('أحمد') || (await page.locator('.admin-dropdown').innerText()).includes('الرياض'));
  await page.locator('.admin-dropdown button.admin-dropdown-item').first().click();
  await page.waitForTimeout(500);
  check('chat dropdown navigates to chat route', page.url().includes('/chat?thread=thread-1'), page.url());
  await page.locator('input[placeholder="اكتب رسالتك..."]').fill('رسالة اختبار من الإدارة');
  await page.getByRole('button', { name: 'إرسال' }).click();
  await page.waitForTimeout(600);
  check('chat message sends and renders', (await page.locator('.ui-messages').innerText()).includes('رسالة اختبار من الإدارة') && state.requests.some((r) => r.method === 'POST' && r.path.includes('/messages')));
  // visitor detail sheet
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(500);
  await page.locator('.visitor-item').first().click();
  await page.waitForTimeout(500);
  const sheet = page.locator('aside.ui-sheet-panel');
  check('visitor detail sheet opens', await sheet.isVisible() && (await sheet.innerText()).includes('أحمد العتيبي'));
  const infoToggle = sheet.getByRole('button', { name: 'معلومات' });
  if (await infoToggle.count()) {
    await infoToggle.click();
    await page.waitForTimeout(150);
    check('visitor detail info toggle shows contact data', (await sheet.innerText()).includes('0551234510') || (await sheet.innerText()).includes('الهوية'));
    await infoToggle.click();
  }
  await sheet.getByRole('button', { name: /طلبات SP/ }).click();
  check('visitor detail SP tab works', (await sheet.innerText()).includes('فتح طلبات SP'));
  await sheet.getByRole('button', { name: 'إغلاق' }).click();
  await page.waitForTimeout(200);
  check('visitor detail sheet closes', (await page.locator('aside.ui-sheet-panel').count()) === 0);
  // block/unblock
  await page.locator('button[aria-label="حظر أحمد العتيبي"]').click();
  await page.waitForTimeout(500);
  check('visitor block action persisted', state.visitors.find((v) => v.id === 'visitor-1')?.status === 'blocked' && (await page.locator('body').innerText()).includes('تم تحديث حالة المستخدم'));
  await page.locator('button[aria-label="إلغاء حظر أحمد العتيبي"]').click();
  await page.waitForTimeout(500);
  check('visitor unblock action persisted', state.visitors.find((v) => v.id === 'visitor-1')?.status === 'active');
  // multi-select archive
  await page.getByRole('button', { name: 'اختيار متعدد' }).click();
  await page.waitForTimeout(200);
  await page.locator('.visitor-item input[type="checkbox"]').first().check();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: /أرشفة \(1\)/ }).click();
  await page.waitForTimeout(600);
  check('multi-select archive action persisted', state.visitors.length === 2 && state.archived.some((v) => v.id === 'visitor-1'));
  // forms detail modal
  await page.goto(`${BASE}/forms`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(500);
  await page.locator('.visitor-item').first().click();
  await page.waitForTimeout(300);
  const formModal = page.getByRole('dialog');
  check(
    'form detail modal shows dynamic data card',
    (await formModal.isVisible()) &&
      (await formModal.locator('[data-form-card]').count()) === 1 &&
      (await formModal.innerText()).includes('أحمد العتيبي') &&
      (await formModal.innerText()).includes('الاسم الكامل')
  );
  await formModal.locator('button[aria-label="إغلاق"]').click();
  // payments blocked cards
  await page.goto(`${BASE}/payments`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'أدوات البطاقات' }).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'البطاقات المحظورة' }).click();
  await page.waitForTimeout(200);
  await page.locator('input[placeholder*="أول 4 أرقام"]').fill('9999');
  await page.getByRole('button', { name: 'إضافة' }).click();
  await page.waitForTimeout(500);
  check('blocked card prefix add persists', state.settings.blockedCards.includes('9999') && (await page.locator('body').innerText()).includes('9999'));
  await page.locator('button[aria-label="إلغاء حظر 9999"]').click();
  await page.waitForTimeout(400);
  check('blocked card prefix remove persists', !state.settings.blockedCards.includes('9999'));
  await page.getByRole('button', { name: 'البطاقات', exact: true }).first().click();
  check('payments card rows render', (await page.locator('.visitor-item').count()) === 1);
  // archive restore
  await page.goto(`${BASE}/archive`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(500);
  await page.locator('.ui-archive-row').first().click();
  await page.waitForTimeout(300);
  const archiveModal = page.getByRole('dialog');
  check('archive detail modal opens', await archiveModal.isVisible());
  await archiveModal.getByRole('button', { name: 'إلغاء الأرشفة' }).click();
  await page.waitForTimeout(500);
  check('archive restore persisted', state.archived.length === 1 && !state.archived.some((v) => v.id === 'visitor-1') && (await page.locator('body').innerText()).includes('تم إلغاء الأرشفة'));
  // admins create + validation
  await page.goto(`${BASE}/admins`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(500);
  await page.locator('input[placeholder="اسم المستخدم"]').fill('newmod');
  await page.locator('input[placeholder="كلمة المرور"]').fill('very-strong-password-123');
  await page.locator('input[placeholder="تأكيد كلمة المرور"]').fill('very-strong-password-123');
  await page.getByRole('button', { name: 'إنشاء' }).click();
  await page.waitForTimeout(500);
  check('admin create persists', state.admins.some((a) => a.username === 'newmod') && (await page.locator('body').innerText()).includes('تمت إضافة المشرف بنجاح'));
  await page.getByRole('button', { name: 'تغيير كلمة المرور' }).click();
  await page.locator('input[placeholder="كلمة المرور الحالية"]').fill('current-password-123');
  await page.locator('input[placeholder="كلمة المرور الجديدة"]').fill('another-strong-pass-123');
  await page.locator('input[placeholder="تأكيد كلمة المرور الجديدة"]').fill('different-strong-pass-456');
  const pwForm = page.locator('form').filter({ has: page.locator('input[placeholder="كلمة المرور الحالية"]') });
  await pwForm.getByRole('button', { name: 'تحديث' }).click();
  await page.waitForTimeout(300);
  check('admin password mismatch validation', (await page.locator('body').innerText()).includes('غير متطابقين'));
  // settings save
  await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(600);
  await page.locator('input[placeholder="https://example.com"]').fill('https://saved.example');
  await page.getByRole('button', { name: 'حفظ' }).first().click();
  await page.waitForTimeout(400);
  check('settings siteUrl persists', state.settings.siteUrl === 'https://saved.example' && (await page.locator('body').innerText()).includes('تم حفظ رابط الموقع'));
  // SP simulation
  await page.goto(`${BASE}/sp`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
  await page.locator('input[type="checkbox"]').check();
  await page.getByRole('button', { name: 'بدء طلب SP' }).click();
  await page.waitForTimeout(3800);
  check('SP simulation completes', (await page.locator('body').innerText()).includes('تم القبول'));
  check('functional interactions have no JS errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  check('functional interactions have no request failures', failures.length === 0, failures.slice(0, 3).join(' | '));
  report.functional = checks;
  await page.screenshot({ path: path.join(OUT, 'sp_desktop.png') });
  await context.close();

  // 4) Mobile interactions: sheet/modal fit + profile menu + landscape
  {
    const mstate = makeState();
    const { context: mctx, page: mpage, errors: merrors, failures: mfailures } = await newPage(browser, mstate, { width: 390, height: 844 }, true, true);
    await mpage.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' }); await mpage.waitForTimeout(500);
    await mpage.getByRole('button', { name: 'حساب المشرف' }).click();
    await mpage.waitForTimeout(200);
    const profileVisible = await mpage.locator('.admin-profile-wrap [role="menu"]').isVisible();
    await mpage.getByRole('button', { name: 'حساب المشرف' }).click();
    await mpage.locator('.visitor-item').first().click(); await mpage.waitForTimeout(400);
    const sheetBox = await mpage.locator('aside.ui-sheet-panel').boundingBox();
    const sheetOverflow = await mpage.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await mpage.screenshot({ path: path.join(OUT, 'visitor_sheet_mobile.png') });
    await mpage.locator('aside.ui-sheet-panel button[aria-label="إغلاق"]').click();
    await mpage.getByRole('button', { name: 'ردود سريعة' }).click(); await mpage.waitForTimeout(400);
    const modalBox = await mpage.getByRole('dialog').locator('.ui-modal-panel').boundingBox();
    const modalOverflow = await mpage.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await mpage.screenshot({ path: path.join(OUT, 'quick_replies_modal_mobile.png') });
    await mpage.keyboard.press('Escape');
    await mpage.waitForTimeout(200);
    const modalClosedByEscape = (await mpage.getByRole('dialog').count()) === 0;
    report.mobile = { modalClosedByEscape, profileMenuVisible: profileVisible, sheetBox, modalBox, sheetOverflow, modalOverflow, errors: merrors, failures: mfailures };
    await mctx.close();
  }
  {
    const lstate = makeState();
    const { context: lctx, page: lpage, errors: lerrors, failures: lfailures } = await newPage(browser, lstate, { width: 844, height: 390 }, true, true);
    await lpage.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' }); await lpage.waitForTimeout(500);
    const landscapeOverflow = await lpage.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await lpage.locator('.visitor-item').first().click(); await lpage.waitForTimeout(400);
    const landscapeSheetOverflow = await lpage.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await lpage.screenshot({ path: path.join(OUT, 'landscape_sheet.png') });
    report.landscape = { overflow: landscapeOverflow, sheetOverflow: landscapeSheetOverflow, errors: lerrors, failures: lfailures };
    await lctx.close();
  }

  report.finishedAt = new Date().toISOString();
  report.summary = {
    viewports: report.viewportResults.length,
    routeLoads: report.viewportResults.reduce((n, v) => n + v.routes.length, 0),
    overflowFailures: report.viewportResults.reduce((n, v) => n + v.routes.filter((r) => r.overflow > 1).length, 0),
    jsErrors: report.viewportResults.reduce((n, v) => n + v.errors.filter((e) => e.includes('pageerror') || e.includes('console:')).length, 0),
    networkFailures: report.viewportResults.reduce((n, v) => n + v.failures.length, 0),
    functionalChecks: report.functional.length,
    functionalFailed: report.functional.filter((c) => !c.ok).length
  };
  fs.writeFileSync(path.join(OUT, 'e2e.json'), JSON.stringify(report, null, 2));
  console.log('SUMMARY', JSON.stringify(report.summary));
  await browser.close();
})();
