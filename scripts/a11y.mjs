import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const BASE = 'http://localhost:5173';
const todayIndex = (new Date().getDay() + 6) % 7;
const routes = [
  '/',
  '/training',
  '/training?view=calendar',
  `/training/day/${todayIndex}`,
  '/nutrition',
  '/progress',
  '/coach',
  '/profile',
];
const viewports = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'mobile', width: 375, height: 812 },
];

const browser = await chromium.launch({ channel: 'msedge' });
const rows = [];

for (const vp of viewports) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const page = await context.newPage();
  for (const route of routes) {
    await page.goto(BASE + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    rows.push({
      viewport: vp.name,
      route,
      violations: result.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.length,
        target: v.nodes[0]?.target?.join(' ') ?? '',
        html: v.nodes[0]?.html ?? '',
        why: v.nodes[0]?.failureSummary?.replace(/\n/g, ' | ').slice(0, 240) ?? '',
      })),
    });
  }
  await context.close();
}

await browser.close();

let total = 0;
for (const row of rows) {
  if (row.violations.length === 0) {
    console.log(`PASS  ${row.viewport.padEnd(8)} ${row.route}`);
    continue;
  }
  total += row.violations.length;
  console.log(`FAIL  ${row.viewport.padEnd(8)} ${row.route}`);
  for (const v of row.violations) {
    console.log(`      ${v.impact} ${v.id} ×${v.nodes}  ${v.target}`);
    console.log(`        html: ${v.html.slice(0, 200)}`);
    console.log(`        why: ${v.why}`);
  }
}
console.log(`\n${rows.filter((r) => r.violations.length === 0).length}/${rows.length} route/viewport combos clean; ${total} violation groups`);
process.exit(total === 0 ? 0 : 1);
