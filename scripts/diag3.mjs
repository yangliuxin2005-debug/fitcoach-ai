import { chromium } from '@playwright/test';

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });

const result = await page.evaluate(() => {
  const scrollW = () => document.documentElement.scrollWidth;
  const main = document.querySelector('main');
  const baseline = scrollW();
  const findings = [];

  const test = (el, label) => {
    const prev = el.style.display;
    el.style.display = 'none';
    const after = scrollW();
    el.style.display = prev;
    findings.push({ label, after, helped: after < baseline });
  };

  [...(main?.children ?? [])].forEach((child, i) =>
    test(child, `main>child#${i} ${child.tagName}.${String(child.className).slice(0, 30)}`),
  );

  const grid = main?.querySelector('.grid');
  [...(grid?.children ?? [])].forEach((child, i) =>
    test(child, `grid>child#${i} ${child.className.slice(0, 40)}`),
  );

  return { baseline, mainWidth: main?.getBoundingClientRect().width, findings };
});

console.log(JSON.stringify(result, null, 2));
await browser.close();
