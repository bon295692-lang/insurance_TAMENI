const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ locale: 'ar-SA' });
  const page = await context.newPage();
  const apiLogs = [];
  const errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0,200)));
  await page.route('https://doctamworkerme.mysemitgo.workers.dev/**', async route => {
    const req = route.request();
    const rec = {
      method: req.method(), url: req.url(),
      headers: await req.allHeaders(),
      postData: req.postData(),
      resourceType: req.resourceType(),
    };
    apiLogs.push(rec);
    if (['GET','HEAD','OPTIONS'].includes(req.method())) {
      try { await route.continue(); } catch (e) { rec.continueError = String(e).slice(0,100); }
    } else {
      rec.abortedByAudit = true;
      try { await route.abort(); } catch (e) {}
    }
  });
  const requests = [];
  page.on('request', req => { if (req.url().includes('doctamworkerme')) requests.push({method:req.method(),url:req.url()}); });
  await page.goto('https://tamencar-vipsa2.web.app/', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(e => errors.push('goto:'+String(e).slice(0,100)));
  await page.waitForTimeout(3000);
  const bodyText = (await page.locator('body').innerText().catch(()=>'' )).slice(0,500);
  const cookies = await context.cookies();
  console.log(JSON.stringify({apiLogs, requests, errors, bodyText: bodyText.slice(0,300), cookies: cookies.map(c=>({name:c.name,domain:c.domain,path:c.path,httpOnly:c.httpOnly,secure:c.secure,sameSite:c.sameSite,expires:c.expires>0?Math.round(c.expires):0}))}, null, 1));
  await browser.close();
})();
