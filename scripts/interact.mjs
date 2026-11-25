import { chromium } from '@playwright/test';

const BASE = 'http://localhost:5173';
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' });

const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass, detail });
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));

async function run() {
  // ── Dashboard: 饮水 ───────────────────────────────────────────
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const water = page.locator('p:has-text("/ 2.8 L")').first();
  const before = (await water.textContent())?.trim();
  await page.getByRole('button', { name: '添加饮水 250 ml' }).click();
  const after = (await water.textContent())?.trim();
  check('饮水 +250 ml 更新数值', before !== after, `${before} → ${after}`);

  // ── Dashboard: 记录晚餐 → 热量重算 ────────────────────────────
  await page.getByRole('button', { name: '记录三文鱼红薯' }).click();
  const kcalBar = page.getByRole('progressbar', { name: /热量/ }).first();
  const kcalNow = await kcalBar.getAttribute('aria-valuenow');
  check('记录晚餐后热量变为 2480', kcalNow === '2480', `aria-valuenow=${kcalNow}`);

  // ── Dashboard: 体重记录（写入身体数据 store） ─────────────────
  await page.getByRole('button', { name: '记录', exact: true }).click();
  await page.getByRole('dialog').waitFor();
  await page.getByRole('dialog').getByLabel('体重').fill('10');
  await page.getByRole('dialog').getByRole('button', { name: '保存记录' }).click();
  const boundaryError = await page.getByText('体重应在 30–250 kg 之间').isVisible();
  check('体重越界时阻止保存并提示', boundaryError);

  await page.getByRole('dialog').getByLabel('体重').fill('80');
  await page.getByRole('dialog').getByRole('button', { name: '保存记录' }).click();
  await page.waitForTimeout(300);
  const weightShown = await page.getByText('80.0').first().isVisible();
  check('保存后体重显示 80.0', weightShown);
  const dialogClosed = (await page.getByRole('dialog').count()) === 0;
  check('保存后弹窗关闭', dialogClosed);

  // ── Dashboard: 快捷操作跳转 ──────────────────────────────────
  await page.getByRole('link', { name: /记录饮食/ }).click();
  await page.waitForURL('**/nutrition');
  check('快捷操作跳转到饮食页', page.url().endsWith('/nutrition'));

  // ── 训练日：打卡 + 动作详情 + 替换 ───────────────────────────
  const now = new Date();
  const dayIndex = (now.getDay() + 6) % 7; // 今天的训练日
  await page.goto(`${BASE}/training/day/${dayIndex}`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '标记 杠铃深蹲 已完成' }).click();
  const progressText = await page.getByText(/1 \/ 5 动作/).first().isVisible();
  check('打卡后完成数变为 1 / 5', progressText);

  await page
    .locator('li', { hasText: '杠铃深蹲' })
    .first()
    .locator('button')
    .last()
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor({ state: 'visible' });
  const dialogTitle = await dialog.getByText('杠铃深蹲').first().isVisible();
  check('点击动作打开详情弹窗', dialogTitle);
  const cueVisible = await dialog.getByText('脚掌三点着地，膝盖与脚尖同向').isVisible();
  check('弹窗展示动作要点', cueVisible);

  await dialog.getByRole('button', { name: /高脚杯深蹲/ }).click();
  await page.waitForTimeout(200);
  const swapped = await page.getByText('已替换').first().isVisible();
  check('替换动作后出现「已替换」', swapped);
  const newName = await page.getByText('高脚杯深蹲').first().isVisible();
  check('替换后列表显示新动作名', newName);

  // ── 训练完成流程 ─────────────────────────────────────────────
  await page.getByRole('button', { name: '完成训练' }).click();
  await page.getByRole('button', { name: '太吃力' }).click();
  await page.getByRole('button', { name: '保存记录' }).click();
  await page.getByRole('button', { name: '撤销完成' }).waitFor({ timeout: 3000 });
  const done = await page.getByRole('button', { name: '撤销完成' }).isVisible();
  check('完成训练后显示「已完成」', done);

  // ── 饮食页：记录晚餐 ─────────────────────────────────────────
  await page.goto(`${BASE}/nutrition`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '记录', exact: true }).click();
  const intakeBar = page.getByRole('progressbar', { name: /已摄入/ }).first();
  const intakeNow = await intakeBar.getAttribute('aria-valuenow');
  check('点击记录后摄入热量变为 2480', intakeNow === '2480', `aria-valuenow=${intakeNow}`);

  // ── 饮食页：换一餐 ───────────────────────────────────────────
  await page.getByRole('button', { name: '换一餐' }).first().click();
  await page.getByRole('button', { name: /牛肉藜麦碗/ }).click();
  const overrideBadge = await page.getByText('已替换').first().isVisible();
  check('替换餐单后出现「已替换」', overrideBadge);

  // ── 进度页：切换时间范围 ─────────────────────────────────────
  await page.goto(`${BASE}/progress`, { waitUntil: 'networkidle' });
  const beforeRange = await page.getByText('近 30 天变化').isVisible();
  await page.getByRole('button', { name: '7 天' }).click();
  await page.waitForTimeout(300);
  const afterRange = await page.getByText('近 7 天变化').isVisible();
  const urlSynced = page.url().includes('range=7');
  check('切换 7 天范围后 KPI 与 URL 更新', beforeRange && afterRange && urlSynced, `url=${urlSynced}`);

  await page.getByRole('button', { name: '看数据' }).first().click();
  const tableVisible = await page.getByRole('columnheader', { name: '7 日均线' }).first().isVisible();
  check('图表可切换为数据表', tableVisible);

  // ── 教练页：安全回复 ─────────────────────────────────────────
  await page.goto(`${BASE}/coach`, { waitUntil: 'networkidle' });
  await page.getByLabel('给教练发消息').fill('深蹲时膝盖有点疼怎么办');
  await page.getByLabel('给教练发消息').press('Enter');
  await page.getByText('安全提示').first().waitFor({ timeout: 3000 });
  const safety = await page.getByText('安全提示').first().isVisible();
  check('疼痛问题触发安全提示回复', safety);

  // ── 档案页：表单校验与保存 ───────────────────────────────────
  await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle' });
  await page.getByLabel('称呼').fill('测试用户');
  await page.getByLabel('身高').fill('178');
  await page.getByLabel('年龄').fill('8');
  await page.getByRole('button', { name: '保存档案' }).click();
  const ageError = await page.getByText('请输入 14–90 岁之间的年龄').isVisible();
  check('年龄越界时阻止保存', ageError);

  await page.getByLabel('年龄').fill('29');
  await page.getByRole('button', { name: '保存档案' }).click();
  const saved = await page.getByText('档案已保存到本机').isVisible();
  check('合法档案可保存并提示', saved);

  await page.reload({ waitUntil: 'networkidle' });
  const persistedName = await page.getByLabel('称呼').inputValue();
  check('刷新后档案仍在', persistedName === '测试用户', persistedName);

  // ── 键盘可达性 ───────────────────────────────────────────────
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.keyboard.press('Tab');
  const skipVisible = await page.getByText('跳到主内容').isVisible();
  check('首个 Tab 落在「跳到主内容」', skipVisible);

  const focusRing = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el) return null;
    const style = getComputedStyle(el);
    return { tag: el.tagName, outline: style.outlineStyle, width: style.outlineWidth };
  });
  check('焦点元素有可见轮廓', focusRing?.outline !== 'none', JSON.stringify(focusRing));
}

await run();
await browser.close();

let failed = 0;
for (const result of results) {
  if (!result.pass) failed++;
  console.log(`${result.pass ? 'PASS' : 'FAIL'}  ${result.name}${result.detail ? `  (${result.detail})` : ''}`);
}
console.log(`\n${results.length - failed}/${results.length} passed, page errors: ${errors.length}`);
if (errors.length) console.log(errors.join('\n'));
process.exit(failed === 0 && errors.length === 0 ? 0 : 1);
