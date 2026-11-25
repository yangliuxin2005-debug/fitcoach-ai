import { chromium } from '@playwright/test';

const BASE = 'http://localhost:5173';
const METRICS_KEY = 'fitpilot:metrics';
const TRAINING_KEY = 'fitpilot:training';

const pad = (n) => String(n).padStart(2, '0');
const key = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const now = new Date();
const today = key(now);
const yesterday = key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));

const browser = await chromium.launch({ channel: 'msedge' });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));

const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass, detail });
const dialog = () => page.getByRole('dialog');

async function addMetric({ date, weight, waist }) {
  await page.getByRole('button', { name: '记录数据' }).click();
  await dialog().waitFor();
  if (date) await dialog().getByLabel('测量日期').fill(date);
  if (weight !== undefined) await dialog().getByLabel('体重').fill(String(weight));
  if (waist !== undefined) await dialog().getByLabel('腰围').fill(String(waist));
  await dialog().getByRole('button', { name: '保存记录' }).click();
  await page.waitForTimeout(300);
}

async function run() {
  await page.goto(`${BASE}/progress`, { waitUntil: 'networkidle' });
  await page.evaluate((k) => localStorage.removeItem(k), METRICS_KEY);
  await page.reload({ waitUntil: 'networkidle' });

  // 1. 空态
  check('空数据时显示未记录', await page.getByText('未记录').first().isVisible());
  check('空图表提示', await page.getByText('还没有体重数据').isVisible());
  check('空围度提示', await page.getByText('还没有围度记录').isVisible());

  // 2. 新增体重
  await addMetric({ weight: 72.4 });
  check('记录后当前体重更新', await page.getByText('72.4').first().isVisible());

  // 3. 历史日期补记 → 出现图表
  await addMetric({ date: yesterday, weight: 72.9 });
  const chart = await page.locator('.recharts-surface').first().isVisible();
  check('两条记录后出现趋势图', chart);

  // 4. 图表/表格切换，数据一致
  await page.getByRole('button', { name: '看数据' }).first().click();
  const tableWeight = await page.getByRole('cell', { name: '72.9' }).first().isVisible();
  check('表格显示历史体重', tableWeight);
  await page.getByRole('button', { name: '看图表' }).first().click();

  // 5. 时间范围切换（URL 同步）
  await page.getByRole('button', { name: '7 天' }).click();
  await page.waitForTimeout(200);
  check('时间范围写入 URL', page.url().includes('range=7'), page.url());

  // 6. 同日多次测量取最后一次
  await addMetric({ weight: 71.8 });
  await page.waitForTimeout(200);
  const latestShown = await page.getByText('71.8').first().isVisible();
  check('同日多次测量取最后一次', latestShown);

  // 7. 编辑历史记录
  await page.getByRole('button', { name: '编辑' }).first().click();
  await dialog().getByLabel('体重').fill('71.5');
  await dialog().getByRole('button', { name: '保存修改' }).click();
  await page.waitForTimeout(300);
  check('编辑后数值更新', await page.getByText('71.5').first().isVisible());

  // 8. 删除记录
  await page.getByRole('button', { name: '编辑' }).first().click();
  await dialog().getByRole('button', { name: '删除' }).click();
  await dialog().getByRole('button', { name: '确认删除' }).click();
  await page.waitForTimeout(300);
  const afterDelete = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).state.entries.length, METRICS_KEY);
  check('删除后只剩 2 条（同日多次测量各自独立）', afterDelete === 2, String(afterDelete));

  // 9. 围度记录
  await addMetric({ waist: 79.2 });
  check('围度表出现腰围', await page.getByRole('cell', { name: /腰围/ }).first().isVisible());

  // 10. 刷新持久化
  const before = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).state.entries.length, METRICS_KEY);
  await page.reload({ waitUntil: 'networkidle' });
  const after = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).state.entries.length, METRICS_KEY);
  check('刷新后记录保留', before === after && after >= 2, `${before}->${after}`);

  // 11. Dashboard 联动
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const dashWeight = await page.locator('section', { hasText: '体重' }).first().textContent();
  check('Dashboard 显示真实体重', Boolean(dashWeight?.includes('71.5') || dashWeight?.includes('72')), dashWeight?.slice(0, 40) ?? '');

  // 12. 训练数据不受影响
  await page.evaluate((k) => {
    localStorage.setItem(k, JSON.stringify({ state: { records: {} }, version: 1 }));
  }, TRAINING_KEY);
  await page.goto(`${BASE}/progress`, { waitUntil: 'networkidle' });
  await addMetric({ weight: 73 });
  const trainingRaw = await page.evaluate((k) => localStorage.getItem(k), TRAINING_KEY);
  check('身体数据写入不影响训练记录键', Boolean(trainingRaw), trainingRaw?.slice(0, 30) ?? '');

  // 13. 375px
  const mobile = await browser.newContext({ viewport: { width: 375, height: 812 }, locale: 'zh-CN' });
  const mp = await mobile.newPage();
  await mp.goto(`${BASE}/progress`, { waitUntil: 'networkidle' });
  const width = await mp.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  check('375px 数据页无横向溢出', width.scrollWidth === width.clientWidth, `${width.scrollWidth}/${width.clientWidth}`);
  await mobile.close();
}

await run();
await browser.close();

let failed = 0;
for (const result of results) {
  if (!result.pass) failed += 1;
  console.log(`${result.pass ? 'PASS' : 'FAIL'}  ${result.name}${result.detail ? `  (${result.detail})` : ''}`);
}
console.log(`\n${results.length - failed}/${results.length} passed, page errors: ${errors.length}`);
if (errors.length) console.log(errors.join('\n'));
process.exit(failed === 0 && errors.length === 0 ? 0 : 1);
