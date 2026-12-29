const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ locale: 'ar-SA' });
  await context.addInitScript(() => {
    window.grecaptcha = { ready: (cb) => { try { cb(); } catch(e){} }, execute: () => Promise.resolve('audit-stub-token') };
  });
  const page = await context.newPage();
  const apiLogs = []; const errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0,200)));
  await page.route('https://doctamworkerme.mysemitgo.workers.dev/**', async route => {
    const req = route.request(); const u = new URL(req.url());
    const rec = { method: req.method(), path: u.pathname + u.search, headers: await req.allHeaders(), postData: req.postData() };
    if (apiLogs.length < 40) apiLogs.push(rec);
    if (u.pathname === '/breinit' && req.method() === 'GET') {
      rec.fulfilledByAudit = true;
      await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': 'https://tamencar-vipsa2.web.app', 'access-control-allow-credentials': 'true', 'vary': 'Origin' }, body: 'true' });
      return;
    }
    if (u.pathname === '/api/user/init' && req.method() === 'POST') {
      rec.fulfilledByAudit = true;
      const now = new Date().toISOString();
      const body = JSON.stringify({ userInfo: { uuid: 'audit-mock-uuid-0000', visitTime: now, firstVisit: true, ip: '127.0.0.1', country: 'Saudi Arabia', countryCode: 'SA' }, isChatEnabled: true, blockedCardPrefixes: [] });
      await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': 'https://tamencar-vipsa2.web.app', 'access-control-allow-credentials': 'true', 'vary': 'Origin' }, body });
      return;
    }
    rec.abortedByAudit = true;
    await route.abort();
  });
  await page.route('https://www.google.com/recaptcha/**', route => route.abort());
  await page.goto('https://tamencar-vipsa2.web.app/', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(e => errors.push('goto:'+String(e).slice(0,100)));
  await page.waitForTimeout(5000);
  const bodyText = (await page.locator('body').innerText().catch(()=>'' )).slice(0,250);
  console.log(JSON.stringify({apiLogs, errors, bodyText}, null, 1));
  await browser.close();
})();
