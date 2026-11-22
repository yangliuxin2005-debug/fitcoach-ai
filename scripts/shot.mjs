import { chromium } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs/promises';

const route = process.argv[2] ?? '/';
const name = process.argv[3] ?? 'page';
const width = Number(process.argv[4] ?? 1440);
const height = Number(process.argv[5] ?? 1000);
const full = process.argv[6] === 'full';

const OUT = path.resolve('../.shots');
await fs.mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text().slice(0, 200));
});
await page.goto(`http://localhost:5173${route}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(OUT, `${name}-${width}.png`), fullPage: full });
const size = await page.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
  height: document.documentElement.scrollHeight,
}));
console.log(JSON.stringify({ route, width, ...size, errors }, null, 2));
await browser.close();
