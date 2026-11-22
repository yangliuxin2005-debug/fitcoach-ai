import { chromium } from '@playwright/test';

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });

const result = await page.evaluate(() => {
  const scrollW = () => document.documentElement.scrollWidth;
  const hero = document.querySelector('main section');
  const wrapper = hero?.querySelector('.relative');
  const baseline = scrollW();
  const findings = [];

  const test = (el, label) => {
    const prev = el.style.display;
    el.style.display = 'none';
    const after = scrollW();
    el.style.display = prev;
    if (after < baseline) findings.push({ label, after });
  };

  if (wrapper) {
    [...wrapper.children].forEach((child, i) =>
      test(child, `child#${i} ${child.tagName}.${String(child.className).slice(0, 40)}`),
    );
  }
  const ul = wrapper?.querySelector('ul');
  if (ul) {
    [...ul.children].forEach((li, i) => test(li, `li#${i}`));
  }
  const rows = wrapper?.querySelectorAll('li');
  rows?.forEach((li, i) => {
    [...li.children].forEach((span, j) => test(span, `li${i} > span${j}`));
  });

  return { baseline, findings };
});

console.log(JSON.stringify(result, null, 2));
await browser.close();
