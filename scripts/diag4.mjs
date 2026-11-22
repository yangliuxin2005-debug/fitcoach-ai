import { chromium } from '@playwright/test';

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });

const result = await page.evaluate(() => {
  const scrollW = () => document.documentElement.scrollWidth;
  const root = document.querySelector('#root');
  const pageDiv = root?.querySelector('main > div');
  const baseline = scrollW();
  const findings = [];

  const test = (el, label) => {
    const prev = el.style.display;
    el.style.display = 'none';
    const after = scrollW();
    el.style.display = prev;
    findings.push({ label, after, helped: after < baseline });
  };

  [...(pageDiv?.children ?? [])].forEach((child, i) =>
    test(child, `page>child#${i} ${child.tagName}.${String(child.className).slice(0, 24)}`),
  );

  const header = pageDiv?.querySelector('header');
  [...(header?.children ?? [])].forEach((child, i) =>
    test(child, `header>child#${i} ${child.tagName}`),
  );

  const strip = pageDiv?.querySelector('ol');
  [...(strip?.children ?? [])].forEach((li, i) => test(li, `strip li#${i}`));

  return {
    baseline,
    findings,
    headerWidth: header?.getBoundingClientRect().width,
    stripWidth: strip?.getBoundingClientRect().width,
  };
});

console.log(JSON.stringify(result, null, 2));
await browser.close();
