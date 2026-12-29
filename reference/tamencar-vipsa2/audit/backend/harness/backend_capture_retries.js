const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ locale: 'ar-SA' });
  const page = await context.newPage();
  const start = Date.now(); const logs = [];
  await page.route('https://doctamworkerme.mysemitgo.workers.dev/**', async route => {
    const req = route.request();
    logs.push({t: Date.now()-start, method: req.method(), url: req.url()});
    await route.continue();
  });
  await page.goto('https://tamencar-vipsa2.web.app/', { waitUntil:'domcontentloaded', timeout:30000 }).catch(()=>{});
  await page.waitForTimeout(6000);
  console.log(JSON.stringify(logs, null, 1));
  await browser.close();
})();
