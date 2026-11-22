import { chromium } from '@playwright/test';

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });

const report = await page.evaluate(() => {
  const out = [];
  const walk = (el, depth) => {
    if (depth > 4) return;
    const r = el.getBoundingClientRect();
    if (r.width > 0) {
      out.push({
        depth,
        tag: el.tagName.toLowerCase(),
        cls: String(el.className).slice(0, 60),
        w: Math.round(r.width),
        right: Math.round(r.right),
      });
    }
    for (const child of el.children) walk(child, depth + 1);
  };
  const hero = document.querySelector('main section');
  if (hero) walk(hero.parentElement, 0);
  return out;
});

console.log(report.map((r) => `${'  '.repeat(r.depth)}${r.tag} w=${r.w} right=${r.right} .${r.cls}`).join('\n'));
await browser.close();
