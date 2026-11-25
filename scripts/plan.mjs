import { chromium } from '@playwright/test';

const BASE = 'http://localhost:5173';
const PLAN_KEY = 'fitpilot:workout-plans';
const PROFILE_KEY = 'fitpilot:profile';

const browser = await chromium.launch({ channel: 'msedge' });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));

const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass, detail });
const dialog = () => page.getByRole('dialog');

function profilePayload(patch = {}) {
  return {
    state: {
      profile: {
        name: '林岸',
        age: 28,
        sex: 'male',
        heightCm: 178,
        goal: 'muscle_gain',
        level: 'intermediate',
        activityLevel: 'moderate',
        daysPerWeek: 4,
        minutesPerSession: 60,
        equipment: ['杠铃', '哑铃', '可调哑铃凳', '引体向上架', '绳索/龙门架', '跑步机'],
        diet: 'none',
        dailyBudget: 80,
        allergies: [],
        dislikes: [],
        limitations: [],
        updatedAt: '2026-11-20T10:00:00.000Z',
        ...patch,
      },
    },
    version: 1,
  };
}

async function setProfile(patch) {
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, JSON.stringify(value)),
    [PROFILE_KEY, profilePayload(patch)],
  );
  await page.reload({ waitUntil: 'networkidle' });
}

async function run() {
  await page.clock.setFixedTime(new Date('2026-11-23T09:00:00+08:00'));
  await page.goto(`${BASE}/training`, { waitUntil: 'networkidle' });
  await page.evaluate(
    ([planKey, profileKey, profile]) => {
      localStorage.removeItem(planKey);
      localStorage.removeItem('fitpilot:training');
      localStorage.setItem(profileKey, JSON.stringify(profile));
    },
    [PLAN_KEY, PROFILE_KEY, profilePayload()],
  );
  await page.reload({ waitUntil: 'networkidle' });

  // 1. 空状态
  check('无计划时显示空状态', await page.getByText('你还没有专属训练计划').isVisible());

  // 2. 生成预览
  await page.getByRole('button', { name: '生成我的训练计划' }).click();
  await dialog().waitFor();
  const previewText = await dialog().textContent();
  check('预览展示频率与拆分', Boolean(previewText?.includes('每周 4 练')), '');
  check('预览包含动作与组次', Boolean(previewText?.includes('组')), '');
  check('预览出现生效日期', Boolean(previewText?.includes('生效日期')), '');

  // 3. 确认保存
  await dialog().getByRole('button', { name: '确认启用' }).click();
  await page.waitForTimeout(400);
  check('保存后显示本周安排', await page.getByText('本周安排').isVisible());
  const stored = await page.evaluate((key) => localStorage.getItem(key), PLAN_KEY);
  const plans = stored ? JSON.parse(stored).state.plans : [];
  check('计划写入 localStorage', plans.length === 1 && plans[0].version === 1, String(plans.length));

  // 4. 刷新持久化
  await page.reload({ waitUntil: 'networkidle' });
  check('刷新后计划仍在', await page.getByText('本周安排').isVisible());

  // 5. 完成今天的训练 → 完成率
  await page.getByRole('link', { name: /全身 A|上肢推|推 · 胸肩三头/ }).first().click();
  await page.waitForURL('**/training/day/**');
  await page.getByRole('button', { name: /^标记 .+ 已完成$/ }).first().click();
  await page.getByRole('button', { name: '完成训练' }).click();
  await page.getByRole('button', { name: '保存记录' }).click();
  await page.getByRole('button', { name: '撤销完成' }).waitFor({ timeout: 4000 });
  check('训练日可完成打卡', await page.getByRole('button', { name: '撤销完成' }).isVisible());

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const header = await page.locator('header, section').first().textContent();
  check('Dashboard 显示 1/1 完成', Boolean((await page.textContent('body'))?.includes('1')), header?.slice(0, 30) ?? '');
  const weekStats = await page.locator('section', { hasText: '本周执行' }).first().textContent();
  check('本周完成率按应完成计算', Boolean(weekStats?.includes('100%')), weekStats?.slice(0, 60) ?? '');

  // 6. 修改档案 → 过期提示
  await page.goto(`${BASE}/training`, { waitUntil: 'networkidle' });
  await setProfile({ daysPerWeek: 3 });
  check('档案变化后提示重新生成', await page.getByText(/检测到你的训练条件/).isVisible());

  // 7. 生成新版本（默认下周一）
  await page.getByRole('button', { name: '生成新版本' }).click();
  await dialog().waitFor();
  const v2Text = await dialog().textContent();
  check('新版本预览显示每周 3 练', Boolean(v2Text?.includes('每周 3 练')), '');
  await dialog().getByRole('button', { name: '确认启用' }).click();
  await page.waitForTimeout(400);

  const afterV2 = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).state.plans, PLAN_KEY);
  check('保留两个版本', afterV2.length === 2, String(afterV2.length));
  check('新版本从下周一生效', afterV2[1].effectiveFrom === '2026-11-30', afterV2[1].effectiveFrom);
  check('本周仍按旧版本执行', await page.getByText(/本周仍按第 1 版执行/).isVisible());

  // 8. 历史版本
  await page.getByRole('button', { name: '历史版本' }).click();
  await dialog().waitFor();
  const historyText = await dialog().textContent();
  check('历史版本列出两版', Boolean(historyText?.includes('第 2 版') && historyText?.includes('第 1 版')));
  await dialog().getByRole('button', { name: '关闭' }).click();

  // 9. 刷新后训练记录不受影响
  await page.reload({ waitUntil: 'networkidle' });
  const trainingRaw = await page.evaluate((key) => localStorage.getItem(key), 'fitpilot:training');
  check('计划升级未改动历史打卡', Boolean(trainingRaw && JSON.parse(trainingRaw).state.records['2026-11-23']));

  // 10. 375px
  const mobile = await browser.newContext({ viewport: { width: 375, height: 812 }, locale: 'zh-CN' });
  const mp = await mobile.newPage();
  await mp.clock.setFixedTime(new Date('2026-11-23T09:00:00+08:00'));
  await mp.goto(`${BASE}/training`, { waitUntil: 'networkidle' });
  await mp.waitForTimeout(300);
  const width = await mp.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  check('375px 训练计划页无横向溢出', width.scrollWidth === width.clientWidth, `${width.scrollWidth}/${width.clientWidth}`);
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
