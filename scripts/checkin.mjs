import { chromium } from '@playwright/test';
import { planPayload } from './plan-fixture.mjs';

const BASE = 'http://localhost:5173';
const STORAGE_KEY = 'fitpilot:training';

const now = new Date();
const pad = (value) => String(value).padStart(2, '0');
const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const today = dateKey(now);
const tomorrow = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
const lastYearEnd = `${now.getFullYear() - 1}-12-31`;

const browser = await chromium.launch({ channel: 'msedge' });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));

const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass, detail });

const cell = (key) => page.locator(`button[data-date="${key}"]`).first();
const dialog = () => page.getByRole('dialog');
const statDays = async () => (await page.getByTestId('stat-days').textContent())?.replace(/[^\d]/g, '');
const statSessions = async () =>
  (await page.getByTestId('stat-sessions').textContent())?.replace(/[^\d]/g, '');
const bgOf = async (key) => {
  const el = cell(key);
  return el.evaluate((node) => getComputedStyle(node).backgroundColor);
};

async function run() {
  // 干净的初始状态
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(
    (payload) => localStorage.setItem('fitpilot:workout-plans', JSON.stringify(payload)),
    planPayload({ effectiveFrom: today }),
  );
  await page.goto(`${BASE}/training?view=calendar`, { waitUntil: 'networkidle' });

  // 1. 月份标题 = 当前月
  const label = await page.getByTestId('month-label').textContent();
  check('默认显示当前月份', label === `${now.getFullYear()}年${now.getMonth() + 1}月`, label ?? '');

  // 2. 今天未打卡 → 打卡后变深绿
  const before = await cell(today).textContent();
  check('今天初始为未打卡', Boolean(before?.includes('未打卡')), before ?? '');

  await cell(today).click();
  await dialog().getByRole('button', { name: '完成训练打卡' }).click();
  await dialog().getByLabel('训练内容').fill('卧推 + 三头');
  await dialog().getByLabel('训练时长').fill('50');
  await dialog().getByRole('button', { name: '保存打卡' }).click();
  await page.getByText('训练打卡已记录').waitFor({ timeout: 3000 });
  await page.waitForTimeout(400); // 等颜色过渡结束再取样

  const after = await cell(today).textContent();
  const green = await bgOf(today);
  check('打卡后当天标记为已完成', Boolean(after?.includes('已完成 1 次训练')), after ?? '');
  check('已完成日期为深绿色背景', green === 'rgb(27, 122, 75)', green);

  // 3. 统计由记录派生
  check('统计：训练天数 1', (await statDays()) === '1', await statDays());
  check('统计：训练总次数 1', (await statSessions()) === '1', await statSessions());

  // 4. 刷新后仍然存在
  await page.reload({ waitUntil: 'networkidle' });
  const persisted = await cell(today).textContent();
  check('刷新后记录仍在', Boolean(persisted?.includes('已完成 1 次训练')), persisted ?? '');
  check('刷新后统计仍是 1 天 / 1 次', (await statDays()) === '1' && (await statSessions()) === '1');

  // 5. Dashboard 联动
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const overview = await page
    .locator('section')
    .filter({ hasText: '本月训练' })
    .first()
    .textContent();
  check('Dashboard 本月训练 = 1 天', Boolean(overview?.includes('1天')), overview?.slice(0, 60) ?? '');
  const calendarLink = await page.getByRole('link', { name: '查看训练日历' }).isVisible();
  check('Dashboard 有「查看训练日历」入口', calendarLink);

  // 6. 取消打卡 → 颜色与统计恢复
  await page.goto(`${BASE}/training?view=calendar`, { waitUntil: 'networkidle' });
  await cell(today).click();
  await dialog().getByRole('button', { name: '取消这场训练' }).click();
  await dialog().getByText('确认取消这场训练？').waitFor();
  await dialog().getByRole('button', { name: '确认取消' }).click();
  await page.waitForTimeout(300);
  const cancelled = await cell(today).textContent();
  check('取消打卡后恢复未打卡', Boolean(cancelled?.includes('未打卡')), cancelled ?? '');
  check('取消后统计归零', (await statDays()) === '0' && (await statSessions()) === '0');

  // 7. 同一天两场：天数 1、次数 2
  await cell(today).click();
  await dialog().getByRole('button', { name: '完成训练打卡' }).click();
  await dialog().getByLabel('训练内容').fill('晨跑');
  await dialog().getByRole('button', { name: '保存打卡' }).click();
  await page.waitForTimeout(300);
  await cell(today).click();
  await dialog().getByRole('button', { name: '再记一场' }).click();
  await dialog().getByRole('checkbox', { name: '有氧训练' }).click();
  await dialog().getByLabel('训练内容').fill('动感单车');
  await dialog().getByRole('button', { name: '保存打卡' }).click();
  await page.waitForTimeout(300);
  check('同一天两场：天数仍为 1', (await statDays()) === '1', await statDays());
  check('同一天两场：次数为 2', (await statSessions()) === '2', await statSessions());
  const twoBadge = await cell(today).textContent();
  check('同一天两场：日期显示 2 次', Boolean(twoBadge?.includes('已完成 2 次训练')), twoBadge ?? '');

  // 8. 编辑记录后统计不变、内容更新
  await cell(today).click();
  await dialog().getByRole('button', { name: '编辑' }).first().click();
  await dialog().getByLabel('训练时长').fill('30');
  await dialog().getByRole('button', { name: '保存修改' }).click();
  await page.waitForTimeout(300);
  await cell(today).click();
  const edited = await dialog().getByText('30 分钟').first().isVisible();
  check('编辑后时长更新为 30 分钟', edited);
  check('编辑不影响训练次数', (await statSessions()) === '2');
  await dialog().getByText('关闭', { exact: true }).click();

  // 9. 跨年：写入去年 12-31 的记录，向前翻 11 个月查看
  await page.evaluate(
    ([key, storage]) => {
      const raw = localStorage.getItem(storage);
      const parsed = raw
        ? JSON.parse(raw)
        : { state: { records: {} }, version: 1 };
      parsed.state.records[key] = {
        date: key,
        sessions: [
          {
            id: 'seed-last-year',
            source: 'manual',
            activityType: 'run',
            activityName: '跨年晨跑',
            durationMinutes: 32,
            completedAt: new Date().toISOString(),
          },
        ],
      };
      localStorage.setItem(storage, JSON.stringify(parsed));
    },
    [lastYearEnd, STORAGE_KEY],
  );
  await page.reload({ waitUntil: 'networkidle' });
  for (let i = 0; i < 11; i += 1) {
    await page.getByRole('button', { name: '上一个月' }).click();
  }
  const pastLabel = await page.getByTestId('month-label').textContent();
  check(
    '向前切换 11 个月到去年 12 月',
    pastLabel === `${now.getFullYear() - 1}年12月`,
    pastLabel ?? '',
  );
  const historyCell = await cell(lastYearEnd).textContent();
  check('历史月份记录正常显示', Boolean(historyCell?.includes('已完成')), historyCell ?? '');

  // 10. 跨年边界：12 月 → 次年 1 月
  await page.getByRole('button', { name: '下一个月' }).click();
  const janLabel = await page.getByTestId('month-label').textContent();
  check('12 月下一个月是次年 1 月', janLabel === `${now.getFullYear()}年1月`, janLabel ?? '');

  // 11. 回到本月
  await page.getByRole('button', { name: '回到本月' }).click();
  const backLabel = await page.getByTestId('month-label').textContent();
  check(
    '「回到本月」可用',
    backLabel === `${now.getFullYear()}年${now.getMonth() + 1}月`,
    backLabel ?? '',
  );

  // 12. 未来日期不可打卡
  const futureDisabled = await page
    .locator(`button[data-date="${tomorrow}"]`)
    .first()
    .isDisabled();
  check('未来日期为禁用状态', futureDisabled);

  // 13. 训练日完成 → 自动打卡，且不重复
  const dayIndex = (now.getDay() + 6) % 7;
  await page.goto(`${BASE}/training/day/${dayIndex}`, { waitUntil: 'networkidle' });
  const firstExercise = page.getByRole('button', { name: /^标记 / }).first();
  await firstExercise.click();
  await page.getByRole('button', { name: '完成训练' }).click();
  await dialog().getByRole('button', { name: '保存记录' }).click();
  const toast = page.locator('[role="status"]').filter({ hasText: '训练已记录，并同步到打卡日历' });
  await toast.first().waitFor({ timeout: 3000 });
  const autoDone = await toast.first().isVisible();
  check('训练日完成后写入打卡记录', autoDone);

  await page.goto(`${BASE}/training?view=calendar`, { waitUntil: 'networkidle' });
  const afterWorkout = await cell(today).textContent();
  check(
    '训练日完成 → 日历显示 3 次训练',
    Boolean(afterWorkout?.includes('已完成 3 次训练')),
    afterWorkout ?? '',
  );

  // 14. 重复完成不会重复导入
  await page.goto(`${BASE}/training/day/${dayIndex}`, { waitUntil: 'networkidle' });
  const hasUndo = await page.getByRole('button', { name: '撤销完成' }).isVisible();
  check('刷新后训练日仍为已完成（不重复导入）', hasUndo);
  await page.goto(`${BASE}/training?view=calendar`, { waitUntil: 'networkidle' });
  const stillThree = await cell(today).textContent();
  check('重复进入训练日不会增加次数', Boolean(stillThree?.includes('已完成 3 次训练')));

  // 15. 计划记录在日历里不可直接删除
  await cell(today).click();
  const planHint = await dialog()
    .getByText('由训练日页面的「完成训练」自动写入', { exact: false })
    .first()
    .isVisible();
  check('打卡日历标注了计划来源记录', planHint);
  const deleteButtons = await dialog().getByRole('button', { name: '取消这场训练' }).count();
  check('日历不能删除计划记录（仅手动记录可删）', deleteButtons === 2, `delete=${deleteButtons}`);
  await dialog().getByText('关闭', { exact: true }).click();

  // 16. 切回训练计划 Tab
  await page.getByRole('tab', { name: '训练计划' }).click();
  await page.waitForTimeout(300);
  const planVisible = await page.getByText('本周安排').first().isVisible();
  check('Tab 切回训练计划', planVisible && !page.url().includes('view=calendar'));

  // 17. 375px 无横向溢出 + 弹窗可用
  const mobile = await browser.newContext({ viewport: { width: 375, height: 812 }, locale: 'zh-CN' });
  const mpage = await mobile.newPage();
  await mpage.goto(`${BASE}/training?view=calendar`, { waitUntil: 'networkidle' });
  const metrics = await mpage.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  check(
    '375px 日历无横向溢出',
    metrics.scrollWidth === metrics.clientWidth,
    `${metrics.scrollWidth}/${metrics.clientWidth}`,
  );

  const columns = await mpage.evaluate(() => {
    return document.querySelectorAll('button[data-date]').length;
  });
  check('375px 渲染出完整日期网格', columns >= 28, `cells=${columns}`);

  await mpage.locator(`button[data-date="${today}"]`).first().click();
  await mpage.getByRole('dialog').waitFor();
  const box = await mpage.getByRole('dialog').boundingBox();
  check(
    '375px 打卡弹窗在视口内',
    Boolean(box && box.width <= 375 && box.x >= 0),
    JSON.stringify(box),
  );
  const mobileScroll = await mpage.evaluate(() => document.documentElement.scrollWidth);
  check('打开弹窗后仍无横向溢出', mobileScroll === 375, String(mobileScroll));
  await mobile.close();

  // 18. 计划实例唯一性：同一模板跨周可分别完成，撤销互不影响（用时钟模拟 11-25 / 12-02）
  const inst = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' });
  const ip = await inst.newPage();
  const readRecords = (pg) =>
    pg.evaluate((key) => {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw).state.records : {};
    }, STORAGE_KEY);
  const completeWorkout = async (pg) => {
    await pg.getByRole('button', { name: /^标记 / }).first().click();
    await pg.getByRole('button', { name: '完成训练' }).click();
    await pg.getByRole('dialog').getByRole('button', { name: '保存记录' }).click();
    await pg.getByRole('button', { name: '撤销完成' }).waitFor({ timeout: 3000 });
  };

  await ip.clock.setFixedTime(new Date(2026, 10, 25, 10, 0, 0));
  await ip.goto(`${BASE}/training/day/2`, { waitUntil: 'networkidle' });
  await ip.evaluate(() => localStorage.clear());
  await ip.evaluate(
    (payload) => localStorage.setItem('fitpilot:workout-plans', JSON.stringify(payload)),
    planPayload({ effectiveFrom: '2026-11-25' }),
  );
  await ip.reload({ waitUntil: 'networkidle' });
  await completeWorkout(ip);
  const novRecords = await readRecords(ip);
  const novSession = novRecords['2026-11-25']?.sessions?.[0];
  check(
    '11-25 完成计划训练，写入实例 id',
    novSession?.workoutId === 'plan-2026-11-25-2',
    JSON.stringify(novSession?.workoutId ?? null),
  );

  await ip.clock.setFixedTime(new Date(2026, 11, 2, 10, 0, 0));
  await ip.reload({ waitUntil: 'networkidle' });
  await completeWorkout(ip);
  const decRecords = await readRecords(ip);
  check(
    '12-02 同一模板可再次完成',
    Boolean(decRecords['2026-11-25']) && Boolean(decRecords['2026-12-02']),
    Object.keys(decRecords).join(','),
  );
  check(
    '两条记录使用不同的实例 id',
    decRecords['2026-12-02']?.sessions?.[0]?.workoutId === 'plan-2026-12-02-2' &&
      decRecords['2026-11-25']?.sessions?.[0]?.workoutId === 'plan-2026-11-25-2',
    `${decRecords['2026-11-25']?.sessions?.[0]?.workoutId} / ${decRecords['2026-12-02']?.sessions?.[0]?.workoutId}`,
  );
  check(
    '完成 12-02 不改变 11-25 的记录',
    decRecords['2026-11-25']?.sessions?.length === 1,
    String(decRecords['2026-11-25']?.sessions?.length),
  );

  await ip.getByRole('button', { name: '撤销完成' }).click();
  await ip.waitForTimeout(400);
  const afterInstanceUndo = await readRecords(ip);
  check('撤销 12-02 后该日记录消失', afterInstanceUndo['2026-12-02'] === undefined);
  check(
    '撤销 12-02 不影响 11-25',
    afterInstanceUndo['2026-11-25']?.sessions?.length === 1,
    String(afterInstanceUndo['2026-11-25']?.sessions?.length),
  );
  check(
    '撤销后页面回到可完成状态',
    await ip.getByRole('button', { name: '完成训练' }).isVisible(),
  );
  await inst.close();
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
