import { chromium } from '@playwright/test';

const BASE = 'http://localhost:5173';
const NUTRITION_KEY = 'fitpilot:nutrition';
const TRAINING_KEY = 'fitpilot:training';

const pad = (n) => String(n).padStart(2, '0');
const now = new Date();
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const yesterday = (() => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
})();

const browser = await chromium.launch({ channel: 'msedge' });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));

const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass, detail });
const dialog = () => page.getByRole('dialog');
const mealBlock = (label) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name: label, exact: true }) }).last();
const kcalText = async () => (await page.getByTestId('kcal-total').textContent())?.replace(/,/g, '');

async function addFood({ meal = '早餐', name, amount = '100', unit = 'g', kcal, protein = '0', carbs = '0', fat = '0' }) {
  await mealBlock(meal).getByRole('button', { name: '添加' }).click();
  await dialog().waitFor();
  await dialog().getByLabel('食物名称').fill(name);
  await dialog().getByLabel('数量').fill(amount);
  await dialog().getByLabel('单位').selectOption(unit);
  await dialog().getByLabel('热量').fill(String(kcal));
  await dialog().getByLabel('蛋白质').fill(protein);
  await dialog().getByLabel('碳水').fill(carbs);
  await dialog().getByLabel('脂肪').fill(fat);
  await dialog().getByRole('button', { name: '添加' }).click();
  await page.waitForTimeout(250);
}

async function run() {
  await page.goto(`${BASE}/nutrition`, { waitUntil: 'networkidle' });
  await page.evaluate((key) => localStorage.removeItem(key), NUTRITION_KEY);
  await page.reload({ waitUntil: 'networkidle' });

  // 1. 空态：没有目标、没有记录
  check('无目标时显示设置入口', await page.getByText('还没有设置每日营养目标').isVisible());
  check('空餐显示未记录', (await page.getByText('还没有记录这一餐。').count()) === 4, String(await page.getByText('还没有记录这一餐。').count()));
  check('空一天提示', await page.getByText('这一天还没有任何饮食记录').isVisible());

  // 2. 手动设置目标
  await page.getByRole('button', { name: '手动设置' }).click();
  await dialog().getByLabel('热量').fill('2200');
  await dialog().getByLabel('蛋白质').fill('150');
  await dialog().getByLabel('碳水').fill('240');
  await dialog().getByLabel('脂肪').fill('60');
  await dialog().getByLabel('饮水').fill('2500');
  await dialog().getByRole('button', { name: '保存目标' }).click();
  await page.waitForTimeout(250);
  check('保存目标后显示已摄入/目标', await page.getByText('/ 2,200 kcal').isVisible());

  // 3. 添加食物 → 汇总
  await addFood({ name: '燕麦', amount: '60', kcal: 220, protein: '8', carbs: '38', fat: '4' });
  check('添加食物后热量 = 220', (await kcalText()) === '220', await kcalText());

  await addFood({ name: '鸡蛋', amount: '2', unit: '个', kcal: 140, protein: '12', carbs: '1', fat: '10' });
  check('多食物累加 = 360', (await kcalText()) === '360', await kcalText());

  // 4. 编辑食物
  await page.getByRole('button', { name: /燕麦/ }).click();
  await dialog().getByLabel('热量').fill('250');
  await dialog().getByRole('button', { name: '保存修改' }).click();
  await page.waitForTimeout(250);
  check('编辑后合计 = 390', (await kcalText()) === '390', await kcalText());

  // 5. 删除食物（二次确认）
  await page.getByRole('button', { name: /鸡蛋/ }).click();
  await dialog().getByRole('button', { name: '删除' }).click();
  await dialog().getByRole('button', { name: '确认删除' }).click();
  await page.waitForTimeout(250);
  check('删除后合计 = 250', (await kcalText()) === '250', await kcalText());

  // 6. 饮水 ±250
  await page.getByRole('button', { name: '添加饮水 250 ml' }).click();
  await page.waitForTimeout(150);
  check('饮水 +250', (await page.getByTestId('water-total').textContent()) === '250 ml', await page.getByTestId('water-total').textContent());
  await page.getByRole('button', { name: '减少 250 毫升饮水' }).click();
  await page.waitForTimeout(150);
  check('饮水 -250', (await page.getByTestId('water-total').textContent()) === '0 ml');

  // 7. 日期隔离
  await page.getByRole('button', { name: '前一天' }).click();
  await page.waitForTimeout(250);
  check('切到昨天后无记录', (await page.getByTestId('kcal-total').textContent()) === '0');
  check('昨天显示空餐', await page.getByText('还没有记录这一餐。').first().isVisible());
  await page.getByRole('button', { name: '回到今天' }).click();
  await page.waitForTimeout(250);
  check('回到今天记录仍在', (await kcalText()) === '250');

  // 8. 刷新持久化
  await page.reload({ waitUntil: 'networkidle' });
  check('刷新后目标与记录保留', (await kcalText()) === '250' && (await page.getByText('/ 2,200 kcal').isVisible()));

  // 9. Dashboard 联动
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const dash = await page.locator('section', { hasText: '今日营养' }).first().textContent();
  check('Dashboard 显示真实摄入', Boolean(dash?.includes('250')), dash?.slice(0, 40) ?? '');
  check('Dashboard 显示饮水', await page.getByText('0.0 / 2.5 L').isVisible().catch(() => false));

  // 10. 训练数据未受影响
  await page.evaluate((key) => {
    localStorage.setItem(key, JSON.stringify({ state: { records: {} }, version: 1 }));
  }, TRAINING_KEY);
  await page.goto(`${BASE}/nutrition`, { waitUntil: 'networkidle' });
  await addFood({ name: '米饭', kcal: 300 });
  const trainingRaw = await page.evaluate((key) => localStorage.getItem(key), TRAINING_KEY);
  check('饮食写入不影响训练记录键', Boolean(trainingRaw));

  // 11. 375px
  const mobile = await browser.newContext({ viewport: { width: 375, height: 812 }, locale: 'zh-CN' });
  const mp = await mobile.newPage();
  await mp.goto(`${BASE}/nutrition`, { waitUntil: 'networkidle' });
  const width = await mp.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  check('375px 饮食页无横向溢出', width.scrollWidth === width.clientWidth, `${width.scrollWidth}/${width.clientWidth}`);
  await mobile.close();

  void today;
  void yesterday;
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
