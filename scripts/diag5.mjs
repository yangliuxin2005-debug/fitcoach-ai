import { chromium } from '@playwright/test';

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });

const result = await page.evaluate(() => {
  const scrollW = () => document.documentElement.scrollWidth;
  const pageDiv = document.querySelector('main > div');
  const grid = [...(pageDiv?.children ?? [])][2];
  const baseline = scrollW();
  const findings = [];

  const test = (el, label) => {
    const prev = el.style.display;
    el.style.display = 'none';
    const after = scrollW();
    el.style.display = prev;
    findings.push({ label, after, helped: after < baseline, w: Math.round(el.getBoundingClientRect().width) });
  };

  [...grid.children].forEach((child, i) =>
    test(child, `grid>child#${i} .${String(child.className).slice(0, 28)}`),
  );

  findings.push({ label: 'grid width', after: 0, helped: false, w: Math.round(grid.getBoundingClientRect().width) });

  return { baseline, findings };
});

console.log(JSON.stringify(result, null, 2));
await browser.close();
