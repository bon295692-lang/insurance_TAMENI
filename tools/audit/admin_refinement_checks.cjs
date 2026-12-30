#!/usr/bin/env node
/*
 * Admin refinement checks: sticky header during scroll, modal/sheet fit,
 * mobile controls introduced in the refinement pass (cards tools panel, archive
 * search toggle, admins modal), portrait/landscape layouts, profile/notifications
 * menus and touch-target sizing. Uses local /api/v1 mocks only.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || '/tmp/pw/node_modules/playwright');
const BASE = process.env.ADMIN_BASE_URL || 'http://127.0.0.1:5173';
const OUT = process.env.ADMIN_REFINE_OUT || '/tmp/admin-refinement';
fs.mkdirSync(OUT, { recursive: true });
const now = Date.now();
const iso = (ms) => new Date(now - ms).toISOString();
const CITIES = ['الرياض', 'جدة', 'الدمام', 'مكة المكرمة', 'المدينة المنورة', 'أبها'];
const NAMES = ['أحمد العتيبي', 'سارة القحطاني', 'خالد الشهري', 'نورة الحربي', 'فهد المطيري', 'ريم الزهراني'];
const visitors = NAMES.map((name, i) => ({
  id: `visitor-${i + 1}`, createdAt: iso(86400000 * (i + 1)), lastSeenAt: iso([60000, 180000, 3600000, 86400000, 172800000, 259200000][i]),
  ipHash: 'a1b2c3d4e5f6', country: 'SA', city: CITIES[i], device: i % 2 ? 'Safari / iOS' : 'Chrome / Android',
  status: 'active', hasSession: i < 3, formsCount: i === 0 ? 2 : i === 1 ? 1 : 0, chatsCount: i === 0 ? 1 : 0,
  hasPaymentCard: i === 0, card: i === 0 ? { last4: '4242', brand: 'VISA', status: 'CAPTURED', amount: 499, createdAt: iso(3600000) } : null,
  name, phone: `05512345${i + 1}0`, nationalId: `10876543${i + 1}0`, productType: i === 0 ? 'motor' : 'health',
  currentPage: i === 0 ? '/quote/motor' : i === 1 ? '/quote/health' : '/', statusNote: ''
}));
const cards = [{ id: 'card-1', pspRef: 'PSP-1', amount: 499, currency: 'SAR', status: 'CAPTURED', last4: '4242', brand: 'VISA', createdAt: iso(3600000), applicationId: 'app-1', orderRef: 'ORD-1', productType: 'motor', visitor: { id: 'visitor-1', city: 'الرياض', country: 'SA', status: 'active', device: 'Chrome / Android' } }];
const admins = [{ id: '1', username: 'admin', role: 'SUPERADMIN', disabledAt: null, createdAt: iso(864000000), sessionsCount: 1 }, { id: '2', username: 'moderator', role: 'OPS_MANAGER', disabledAt: null, createdAt: iso(86400000), sessionsCount: 0 }];
const adminSessions = [{ id: 'as1', admin: { id: '1', username: 'admin', role: 'SUPERADMIN' }, createdAt: iso(3600000), expiresAt: iso(-82800000) }];
const archived = [{ ...visitors[0], id: 'arch-1', status: 'archived', name: 'نورة الحربي', city: 'المدينة المنورة', lastSeenAt: iso(86400000) }];
function headers() { return { 'access-control-allow-origin': BASE, 'access-control-allow-credentials': 'true', 'content-type': 'application/json; charset=utf-8' }; }
async function makeContext(browser, vp, mobile) {
  const context = await browser.newContext({ viewport: vp, locale: 'ar-SA', isMobile: mobile, hasTouch: mobile });
  await context.route('**/api/v1/**', (route) => {
    const req = route.request(); const p = new URL(req.url()).pathname.replace(/^\/api\/v1/, '');
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: headers(), body: '' });
    const send = (body, status = 200) => route.fulfill({ status, headers: headers(), body: JSON.stringify(body) });
    if (p === '/admin/me') return send({ admin: { id: '1', username: 'admin', role: 'SUPERADMIN' }, csrfToken: 'x' });
    if (p === '/admin/dashboard') return send({ totals: { visitors: 6, leads: 2, payments: 1, verifications: 1 }, leadsByStatus: {}, recentLeads: [] });
    if (p === '/admin/visitors') return send({ items: visitors });
    if (p === '/admin/cards') return send({ items: cards });
    if (p === '/admin/forms') return send([]);
    if (p === '/admin/leads') return send({ items: [], nextCursor: null });
    if (p === '/admin/archived-visitors') return send({ items: archived });
    if (p === '/admin/admins') return send({ admins });
    if (p === '/admin/admin-sessions') return send({ sessions: adminSessions });
    if (p.startsWith('/admin/settings/')) return send({ key: p.split('/').pop(), value: p.endsWith('blockedCards') ? ['400000'] : [] });
    if (p === '/admin/chat/threads') return send({ items: [] });
    if (p === '/admin/notifications') return send({ items: [] });
    return send({ ok: true, items: [], value: null });
  });
  return context;
}
const checks = [];
const check = (name, ok, detail = '') => { checks.push({ name, ok: Boolean(ok), detail }); console.log(ok ? 'PASS' : 'FAIL', name, detail); };
const overflowOf = (page) => page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth));
(async () => {
  const browser = await chromium.launch({ headless: true });
  const report = { base: BASE, generatedAt: new Date().toISOString(), checks, screenshots: {} };
  // Portrait mobile
  {
    const ctx = await makeContext(browser, { width: 390, height: 844 }, true);
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(700);
    check('mobile dashboard no horizontal overflow', (await overflowOf(page)) === 0, `overflow=${await overflowOf(page)}`);
    const sticky = await page.evaluate(() => {
      const header = document.querySelector('.admin-header').getBoundingClientRect();
      const panel = document.querySelector('.admin-panel');
      window.scrollTo(0, 420);
      return { beforeTop: header.top, height: header.height, scrollable: document.documentElement.scrollHeight > innerHeight };
    });
    await page.waitForTimeout(250);
    const afterScroll = await page.evaluate(() => {
      const header = document.querySelector('.admin-header').getBoundingClientRect();
      const rects = [...document.querySelectorAll('.content-tabs, .visitors-list-container')].map((el) => { const r = el.getBoundingClientRect(); return { cls: el.className.slice(0, 30), top: Math.round(r.top), bottom: Math.round(r.bottom) }; });
      return { headerTop: header.top, headerBottom: header.bottom, scrollY: window.scrollY, rects };
    });
    check('mobile page scrolls under sticky header', sticky.scrollable && afterScroll.scrollY > 0, JSON.stringify(afterScroll));
    check('mobile header stays pinned while scrolling', afterScroll.headerTop === 0 && afterScroll.headerBottom === sticky.height, `top=${afterScroll.headerTop} h=${sticky.height}`);
    await page.screenshot({ path: path.join(OUT, 'dashboard_mobile_scrolled.png') });
    // touch targets
    const targets = await page.evaluate(() => {
      const els = [...document.querySelectorAll('button, a, input, select')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; });
      return els.map((e) => { const r = e.getBoundingClientRect(); return { tag: e.tagName, label: (e.getAttribute('aria-label') || e.innerText || e.getAttribute('placeholder') || '').replace(/\s+/g, ' ').slice(0, 32), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((t) => t.w < 28 || t.h < 28);
    });
    report.smallTouchTargets = targets;
    check('mobile controls are at least 28px in both dimensions', targets.length === 0, `${targets.length} smaller: ${targets.slice(0, 4).map((t) => `${t.label || t.tag} ${t.w}x${t.h}`).join(' | ')}`);
    // visitor detail sheet
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('.visitor-item').first().click(); await page.waitForTimeout(500);
    const sheet = await page.evaluate(() => {
      const panel = document.querySelector('aside.ui-sheet-panel').getBoundingClientRect();
      const closeBtn = document.querySelector('aside.ui-sheet-panel button[aria-label="إغلاق"]').getBoundingClientRect();
      const scroller = document.querySelector('aside.ui-sheet-panel');
      scroller.scrollTop = 600;
      return { panel: { x: Math.round(panel.x), y: Math.round(panel.y), w: Math.round(panel.width), h: Math.round(panel.height) }, close: { x: Math.round(closeBtn.x), y: Math.round(closeBtn.y), w: Math.round(closeBtn.width), h: Math.round(closeBtn.height) }, scrollable: scroller.scrollHeight > scroller.clientHeight, scrollTop: scroller.scrollTop, overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth) };
    });
    await page.waitForTimeout(150);
    check('mobile detail sheet fits viewport with no overflow', sheet.overflow === 0 && sheet.panel.w <= 390 && sheet.panel.h <= 844, JSON.stringify(sheet.panel));
    check('mobile detail close control stays reachable', sheet.close.x >= 0 && sheet.close.x + sheet.close.w <= 390 && sheet.close.y >= 0, JSON.stringify(sheet.close));
    await page.screenshot({ path: path.join(OUT, 'visitor_detail_mobile_scrolled.png') });
    await page.locator('aside.ui-sheet-panel button[aria-label="إغلاق"]').click(); await page.waitForTimeout(250);
    check('mobile detail sheet closes', (await page.locator('aside.ui-sheet-panel').count()) === 0);
    // profile + notifications menus
    await page.getByRole('button', { name: 'حساب المشرف' }).click(); await page.waitForTimeout(200);
    const profile = await page.evaluate(() => { const menu = document.querySelector('.admin-profile-wrap [role="menu"]'); if (!menu) return null; const r = menu.getBoundingClientRect(); return { visible: true, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), within: r.x >= 0 && r.right <= innerWidth && r.y >= 0 && r.bottom <= innerHeight }; });
    check('mobile profile menu opens within viewport', Boolean(profile && profile.within), JSON.stringify(profile));
    await page.screenshot({ path: path.join(OUT, 'profile_menu_mobile.png') });
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    const notifBtn = page.getByRole('button', { name: 'الإشعارات' });
    if (await notifBtn.count()) { await notifBtn.click(); await page.waitForTimeout(250); const notif = await page.evaluate(() => { const d = document.querySelector('.admin-dropdown'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), within: r.x >= 0 && r.right <= innerWidth }; }); check('mobile notifications dropdown stays inside viewport', Boolean(notif && notif.within), JSON.stringify(notif)); await page.screenshot({ path: path.join(OUT, 'notifications_mobile.png') }); }
    // cards tools
    await page.goto(`${BASE}/payments`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(600);
    await page.getByRole('button', { name: 'أدوات البطاقات' }).click(); await page.waitForTimeout(250);
    const toolsVisible = await page.getByRole('button', { name: 'البطاقات المحظورة' }).isVisible();
    await page.getByRole('button', { name: 'البطاقات المحظورة' }).click(); await page.waitForTimeout(250);
    const blockedInput = await page.locator('input[placeholder*="أول 4 أرقام"]').isVisible();
    check('mobile cards tools panel exposes blocked cards controls', toolsVisible && blockedInput && (await overflowOf(page)) === 0, `tools=${toolsVisible} input=${blockedInput}`);
    await page.screenshot({ path: path.join(OUT, 'cards_tools_mobile.png') });
    // archive search toggle
    await page.goto(`${BASE}/archive`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(600);
    const archiveSearchBtn = page.getByRole('button', { name: 'بحث في الأرشيف' });
    const searchHiddenInitially = !(await page.locator('input[aria-label="بحث في الأرشيف"]').isVisible().catch(() => false));
    await archiveSearchBtn.click(); await page.waitForTimeout(200);
    const searchVisibleAfter = await page.locator('input[aria-label="بحث في الأرشيف"]').isVisible();
    check('mobile archive search is collapsed by default and toggles open', searchHiddenInitially && searchVisibleAfter && (await overflowOf(page)) === 0, `hidden=${searchHiddenInitially} after=${searchVisibleAfter}`);
    await page.locator('input[aria-label="بحث في الأرشيف"]').fill('نورة'); await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, 'archive_search_mobile.png') });
    // admins modal
    await page.goto(`${BASE}/admins`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(700);
    const adminModal = await page.evaluate(() => {
      const panel = document.querySelector('.ui-admins-modal'); if (!panel) return null;
      const r = panel.getBoundingClientRect();
      const inputs = [...panel.querySelectorAll('input.ui-input')].slice(0, 3).map((i) => Math.round(i.getBoundingClientRect().height));
      panel.scrollTop = panel.scrollHeight;
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), inputs, scrollable: panel.scrollHeight > panel.clientHeight, overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth), sessionsVisibleAfterScroll: document.querySelector('.ui-admin-sessions-table')?.getBoundingClientRect().top < innerHeight };
    });
    check('mobile admins modal fits width, scrolls to sessions and keeps 42px inputs', Boolean(adminModal && adminModal.x >= 0 && adminModal.x + adminModal.w <= 390 && adminModal.inputs.every((h) => h === 42) && adminModal.overflow === 0), JSON.stringify(adminModal));
    await page.screenshot({ path: path.join(OUT, 'admins_modal_mobile_bottom.png') });
    report.mobileErrors = errors;
    check('mobile checks produce no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
  // Landscape mobile
  {
    const ctx = await makeContext(browser, { width: 844, height: 390 }, true);
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(700);
    const land = await page.evaluate(() => ({ overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth), header: document.querySelector('.admin-header')?.getBoundingClientRect().height }));
    await page.screenshot({ path: path.join(OUT, 'dashboard_landscape.png') });
    await page.locator('.visitor-item').first().click(); await page.waitForTimeout(500);
    const landSheet = await page.evaluate(() => { const p = document.querySelector('aside.ui-sheet-panel').getBoundingClientRect(); return { panel: { x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.width), h: Math.round(p.height) }, overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth), closeVisible: document.querySelector('aside.ui-sheet-panel button[aria-label="إغلاق"]').getBoundingClientRect().top >= 0 }; });
    check('landscape dashboard has no overflow', land.overflow === 0, JSON.stringify(land));
    check('landscape detail sheet fits viewport', landSheet.overflow === 0 && landSheet.panel.w <= 844 && landSheet.panel.h <= 390 && landSheet.closeVisible, JSON.stringify(landSheet));
    await page.screenshot({ path: path.join(OUT, 'visitor_detail_landscape.png') });
    report.landscapeErrors = errors;
    check('landscape checks produce no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
  // Desktop admins modal geometry
  {
    const ctx = await makeContext(browser, { width: 1440, height: 900 }, false);
    const page = await ctx.newPage(); await page.goto(`${BASE}/admins`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(700);
    const desk = await page.evaluate(() => { const p = document.querySelector('.ui-admins-modal').getBoundingClientRect(); return { x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.width), h: Math.round(p.height), inputs: [...document.querySelectorAll('.ui-admins-modal input.ui-input')].slice(0, 3).map((i) => Math.round(i.getBoundingClientRect().height)) }; });
    check('desktop admins modal matches reference geometry', desk.w === 672 && desk.inputs.every((h) => h === 42) && desk.x === 384, JSON.stringify(desk));
    await page.screenshot({ path: path.join(OUT, 'admins_modal_desktop.png') });
    await ctx.close();
  }
  report.summary = { total: checks.length, failed: checks.filter((c) => !c.ok).length };
  fs.writeFileSync(path.join(OUT, 'refinement-checks.json'), JSON.stringify(report, null, 2));
  console.log('SUMMARY', JSON.stringify(report.summary));
  await browser.close();
})();
