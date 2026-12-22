const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 512, height: 512 } }); await p.goto('file://' + __dirname + '/all.html');
  for (const el of await p.$$('svg')) await el.screenshot({ path: __dirname + '/mask/' + (await el.getAttribute('id')) + '.png' }); await b.close(); })();
