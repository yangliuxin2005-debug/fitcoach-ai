import { chromium } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs/promises';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const OUT = path.resolve(process.env.SHOT_DIR ?? '../.shots');

const todayIndex = (new Date().getDay() + 6) % 7;

const routes = [
  ['/', 'dashboard'],
  ['/training', 'training'],
  ['/training?view=calendar', 'calendar'],
  [`/training/day/${todayIndex}`, 'workout-day'],
  ['/nutrition', 'nutrition'],
  ['/progress', 'progress'],
  ['/coach', 'coach'],
  ['/profile', 'profile'],
  ['/nope', 'not-found'],
];

const viewports = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'tablet', width: 834, height: 1000 },
  { name: 'mobile', width: 375, height: 812 },
];

await fs.mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge' });
const results = [];

for (const vp of viewports) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
    locale: 'zh-CN',
  });
  const page = await context.newPage();

  for (const [route, name] of routes) {
    const errors = [];
    const onConsole = (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 300));
    };
    const onPageError = (err) => errors.push(String(err).slice(0, 300));
    page.on('console', onConsole);
    page.on('pageerror', onPageError);

    await page.goto(BASE + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);

    const metrics = await page.evaluate(() => {
      const doc = document.documentElement;
      const width = doc.clientWidth;
      const offenders = [];
      for (const el of document.querySelectorAll('body *')) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.right > width + 1) {
          offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 80)}`);
          if (offenders.length >= 6) break;
        }
      }
      return {
        scrollWidth: doc.scrollWidth,
        clientWidth: width,
        ratio: +(doc.scrollWidth / width).toFixed(3),
        h1: document.querySelector('h1')?.textContent?.trim() ?? null,
        offenders,
      };
    });

    await page.screenshot({ path: path.join(OUT, `${name}-${vp.name}.png`), fullPage: false });

    page.off('console', onConsole);
    page.off('pageerror', onPageError);

    results.push({ viewport: vp.name, route, ...metrics, errors });
  }

  await context.close();
}

await browser.close();
await fs.writeFile(path.join(OUT, 'smoke-report.json'), JSON.stringify(results, null, 2), 'utf8');

const bad = results.filter((r) => r.ratio > 1.001 || r.errors.length > 0);
for (const r of results) {
  const flag = r.ratio > 1.001 ? `OVERFLOW x${r.ratio}` : r.errors.length ? 'ERRORS' : 'ok';
  console.log(
    `${r.viewport.padEnd(8)} ${r.route.padEnd(18)} ${String(r.scrollWidth).padStart(5)}px  ${flag}`,
  );
  if (r.offenders.length) console.log(`         offenders: ${r.offenders.slice(0, 3).join(' | ')}`);
  if (r.errors.length) console.log(`         errors: ${r.errors.slice(0, 2).join(' | ')}`);
}
console.log(`\n${bad.length === 0 ? 'PASS' : 'FAIL'} — ${bad.length} problem route(s)`);

