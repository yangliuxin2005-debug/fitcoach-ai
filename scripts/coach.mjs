import { chromium } from '@playwright/test';

const BASE = 'http://localhost:5173';
const CHAT = 'http://127.0.0.1:3001/api/ai/chat';
const HEALTH = 'http://127.0.0.1:3001/api/health';

const browser = await chromium.launch({ channel: 'msedge' });
const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass, detail });

async function newPage(viewport = { width: 1440, height: 1000 }) {
  const context = await browser.newContext({ viewport, locale: 'zh-CN' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  return { context, page, errors };
}

async function mockHealth(page, payload = { ok: true, apiKeyConfigured: true }) {
  await page.route(HEALTH, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) }),
  );
}

async function send(page, text) {
  await page.getByLabel('给教练发消息').fill(text);
  await page.getByLabel('给教练发消息').press('Enter');
}

async function run() {
  /* 1. 正常回复 + 加载状态 */
  {
    const { context, page, errors } = await newPage();
    await mockHealth(page);
    let calls = 0;
    await page.route(CHAT, async (route) => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 400));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          answer: '这周先保持三次全身训练，主项留 2 次余力，睡眠优先。',
          model: 'deepseek-flash',
        }),
      });
    });

    await page.goto(`${BASE}/coach`, { waitUntil: 'networkidle' });
    check('健康检查后显示已连接', await page.getByText('本地 AI 已连接').first().isVisible());
    check('初始为空对话（不展示假历史）', await page.getByText('有什么想问教练的？').isVisible());

    await send(page, '这周训练怎么安排？');
    const loading = await page.getByText('教练正在思考…').isVisible();
    const disabledWhileLoading = await page.getByRole('button', { name: '发送' }).isDisabled();
    check('发送后出现加载状态', loading);
    check('请求中禁止重复提交', disabledWhileLoading);

    await page.getByText('这周先保持三次全身训练', { exact: false }).waitFor({ timeout: 5000 });
    const answerVisible = await page.getByText('这周先保持三次全身训练', { exact: false }).isVisible();
    check('显示模型返回内容', answerVisible);
    check('显示模型名称', await page.getByText('· deepseek-flash').isVisible());
    check('请求只发送一次', calls === 1, String(calls));
    check('成功路径无页面错误', errors.length === 0, errors.join(' | '));

    /* 2. 连续对话 */
    await send(page, '那蛋白呢？');
    await page.getByText('这周先保持三次全身训练', { exact: false }).nth(1).waitFor({ timeout: 5000 });
    const userBubbles = await page.getByText(/这周训练怎么安排|那蛋白呢/).count();
    check('连续发送两条问题', userBubbles === 2, String(userBubbles));
    check('连续两次回复', calls === 2, String(calls));
    const inputValue = await page.getByLabel('给教练发消息').inputValue();
    check('发送后输入框清空', inputValue === '');
    await context.close();
  }

  /* 3. 服务返回错误 */
  {
    const { context, page, errors } = await newPage();
    await mockHealth(page);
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
    const message = await page.getByRole('alert').textContent();
    check('服务端错误原样展示', Boolean(message?.includes('DeepSeek API 请求失败')), message ?? '');
    await page.getByLabel('给教练发消息').fill('再试一次');
    check(
      '错误后可以继续输入发送',
      !(await page.getByRole('button', { name: '发送' }).isDisabled()),
    );
    check('错误消息带重试入口', await page.getByRole('button', { name: '重试' }).isVisible());
    check('错误路径无页面错误', errors.length === 0, errors.join(' | '));
    await context.close();
  }

  /* 4. Node 服务不可用（网络失败） */
  {
    const { context, page, errors } = await newPage();
    await page.route(HEALTH, (route) => route.abort('connectionrefused'));
    await page.route(CHAT, (route) => route.abort('connectionrefused'));

    await page.goto(`${BASE}/coach`, { waitUntil: 'networkidle' });
    check('服务未启动时显示未连接', await page.getByText('本地服务未连接').first().isVisible());

    await send(page, '服务关了还能问吗');
    await page.getByRole('alert').waitFor({ timeout: 5000 });
    const text = await page.getByRole('alert').textContent();
    check('网络失败提示启动本地服务', Boolean(text?.includes('npm run server')), text ?? '');
    check('网络失败路径无页面错误', errors.length === 0, errors.join(' | '));
    await context.close();
  }

  /* 5. 服务在线但未配置 Key */
  {
    const { context, page } = await newPage();
    await mockHealth(page, { ok: true, apiKeyConfigured: false });
    await page.route(CHAT, (route) =>
      route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: '尚未配置 DeepSeek API Key' }),
      }),
    );

    await page.goto(`${BASE}/coach`, { waitUntil: 'networkidle' });
    check('未配置 Key 时状态提示', await page.getByText('服务未配置 Key').first().isVisible());
    await send(page, '你好');
    await page.getByRole('alert').waitFor({ timeout: 5000 });
    check(
      '未配置 Key 的错误可见',
      await page.getByRole('alert').getByText('尚未配置 DeepSeek API Key').isVisible(),
    );
    await context.close();
  }

  /* 6. 空消息 */
  {
    const { context, page } = await newPage();
    await mockHealth(page);
    let calls = 0;
    await page.route(CHAT, async (route) => {
      calls += 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ answer: 'ok', model: 'deepseek-flash' }),
      });
    });

    await page.goto(`${BASE}/coach`, { waitUntil: 'networkidle' });
    const disabled = await page.getByRole('button', { name: '发送' }).isDisabled();
    check('空输入时发送按钮禁用', disabled);

    await page.getByLabel('给教练发消息').fill('   ');
    await page.getByLabel('给教练发消息').press('Enter');
    await page.waitForTimeout(300);
    check('空白消息不会发送', calls === 0, String(calls));
    check(
      '空白消息不产生气泡',
      await page.getByText('有什么想问教练的？').isVisible(),
    );
    await context.close();
  }

  /* 7. 375px */
  {
    const { context, page, errors } = await newPage({ width: 375, height: 812 });
    await mockHealth(page);
    await page.route(CHAT, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ answer: '手机端也能正常收到回复。', model: 'deepseek-flash' }),
      }),
    );

    await page.goto(`${BASE}/coach`, { waitUntil: 'networkidle' });
    await send(page, '手机端测试');
    await page.getByText('手机端也能正常收到回复').waitFor({ timeout: 5000 });

    const width = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    check('375px 对话页无横向溢出', width.scrollWidth === width.clientWidth, `${width.scrollWidth}/${width.clientWidth}`);
    check('375px 可发送并收到回复', await page.getByText('手机端也能正常收到回复').isVisible());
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
