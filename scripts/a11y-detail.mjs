import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const browser = await chromium.launch({ channel: 'msedge' });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });

const result = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
for (const violation of result.violations) {
  console.log(`\n### ${violation.id} (${violation.impact}) ×${violation.nodes.length}`);
  for (const node of violation.nodes) {
    console.log(' target:', node.target.join(' '));
    console.log(' html:', node.html.slice(0, 300));
    console.log(' why:', node.failureSummary?.replace(/\n/g, ' | ').slice(0, 300));
  }
}
await browser.close();
