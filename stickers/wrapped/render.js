const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto('file://' + process.argv[2] + '/wrapped.html');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(800);
  for (let i = 1; i <= 7; i++) await p.locator('#p' + i).screenshot({ path: process.argv[3] + `/moveby-wrapped-0${i}.png` });
  await b.close();
})();
