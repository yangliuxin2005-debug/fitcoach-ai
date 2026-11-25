import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { planPayload } from './plan-fixture.mjs';

const BASE = 'http://localhost:5173';
const KEYS = {
  profile: 'fitpilot:profile',
  metrics: 'fitpilot:metrics',
  nutrition: 'fitpilot:nutrition',
  training: 'fitpilot:training',
  plans: 'fitpilot:workout-plans',
};

const pad = (n) => String(n).padStart(2, '0');
const today = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
})();

const browser = await chromium.launch({ channel: 'msedge' });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  locale: 'zh-CN',
  acceptDownloads: true,
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));

const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass, detail });

const readState = () =>
  page.evaluate((keys) => {
    const out = {};
    for (const [name, key] of Object.entries(keys)) {
      const raw = localStorage.getItem(key);
      out[name] = raw ? JSON.parse(raw).state : null;
    }
    return out;
  }, KEYS);

async function seed() {
  await page.evaluate(
    (payload) => localStorage.setItem('fitpilot:workout-plans', JSON.stringify(payload)),
    planPayload({ effectiveFrom: today }),
  );
  await page.evaluate(
    ([keys, date]) => {
      localStorage.setItem(keys.profile, JSON.stringify({
        state: { profile: { name: '林岸', age: 28, sex: 'male', heightCm: 178, goal: 'muscle_gain', level: 'intermediate', activityLevel: 'moderate', daysPerWeek: 4, minutesPerSession: 60, equipment: ['杠铃'], diet: 'none', dailyBudget: 80, allergies: [], dislikes: [], limitations: [], updatedAt: new Date().toISOString() } },
        version: 1,
      }));
      localStorage.setItem(keys.metrics, JSON.stringify({
        state: { entries: [
          { id: 'm1', date, recordedAt: new Date().toISOString(), weightKg: 72.4 },
          { id: 'm2', date, recordedAt: new Date(Date.now() - 86400000).toISOString(), weightKg: 72.8, waistCm: 80 },
        ] },
        version: 1,
      }));
      localStorage.setItem(keys.nutrition, JSON.stringify({
        state: {
          targets: { kcal: 2400, proteinG: 150, carbsG: 260, fatG: 70, waterMl: 2800, source: 'manual', updatedAt: new Date().toISOString() },
          days: { [date]: { date, waterMl: 750, meals: [
            { id: 'meal-breakfast', slot: 'breakfast', items: [
              { id: 'f1', name: '燕麦', amount: 60, unit: 'g', kcal: 220, proteinG: 8, carbsG: 38, fatG: 4, loggedAt: new Date().toISOString() },
            ] },
            { id: 'meal-lunch', slot: 'lunch', items: [] },
            { id: 'meal-dinner', slot: 'dinner', items: [] },
            { id: 'meal-snack', slot: 'snack', items: [] },
          ] } },
        },
        version: 1,
      }));
      localStorage.setItem(keys.training, JSON.stringify({
        state: { records: { [date]: { date, sessions: [
          { id: 's1', source: 'workout-plan', workoutId: `plan-${date}-2`, activityType: 'strength', activityName: '下肢', durationMinutes: 55, completedAt: new Date().toISOString() },
          { id: 's2', source: 'manual', activityType: 'run', activityName: '慢跑', durationMinutes: 20, completedAt: new Date().toISOString() },
        ] } } },
        version: 1,
      }));
    },
    [KEYS, today],
  );
  await page.reload({ waitUntil: 'networkidle' });
}

async function run() {
  await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle' });
  await seed();
  const before = await readState();

  // 1. 导出
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '导出全部数据' }).click(),
  ]);
  const filePath = path.join(os.tmpdir(), `fitpilot-e2e-${Date.now()}.json`);
  await download.saveAs(filePath);
  const pkg = JSON.parse(await fs.readFile(filePath, 'utf8'));

  check('导出的文件名包含日期', download.suggestedFilename().startsWith('fitpilot-backup-'), download.suggestedFilename());
  check('导出包含四个数据分区', Boolean(pkg.profile && pkg.bodyMetrics && pkg.nutrition && pkg.training));
  check('导出 schemaVersion 正确', pkg.schemaVersion === 1, String(pkg.schemaVersion));
  check('导出训练记录数与当前一致', pkg.training.records[today].sessions.length === 2, String(pkg.training.records[today].sessions.length));
  check('导出包含训练计划', Array.isArray(pkg.workoutPlans) && pkg.workoutPlans.length === 1, String(pkg.workoutPlans?.length ?? 'none'));

  // 2. 清空数据
  await page.evaluate((keys) => {
    Object.values(keys).forEach((key) => localStorage.removeItem(key));
  }, KEYS);
  await page.reload({ waitUntil: 'networkidle' });
  const cleared = await readState();
  check(
    '清空后四个 store 均为空',
    !cleared.profile?.profile?.name &&
      (cleared.metrics?.entries?.length ?? 0) === 0 &&
      Object.keys(cleared.nutrition?.days ?? {}).length === 0,
  );
  check('清空后训练记录为空', Object.keys(cleared.training?.records ?? {}).length === 0);

  // 3. 导入校验摘要
  await page.setInputFiles('input[type="file"]', filePath);
  await page.getByText('即将导入的数据').waitFor({ timeout: 5000 });
  const summaryText = await page.locator('section', { hasText: '即将导入的数据' }).first().textContent();
  check('导入前展示摘要', Boolean(summaryText?.includes('训练记录')), summaryText?.slice(0, 60) ?? '');
  check('摘要包含训练计划版本数', Boolean(summaryText?.includes('训练计划') && summaryText?.includes('1 个版本')), '');

  // 4. 确认导入
  await page.getByRole('button', { name: '确认导入并覆盖' }).click();
  await page.waitForTimeout(400);
  const restored = await readState();

  check('档案已恢复', restored.profile?.profile?.name === before.profile.profile.name);
  check('身体数据已恢复', restored.metrics.entries.length === before.metrics.entries.length);
  check('饮食目标与记录已恢复', restored.nutrition.targets.kcal === 2400 && Object.keys(restored.nutrition.days).length === 1);
  check(
    '训练记录数量一致（无重复无丢失）',
    restored.training.records[today].sessions.length === 2,
    String(restored.training.records[today].sessions.length),
  );
  check('恢复后 workoutId 保持不变', restored.training.records[today].sessions[0].workoutId === `plan-${today}-2`);

  // 5. 非法文件被拒绝且不破坏数据
  const badPath = path.join(os.tmpdir(), `fitpilot-bad-${Date.now()}.json`);
  await fs.writeFile(badPath, JSON.stringify({ hello: 'world' }), 'utf8');
  await page.setInputFiles('input[type="file"]', badPath);
  await page.getByRole('alert').waitFor({ timeout: 5000 });
  const afterBad = await readState();
  check('非法文件被拒绝', await page.getByText('无法导入这个文件').isVisible());
  check('拒绝后数据未被破坏', afterBad.profile?.profile?.name === '林岸');

  // 6. 高版本被拒绝
  const futurePath = path.join(os.tmpdir(), `fitpilot-future-${Date.now()}.json`);
  await fs.writeFile(futurePath, JSON.stringify({ ...pkg, schemaVersion: 99 }), 'utf8');
  await page.setInputFiles('input[type="file"]', futurePath);
  await page.waitForTimeout(400);
  const versionError = await page.getByText(/高于当前支持/).isVisible();
  check('高版本数据被明确拒绝', versionError);

  // 7. 页面联动：恢复后档案页显示姓名
  await page.reload({ waitUntil: 'networkidle' });
  check('恢复后页面读取到档案', (await page.getByLabel('称呼').inputValue()) === '林岸');

  // 8. 375px
  const mobile = await browser.newContext({ viewport: { width: 375, height: 812 }, locale: 'zh-CN' });
  const mp = await mobile.newPage();
  await mp.goto(`${BASE}/profile`, { waitUntil: 'networkidle' });
  const width = await mp.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  check('375px 数据管理区域无溢出', width.scrollWidth === width.clientWidth, `${width.scrollWidth}/${width.clientWidth}`);
  await mobile.close();

  await fs.rm(filePath, { force: true });
  await fs.rm(badPath, { force: true });
  await fs.rm(futurePath, { force: true });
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
