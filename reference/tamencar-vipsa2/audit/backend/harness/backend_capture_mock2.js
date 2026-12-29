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
    if (u.pathname === '/breinit' && req.method() === 'GET') {
      rec.fulfilledByAudit = true; apiLogs.push(rec);
      await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': 'https://tamencar-vipsa2.web.app', 'access-control-allow-credentials': 'true', 'vary': 'Origin' }, body: 'true' });
      return;
    }
    rec.abortedByAudit = true; apiLogs.push(rec); await route.abort();
  });
  await page.route('https://www.google.com/recaptcha/**', route => route.abort());
  await page.goto('https://tamencar-vipsa2.web.app/', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(e => errors.push('goto:'+String(e).slice(0,100)));
  await page.waitForTimeout(5000);
  const bodyText = (await page.locator('body').innerText().catch(()=>'' )).slice(0,300);
  const ls = await page.evaluate(() => { try { return { keys: Object.keys(localStorage), uuid: localStorage.getItem('salama_client_uuid'), token: sessionStorage.getItem('salama_api_session_token') }; } catch(e) { return {err:String(e)}; } });
  console.log(JSON.stringify({apiLogs, errors, bodyText, storage: ls}, null, 1));
  await browser.close();
})();
