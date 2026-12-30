// Local browser-only test. Run from bluehost/studio after build.py.
import {strict as assert} from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => {
    const url = new URL(r.request().url());
    if (url.hostname !== 'test.invalid') return r.abort();
    if (url.pathname === '/designer') {
      return r.fulfill({body:fs.readFileSync('release/free.html','utf8').replaceAll('%%CHECKED%%',''),contentType:'text/html'});
    }
    const file = 'tests/' + path.basename(url.pathname);
    if (file.endsWith('.js') && fs.existsSync(file)) return r.fulfill({path:file,contentType:'text/javascript'});
    return r.fulfill({json:{}});
  });
  for (const d of [35,55]) {
    await page.goto('https://test.invalid/designer');
    await page.click('[data-kind="r'+d+'"]');
    await page.click('[data-act="apply"]');
    const png = await page.evaluate(() => {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = c.height = 768;
      // Opposite colours make stale cached edges after a rotation visible.
      g.fillStyle = '#f00000'; g.fillRect(0,0,384,768);
      g.fillStyle = '#0010d0'; g.fillRect(384,0,384,768);
      return c.toDataURL().split(',')[1];
    });
    await page.setInputFiles('#csFiles',{name:'split.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
    await page.locator('#csSources button').first().waitFor();
    await page.getByText(/칼선 밖으로 배경을/).first().waitFor();
    const check = () => page.evaluate(d => {
      const a=window.cncEditorAdapter, cells=a.getTemplateCells();
      const c=createOutputCanvas(), ctx=c.getContext('2d');
      const pixel=(x,y)=>Array.from(ctx.getImageData(Math.floor(a.mmToPx(x)),Math.floor(a.mmToPx(y)),1,1).data.slice(0,3));
      const r=d/2, p=cells[0], q=cells[1], mid=(p.x+q.x)/2;
      const x=delta=>pixel(p.x+delta,p.y);
      return {width:c.width,height:c.height,count:cells.length,
        right:x(r+1),over:x(-r-2.2),left:x(-r-1.8),
        seam:[pixel(mid-.15,p.y),pixel(mid+.15,p.y)],
        size:cells.every(v=>v.diameter===d)};
    },d);
    const red=[240,0,0], blue=[0,16,208], white=[255,255,255];
    const expect=(a,b)=>({width:2480,height:3508,count:d===35?35:12,
      right:b,over:white,left:a,seam:d===35?[b,a]:[white,white],size:true});
    assert.deepEqual(await check(),expect(red,blue));
    await page.click('[data-act="right"]');
    await page.click('[data-act="right"]');
    assert.deepEqual(await check(),expect(blue,red));
    console.log('PASS',d,'mm: background only, outer limit, shared gap and 180-degree rotation');
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
