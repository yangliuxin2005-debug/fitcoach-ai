import { chromium } from '@playwright/test';
import { planPayload } from './plan-fixture.mjs';

const BASE = 'http://localhost:5173';
const CHAT = 'http://127.0.0.1:3001/api/ai/chat';
const HEALTH = 'http://127.0.0.1:3001/api/health';

const browser = await chromium.launch({ channel: 'msedge' });
const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass, detail });

const TODAY = (() => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
})();

async function seed(page) {
  await page.evaluate(
    ([profile, metrics, nutrition, training, plans]) => {
      localStorage.setItem('fitpilot:profile', JSON.stringify(profile));
      localStorage.setItem('fitpilot:metrics', JSON.stringify(metrics));
      localStorage.setItem('fitpilot:nutrition', JSON.stringify(nutrition));
      localStorage.setItem('fitpilot:training', JSON.stringify(training));
      localStorage.setItem('fitpilot:workout-plans', JSON.stringify(plans));
    },
    [
      {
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
            equipment: ['哑铃'],
            diet: 'none',
            dailyBudget: 80,
            allergies: ['花生'],
            dislikes: ['香菜'],
            limitations: ['膝'],
            updatedAt: '2026-11-20T10:00:00.000Z',
          },
        },
        version: 1,
      },
      {
        state: {
          entries: [
            { id: 'm1', date: TODAY, recordedAt: new Date().toISOString(), weightKg: 72.4 },
          ],
        },
        version: 1,
      },
      {
        state: {
          targets: {
            kcal: 2400,
            proteinG: 150,
            carbsG: 260,
            fatG: 70,
            waterMl: 2800,
            source: 'manual',
            updatedAt: '2026-11-20T00:00:00.000Z',
          },
          days: {},
        },
        version: 1,
      },
      { state: { records: {} }, version: 1 },
      planPayload({ effectiveFrom: TODAY }),
    ],
  );
}

async function newSession(viewport = { width: 1440, height: 1000 }) {
  const context = await browser.newContext({ viewport, locale: 'zh-CN' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  const requests = [];
  let counter = 0;

  await page.route(HEALTH, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, apiKeyConfigured: true }),
    }),
  );
  await page.route(CHAT, async (route) => {
    requests.push(route.request().postDataJSON());
    counter += 1;
    await new Promise((resolve) => setTimeout(resolve, 120));
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ answer: `回答 ${counter}`, model: 'deepseek-flash' }),
    });
  });

  return { context, page, errors, requests };
}

async function openCoach(page) {
  await page.goto(`${BASE}/coach`, { waitUntil: 'networkidle' });
  await seed(page);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(200);
}

async function send(page, text) {
  await page.getByLabel('给教练发消息').fill(text);
  await page.getByLabel('给教练发消息').press('Enter');
}

async function setCategory(page, label, on = true) {
  await page.getByRole('button', { name: '个人数据' }).click();
  const box = page.getByLabel(`授权${label}`);
  if (on) await box.click();
  else await box.uncheck();
  const consent = page.getByRole('button', { name: '同意并开启' });
  if (await consent.isVisible().catch(() => false)) await consent.click();
  await page.getByRole('button', { name: '完成' }).click();
}

async function run() {
  /* ── A. 默认普通对话 + 多轮 ─────────────────────────────── */
  {
    const { context, page, errors, requests } = await newSession();
    await openCoach(page);

    check('默认未附带个人数据', await page.getByText('普通对话，未附带个人健康数据').isVisible());
    check('初始为空对话', await page.getByText('有什么想问教练的？').isVisible());

    await send(page, '我每周训练 4 天，目标是增肌');
    check('发送后出现加载状态', await page.getByText('教练正在思考…').isVisible());
    await page.getByLabel('给教练发消息').fill('思考中不能重复发送');
    check('请求中禁止重复提交', await page.getByRole('button', { name: '发送' }).isDisabled());

    await page.getByText('回答 1').waitFor({ timeout: 5000 });
    check('显示模型回复', await page.getByText('回答 1').isVisible());
    check('首条请求不带上下文', requests[0].context === undefined);
    check('首条请求不带 history', requests[0].history === undefined || requests[0].history.length === 0);
    check('首条回复标注普通对话', await page.getByText('本次为普通对话').isVisible());

    await send(page, '我只有哑铃和瑜伽垫');
    await page.getByText('回答 2').waitFor({ timeout: 5000 });
    const second = requests[1];
    check('第二轮携带上一轮历史', second.history?.length === 2, JSON.stringify(second.history?.length));
    check('历史角色顺序正确', second.history?.[0]?.role === 'user' && second.history?.[1]?.role === 'assistant');
    check('历史内容正确', second.history?.[0]?.content === '我每周训练 4 天，目标是增肌');
    check('历史不重复当前问题', second.history?.every((item) => item.content !== '我只有哑铃和瑜伽垫'));

    await send(page, '那我周一应该练什么？');
    await page.getByText('回答 3').waitFor({ timeout: 5000 });
    check('第三轮历史累积为 4 条', requests[2].history?.length === 4, String(requests[2].history?.length));

    check('默认对话无页面错误', errors.length === 0, errors.join(' | '));

    /* 清空会话 */
    await page.getByRole('button', { name: '清空会话' }).click();
    await page.getByRole('button', { name: '确认清空' }).click();
    await page.waitForTimeout(200);
    check('清空后消息归零', await page.getByText('有什么想问教练的？').isVisible());
    await send(page, '清空后的第一个问题');
    await page.getByText('回答 4').waitFor({ timeout: 5000 });
    check('清空后 history 归零', requests[3].history === undefined || requests[3].history.length === 0);
    await context.close();
  }

  /* ── B. 授权：仅个人档案 ────────────────────────────────── */
  {
    const { context, page, errors, requests } = await newSession();
    await openCoach(page);

    await page.getByRole('button', { name: '个人数据' }).click();
    const checked = await page.getByLabel('授权个人档案').isChecked();
    check('授权默认全部关闭', !checked);

    await page.getByLabel('授权个人档案').click();
    const consentVisible = await page.getByText('为了提供个性化健身建议').isVisible();
    check('首次授权显示说明', consentVisible);
    await page.getByRole('button', { name: '同意并开启' }).click();
    await page.getByRole('button', { name: '完成' }).click();

    check('状态栏显示已开启', await page.getByText(/已开启个人数据分析（个人档案）/).isVisible());

    await send(page, '我适合怎么练？');
    const preview = page.getByText('将向 DeepSeek 发送：');
    await preview.waitFor({ timeout: 3000 });
    const previewText = await page.getByRole('dialog').textContent();
    check('发送前展示数据预览', Boolean(previewText?.includes('健身目标')));
    check('预览包含体重以外的档案字段', Boolean(previewText?.includes('每周训练')));
    check('预览不含姓名', !previewText?.includes('林岸'));

    await page.getByRole('button', { name: '确认发送' }).click();
    await page.getByText('回答 1').waitFor({ timeout: 5000 });

    const body = requests[0];
    check('携带 context 与类别', body.context?.profile && body.contextCategories?.includes('profile'));
    check('仅档案时不带训练数据', body.context.training === undefined);
    check('仅档案时不带身体数据', body.context.metrics === undefined);
    check('仅档案时不带饮食数据', body.context.nutrition === undefined);
    check('运动限制需单独授权', body.context.limitations === undefined);
    check('请求体不含姓名', !JSON.stringify(body).includes('林岸'));
    check('请求体不含备注与过敏', !JSON.stringify(body).includes('香菜') && !JSON.stringify(body).includes('花生'));
    check('回复标注本次参考', await page.getByText('本次参考：个人档案').isVisible());
    check('授权路径无页面错误', errors.length === 0, errors.join(' | '));

    /* 撤销授权后不再发送 */
    await setCategory(page, '个人档案', false);
    check('撤销后状态恢复普通对话', await page.getByText('普通对话，未附带个人健康数据').isVisible());
    await send(page, '撤销后再问一次');
    await page.getByText('回答 2').waitFor({ timeout: 5000 });
    check('撤销后请求不带 context', requests[1].context === undefined);
    await context.close();
  }

  /* ── C. 授权：仅训练 / 仅身体 / 仅限制 ─────────────────── */
  {
    const { context, page, requests } = await newSession();
    await openCoach(page);
    await setCategory(page, '训练计划与记录');
    await send(page, '我这周练了几次');
    await page.getByRole('button', { name: '确认发送' }).click();
    await page.getByText('回答 1').waitFor({ timeout: 5000 });
    const body = requests[0];
    check('仅训练时包含 training', Boolean(body.context?.training));
    check('仅训练时不带 nutrition', body.context.nutrition === undefined);
    check('仅训练时不带 profile', body.context.profile === undefined);
    await context.close();
  }

  {
    const { context, page, requests } = await newSession();
    await openCoach(page);
    await setCategory(page, '身体指标');
    await send(page, '我体重多少');
    await page.getByRole('button', { name: '确认发送' }).click();
    await page.getByText('回答 1').waitFor({ timeout: 5000 });
    const body = requests[0];
    check('仅身体数据时最新体重正确', body.context?.metrics?.latestWeightKg === 72.4, String(body.context?.metrics?.latestWeightKg));
    check('仅身体数据时不带档案', body.context.profile === undefined);
    check('仅身体数据时不带限制', body.context.limitations === undefined);
    await context.close();
  }

  {
    const { context, page, requests } = await newSession();
    await openCoach(page);
    await setCategory(page, '运动限制');
    await send(page, '我膝盖不舒服');
    await page.getByRole('button', { name: '确认发送' }).click();
    await page.getByText('回答 1').waitFor({ timeout: 5000 });
    const body = requests[0];
    check('限制类别单独发送', JSON.stringify(body.context?.limitations) === JSON.stringify({ restrictedAreas: ['膝'] }), JSON.stringify(body.context));
    check('限制授权不含档案', body.context.profile === undefined);
    await context.close();
  }

  /* ── D. 预览里选择「不带数据发送」 ──────────────────────── */
  {
    const { context, page, requests } = await newSession();
    await openCoach(page);
    await setCategory(page, '个人档案');
    await send(page, '这次不带数据');
    await page.getByRole('button', { name: '不带数据发送' }).click();
    await page.getByText('回答 1').waitFor({ timeout: 5000 });
    check('预览中可改为不带数据', requests[0].context === undefined);
    check('本次回复标注普通对话', await page.getByText('本次为普通对话').isVisible());
    await context.close();
  }

  /* ── E. 错误路径 ────────────────────────────────────────── */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    await page.route(HEALTH, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, apiKeyConfigured: true }) }),
    );
    await page.route(CHAT, (route) =>
      route.fulfill({
        status: 502,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'DeepSeek API 请求失败，请检查账户或 API 配置' }),
      }),
    );

    await page.goto(`${BASE}/coach`, { waitUntil: 'networkidle' });
    await send(page, '测试错误');
    await page.getByRole('alert').waitFor({ timeout: 5000 });
    check('服务端错误可见', await page.getByText('DeepSeek API 请求失败').isVisible());
    const assistantCount = await page.getByText(/^回答 \d+$/).count();
    check('失败不产生虚假 assistant 回复', assistantCount === 0, String(assistantCount));
    check('失败后有重试入口', await page.getByRole('button', { name: '重试' }).isVisible());
    check('错误路径无页面错误', errors.length === 0, errors.join(' | '));
    await context.close();
  }

  /* ── F. 服务不可用 ──────────────────────────────────────── */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' });
    const page = await context.newPage();
    await page.route(HEALTH, (route) => route.abort('connectionrefused'));
    await page.route(CHAT, (route) => route.abort('connectionrefused'));
    await page.goto(`${BASE}/coach`, { waitUntil: 'networkidle' });
    check('服务未启动显示未连接', await page.getByText('本地服务未连接').first().isVisible());
    await send(page, '服务关了还能问吗');
    await page.getByRole('alert').waitFor({ timeout: 5000 });
    const text = await page.getByRole('alert').textContent();
    check('网络错误提示启动服务', Boolean(text?.includes('npm run server')), text ?? '');
    await context.close();
  }

  /* ── G. 移动端 ──────────────────────────────────────────── */
  {
    const { context, page, errors } = await newSession({ width: 375, height: 812 });
    await openCoach(page);
    await send(page, '手机端测试');
    await page.getByText('回答 1').waitFor({ timeout: 5000 });
    const width = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    check('375px 无横向溢出', width.scrollWidth === width.clientWidth, `${width.scrollWidth}/${width.clientWidth}`);
    check('375px 可正常对话', await page.getByText('回答 1').isVisible());
    check('375px 无页面错误', errors.length === 0, errors.join(' | '));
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
