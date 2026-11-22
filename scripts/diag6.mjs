import { chromium } from '@playwright/test';

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });

const result = await page.evaluate(() => {
  const scrollW = () => document.documentElement.scrollWidth;
  const pageDiv = document.querySelector('main > div');
  const grid = [...pageDiv.children][2];
  const baseline = scrollW();
  const hits = [];

  const all = grid.querySelectorAll('*');
  for (const el of all) {
    const prev = el.style.display;
    el.style.display = 'none';
    const after = scrollW();
    el.style.display = prev;
    if (after < baseline) {
      hits.push({
        tag: el.tagName.toLowerCase(),
        cls: String(el.className).slice(0, 70),
        text: (el.textContent ?? '').trim().slice(0, 40),
        after,
        depth: (() => {
          let d = 0;
          let n = el;
          while (n !== grid) {
            n = n.parentElement;
            d++;
          }
          return d;
        })(),
      });
    }
  }
  return { baseline, hits };
});

console.log(JSON.stringify(result, null, 2));
await browser.close();
