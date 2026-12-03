const { chromium } = require('playwright');
(async () => {
  const d = process.argv[2];
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + d + '/assets.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  for (const id of ['bg','mask','frame','c1','c2','c3','c4','c5','end'])
    await p.locator('#' + id).screenshot({ path: d + '/' + id + '.png', omitBackground: true });
  await b.close();
})();
