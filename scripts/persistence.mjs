import { chromium } from '@playwright/test';

const BASE = 'http://localhost:5173';
const KEYS = {
  profile: 'fitpilot:profile',
  metrics: 'fitpilot:metrics',
  nutrition: 'fitpilot:nutrition',
  training: 'fitpilot:training',
};

const browser = await chromium.launch({ channel: 'msedge' });
const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass, detail });

async function newPage() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  return { context, page, errors };
}

async function run() {
  // 1. 旧版本数据迁移
  {
    const { context, page, errors } = await newPage();
    await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle' });
    await page.evaluate((key) => {
      localStorage.setItem(
        key,
        JSON.stringify({ state: { profile: { name: '老用户', age: 30, heightCm: 175, goal: 'unknown_goal' } }, version: 0 }),
      );
    }, KEYS.profile);
    await page.reload({ waitUntil: 'networkidle' });
    const name = await page.getByLabel('称呼').inputValue();
    const goal = await page.getByLabel('主要目标').inputValue();
    check('v0 数据可迁移并保留已知字段', name === '老用户' && goal === 'muscle_gain', `${name}/${goal}`);
    check('迁移过程无未捕获错误', errors.length === 0, errors.join(' | '));
    await context.close();
  }

  // 2. 损坏 JSON 不崩溃
  {
    const { context, page, errors } = await newPage();
    await page.goto(`${BASE}/nutrition`, { waitUntil: 'networkidle' });
    await page.evaluate((key) => localStorage.setItem(key, '{"state":'), KEYS.nutrition);
    await page.reload({ waitUntil: 'networkidle' });
    const heading = await page.getByRole('heading', { name: '今日饮食' }).isVisible();
    check('损坏的 JSON 不会白屏', heading && errors.length === 0, errors.join(' | '));
    await context.close();
  }

  // 3. 结构错误的数据被清洗
  {
    const { context, page, errors } = await newPage();
    await page.goto(`${BASE}/progress`, { waitUntil: 'networkidle' });
    await page.evaluate((key) => {
      localStorage.setItem(
        key,
        JSON.stringify({ state: { entries: [{ id: 'bad', date: '2026-13-40', recordedAt: 'x' }, 'junk'] }, version: 1 }),
      );
    }, KEYS.metrics);
    await page.reload({ waitUntil: 'networkidle' });
    const empty = await page.getByText('还没有体重数据').isVisible();
    check('非法身体数据被清洗为空态', empty && errors.length === 0);
    await context.close();
  }

  // 4. localStorage 写入失败时降级而不是崩溃
  {
    const { context, page, errors } = await newPage();
    await page.addInitScript(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function patched(key, value) {
        if (String(key).startsWith('fitpilot')) throw new DOMException('quota', 'QuotaExceededError');
        return original.call(this, key, value);
      };
    });
    await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle' });
    await page.getByLabel('称呼').fill('离线用户');
    await page.getByLabel('年龄').fill('30');
    await page.getByLabel('身高').fill('178');
    await page.getByRole('button', { name: '保存档案' }).click();
    await page.waitForTimeout(400);
    const noCrash = await page.getByRole('heading', { name: '我的档案' }).isVisible();
    check('存储写入失败不导致崩溃', noCrash && errors.length === 0, errors.join(' | '));
    const warned = await page.locator('[role="status"]').filter({ hasText: '存储' }).first().isVisible().catch(() => false);
    check('存储异常有用户提示', warned);
    await context.close();
  }

  // 5. 各 store 的存储键相互隔离
  {
    const { context, page } = await newPage();
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.evaluate(([keys, date]) => {
      localStorage.setItem(
        keys.training,
        JSON.stringify({
          state: {
            records: {
              [date]: {
                date,
                sessions: [
                  { id: 's1', source: 'manual', activityType: 'strength', durationMinutes: 40, completedAt: new Date().toISOString() },
                ],
              },
            },
          },
          version: 1,
        }),
      );
    }, [KEYS, new Date().toISOString().slice(0, 10)]);
    await page.reload({ waitUntil: 'networkidle' });

    await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle' });
    await page.getByLabel('称呼').fill('隔离测试');
    await page.getByLabel('年龄').fill('30');
    await page.getByLabel('身高').fill('178');
    await page.getByRole('button', { name: '保存档案' }).click();
    await page.waitForTimeout(300);

    const trainingBefore = await page.evaluate((key) => localStorage.getItem(key), KEYS.training);
    await page.goto(`${BASE}/nutrition`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const trainingAfter = await page.evaluate((key) => localStorage.getItem(key), KEYS.training);
    check('写档案/饮食不会覆盖训练数据', trainingBefore === trainingAfter && Boolean(trainingAfter));

    const profileRaw = await page.evaluate((key) => localStorage.getItem(key), KEYS.profile);
    check('四个 store 各自独立存储键', Boolean(profileRaw) && profileRaw !== trainingAfter);
    await context.close();
  }
}

await run();
await browser.close();

let failed = 0;
for (const result of results) {
  if (!result.pass) failed += 1;
  console.log(`${result.pass ? 'PASS' : 'FAIL'}  ${result.name}${result.detail ? `  (${result.detail})` : ''}`);
}
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed === 0 ? 0 : 1);
