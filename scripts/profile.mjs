import { chromium } from '@playwright/test';

const BASE = 'http://localhost:5173';
const PROFILE_KEY = 'fitpilot:profile';
const TRAINING_KEY = 'fitpilot:training';

const browser = await chromium.launch({ channel: 'msedge' });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));

const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass, detail });

async function run() {
  await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle' });
  await page.evaluate((key) => localStorage.removeItem(key), PROFILE_KEY);
  await page.reload({ waitUntil: 'networkidle' });

  // 1. 空档案：不编造数据
  const emptyName = await page.getByLabel('称呼').inputValue();
  const emptyState = await page.getByText('还没有填写档案').isVisible();
  check('空档案显示未填写状态', emptyName === '' && emptyState);

  // 2. 校验：必填与范围
  await page.getByLabel('称呼').fill('林岸');
  await page.getByLabel('身高').fill('178');
  await page.getByLabel('年龄').fill('8');
  await page.getByRole('button', { name: '保存档案' }).click();
  check('年龄越界被拦截', await page.getByText('请输入 14–90 岁之间的年龄').isVisible());

  await page.getByLabel('年龄').fill('28');
  await page.getByLabel('身高').fill('999');
  await page.getByRole('button', { name: '保存档案' }).click();
  check('身高越界被拦截', await page.getByText('请输入 120–230 cm 之间的身高').isVisible());

  // 3. 保存成功 + toast
  await page.getByLabel('身高').fill('178');
  await page.getByRole('button', { name: '保存档案' }).click();
  await page.locator('[role="status"]').filter({ hasText: '个人档案已保存' }).first().waitFor({ timeout: 3000 });
  check('保存成功提示', await page.getByText('档案已保存到本机').isVisible());

  // 4. 刷新持久化
  await page.reload({ waitUntil: 'networkidle' });
  const persisted = {
    name: await page.getByLabel('称呼').inputValue(),
    age: await page.getByLabel('年龄').inputValue(),
    height: await page.getByLabel('身高').inputValue(),
  };
  check(
    '刷新后档案完整保留',
    persisted.name === '林岸' && persisted.age === '28' && persisted.height === '178',
    JSON.stringify(persisted),
  );

  // 5. 修改目标与偏好后仍持久化
  await page.getByLabel('主要目标').selectOption('fat_loss');
  await page.getByLabel('日常活动水平').selectOption('light');
  await page.getByRole('checkbox', { name: '杠铃' }).click();
  await page.getByLabel('每日饮食预算').fill('80');
  await page.getByRole('button', { name: '保存档案' }).click();
  await page.waitForTimeout(300);
  await page.reload({ waitUntil: 'networkidle' });
  const goal = await page.getByLabel('主要目标').inputValue();
  const activity = await page.getByLabel('日常活动水平').inputValue();
  const budget = await page.getByLabel('每日饮食预算').inputValue();
  const equipmentChecked = await page.getByRole('checkbox', { name: '杠铃' }).getAttribute('aria-checked');
  check(
    '目标 / 活动水平 / 预算 / 器材均持久化',
    goal === 'fat_loss' && activity === 'light' && budget === '80' && equipmentChecked === 'true',
    `${goal}/${activity}/${budget}/${equipmentChecked}`,
  );

  // 6. 未保存变更提示
  await page.getByLabel('称呼').fill('临时修改');
  const dirtyHint = await page.getByText('有未保存的修改', { exact: true }).isVisible();
  check('未保存时提示且可撤销', dirtyHint);
  await page.getByRole('button', { name: '撤销' }).click();
  check('撤销恢复为已保存值', (await page.getByLabel('称呼').inputValue()) === '林岸');

  // 7. 清空档案需要二次确认
  await page.getByRole('button', { name: '清空档案' }).click();
  await page.getByRole('dialog').waitFor();
  check('清空按钮先弹确认', await page.getByRole('dialog').getByText('清空个人档案？').isVisible());
  await page.getByRole('button', { name: '取消' }).click();
  check('取消后档案不变', (await page.getByLabel('称呼').inputValue()) === '林岸');

  // 8. 训练数据不受影响（独立 storage key）
  await page.evaluate((key) => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    localStorage.setItem(
      key,
      JSON.stringify({
        state: {
          records: {
            [date]: {
              date,
              sessions: [
                { id: 'x1', source: 'manual', activityType: 'strength', durationMinutes: 30, completedAt: new Date().toISOString() },
              ],
            },
          },
        },
        version: 1,
      }),
    );
  }, TRAINING_KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '清空档案' }).click();
  await page.getByRole('button', { name: '确认清空' }).click();
  await page.waitForTimeout(300);
  const clearedName = await page.getByLabel('称呼').inputValue();
  const trainingRaw = await page.evaluate((key) => localStorage.getItem(key), TRAINING_KEY);
  const trainingKept = Boolean(trainingRaw && JSON.parse(trainingRaw).state.records);
  check('清空档案后表单为空', clearedName === '');
  check('清空档案不影响训练记录', trainingKept);

  // 9. 损坏数据：不崩溃并回退默认值
  await page.evaluate((key) => localStorage.setItem(key, '{"state":{"profile":"broken"},"version":1}'), PROFILE_KEY);
  await page.reload({ waitUntil: 'networkidle' });
  const afterCorrupt = await page.getByLabel('称呼').inputValue();
  const noCrash = await page.getByRole('heading', { name: '我的档案' }).isVisible();
  check('损坏数据不崩溃且回退为空档案', noCrash && afterCorrupt === '', afterCorrupt);

  // 10. 响应式：375px 无横向溢出
  const mobile = await browser.newContext({ viewport: { width: 375, height: 812 }, locale: 'zh-CN' });
  const mp = await mobile.newPage();
  await mp.goto(`${BASE}/profile`, { waitUntil: 'networkidle' });
  const width = await mp.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  check('375px 档案页无横向溢出', width.scrollWidth === width.clientWidth, `${width.scrollWidth}/${width.clientWidth}`);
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
