import { chromium } from '@playwright/test';

const BASE = 'http://localhost:5173';
const HEALTH = 'http://127.0.0.1:3001/api/health';
const PLAN_API = 'http://127.0.0.1:3001/api/ai/workout-plan';
const CHAT_API = 'http://127.0.0.1:3001/api/ai/chat';

const browser = await chromium.launch({ channel: 'msedge' });
const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass, detail });

const TODAY = (() => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
})();

function seedProfile(patch = {}) {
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
        equipment: ['杠铃', '哑铃', '可调哑铃凳', '引体向上架', '绳索/龙门架', '腿举机'],
        diet: 'none',
        dailyBudget: 80,
        allergies: ['花生'],
        dislikes: ['香菜'],
        limitations: ['膝'],
        updatedAt: '2026-11-20T10:00:00.000Z',
        ...patch,
      },
    },
    version: 1,
  };
}

function recommendation(overrides = {}) {
  return {
    summary: '建议先降到每周 3 练、每次 45 分钟，给恢复留出空间。',
    goalAnalysis: '你的目标是增肌，当前频率偏高但仍在可接受范围。',
    trainingApproach: '全身三分化，复合动作优先，避免连续两天高负荷下肢。',
    recommendedSettings: { goal: 'muscle_gain', daysPerWeek: 3, minutesPerSession: 45 },
    focusGroups: ['chest', 'back'],
    reasons: ['每周 3 练更容易长期坚持', '单次 45 分钟能保证主项质量'],
    recoveryAdvice: ['保证 7 小时睡眠', '下肢训练间隔至少 48 小时'],
    safetyWarnings: ['膝盖不适时停止深蹲类动作'],
    followUpQuestions: ['你方便的训练日是哪几天？'],
    ...overrides,
  };
}

async function newSession({ viewport = { width: 1440, height: 1000 }, planResponse, chatResponse, seed = true } = {}) {
  const context = await browser.newContext({ viewport, locale: 'zh-CN' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  const planRequests = [];
  const chatRequests = [];

  await page.route(HEALTH, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, apiKeyConfigured: true }),
    }),
  );

  await page.route(PLAN_API, async (route) => {
    planRequests.push(route.request().postDataJSON());
    const payload = planResponse ?? {
      status: 200,
      body: { recommendation: recommendation(), model: 'deepseek-flash' },
    };
    await route.fulfill({
      status: payload.status,
      contentType: 'application/json',
      body: JSON.stringify(payload.body),
    });
  });

  await page.route(CHAT_API, async (route) => {
    chatRequests.push(route.request().postDataJSON());
    const payload = chatResponse ?? {
      status: 200,
      body: { answer: '可以，先确认你的训练条件，我再给你一份结构化建议。', model: 'deepseek-flash' },
    };
    await route.fulfill({
      status: payload.status,
      contentType: 'application/json',
      body: JSON.stringify(payload.body),
    });
  });

  if (seed) {
    await page.goto(`${BASE}/training`, { waitUntil: 'networkidle' });
    await page.evaluate(
      ([profile, metrics, nutrition, date]) => {
        localStorage.setItem('fitpilot:profile', JSON.stringify(profile));
        localStorage.setItem(
          'fitpilot:metrics',
          JSON.stringify({
            state: {
              entries: [{ id: 'm1', date, recordedAt: new Date().toISOString(), weightKg: 72.4 }],
            },
            version: 1,
          }),
        );
        localStorage.setItem(
          'fitpilot:nutrition',
          JSON.stringify({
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
          }),
        );
        localStorage.removeItem('fitpilot:workout-plans');
        localStorage.removeItem('fitpilot:training');
      },
      [seedProfile(), null, null, TODAY],
    );
    await page.reload({ waitUntil: 'networkidle' });
  }

  return { context, page, errors, planRequests, chatRequests };
}

async function readState(page) {
  return page.evaluate(() => {
    const plans = localStorage.getItem('fitpilot:workout-plans');
    const profile = localStorage.getItem('fitpilot:profile');
    return {
      plans: plans ? JSON.parse(plans).state.plans : [],
      profile: profile ? JSON.parse(profile).state.profile : null,
    };
  });
}

async function openAiPlan(page) {
  const entry = page.getByRole('button', { name: /AI 定制|让 AI 帮我定制/ }).first();
  await entry.click();
  await page.getByRole('heading', { name: 'AI 定制训练计划' }).waitFor({ timeout: 5000 });
}

async function requestRecommendation(page, text) {
  await page.getByLabel('训练需求描述').fill(text);
  await page.getByRole('button', { name: '生成训练建议' }).click();
  await page.getByText('AI 规划摘要').waitFor({ timeout: 5000 });
}

async function run() {
  /* ── A. 正常流程 + 采用 AI 参数 ─────────────────────────── */
  {
    const { context, page, errors, planRequests } = await newSession();
    await openAiPlan(page);

    check('训练页可打开 AI 定制入口', await page.getByRole('heading', { name: 'AI 定制训练计划' }).isVisible());
    check('默认不勾选任何个人数据', !(await page.getByLabel('规划时使用个人档案').isChecked()));

    await requestRecommendation(page, '我每周只能练 3 天，每次 45 分钟，想增肌');

    check('请求带上了用户描述', planRequests[0]?.message?.includes('3 天'), String(planRequests[0]?.message));
    check('未授权时不发送 context', planRequests[0]?.context === undefined);

    const reviewText = await page.getByRole('dialog').last().textContent();
    check('展示 AI 摘要', Boolean(reviewText?.includes('建议先降到每周 3 练')));
    check('展示参数对比', Boolean(reviewText?.includes('参数对比')));
    check('展示推荐理由', Boolean(reviewText?.includes('推荐理由')));
    check('展示安全提示', Boolean(reviewText?.includes('膝盖不适时停止深蹲')));
    check('展示重点肌群', Boolean(reviewText?.includes('胸部') && reviewText?.includes('背部')));

    await page.getByRole('button', { name: '生成计划并预览' }).click();
    await page.getByText('AI 规划摘要（建议，不是最终处方）').waitFor({ timeout: 5000 });

    const previewText = await page.getByRole('dialog').last().textContent();
    check('预览包含 AI 摘要', Boolean(previewText?.includes('建议先降到每周 3 练')));
    check('预览展示实际训练内容', Boolean(previewText?.includes('每周') && previewText?.includes('组')));
    check('预览标明本次使用数据', Boolean(previewText?.includes('本次使用数据')));

    const before = await readState(page);
    check('确认前没有写入计划', before.plans.length === 0, String(before.plans.length));

    await page.getByRole('button', { name: '确认启用' }).click();
    await page.waitForTimeout(400);

    const after = await readState(page);
    check('确认后保存为新版本', after.plans.length === 1 && after.plans[0].version === 1);
    check('计划按推荐参数生成 3 天', after.plans[0]?.weeklySchedule?.length === 3, String(after.plans[0]?.weeklySchedule?.length));
    check('采用推荐参数后档案已更新', after.profile?.daysPerWeek === 3 && after.profile?.minutesPerSession === 45, `${after.profile?.daysPerWeek}/${after.profile?.minutesPerSession}`);
    check('档案姓名未被破坏', after.profile?.name === '林岸');
    check('正常流程无页面错误', errors.length === 0, errors.join(' | '));
    await context.close();
  }

  /* ── B. 保留当前档案设置 ─────────────────────────────────── */
  {
    const { context, page } = await newSession();
    await openAiPlan(page);
    await requestRecommendation(page, '帮我排一个训练计划');

    await page.getByLabel(/保留当前档案设置/).check();
    await page.getByRole('button', { name: '生成计划并预览' }).click();
    await page.getByRole('button', { name: '确认启用' }).click();
    await page.waitForTimeout(400);

    const state = await readState(page);
    check('拒绝推荐设置时档案不变', state.profile?.daysPerWeek === 4 && state.profile?.minutesPerSession === 60, `${state.profile?.daysPerWeek}/${state.profile?.minutesPerSession}`);
    check('计划按当前档案生成 4 天', state.plans[0]?.weeklySchedule?.length === 4, String(state.plans[0]?.weeklySchedule?.length));
    await context.close();
  }

  /* ── C. 授权档案后才发送上下文 ───────────────────────────── */
  {
    const { context, page, planRequests } = await newSession();
    await openAiPlan(page);

    await page.getByLabel('规划时使用个人档案').check();
    const consentBox = page.getByLabel(/我了解这些数据会经本地 Node 服务发送给 DeepSeek/);
    check('首次授权需要单独同意', await consentBox.isVisible());
    await consentBox.check();

    await requestRecommendation(page, '根据我的档案给点建议');
    const body = planRequests[0];
    check('授权后携带 profile', Boolean(body?.context?.profile));
    check('授权范围只含勾选类别', JSON.stringify(body?.contextCategories) === JSON.stringify(['profile']), JSON.stringify(body?.contextCategories));
    check('不下发身体数据', body?.context?.metrics === undefined);
    check('不下发运动限制（需单独授权）', body?.context?.limitations === undefined);
    check('不下发姓名', !JSON.stringify(body).includes('林岸'));
    check('不下发过敏与忌口', !JSON.stringify(body).includes('花生') && !JSON.stringify(body).includes('香菜'));
    await context.close();
  }

  /* ── D. 取消预览不改变任何数据 ───────────────────────────── */
  {
    const { context, page } = await newSession();
    await openAiPlan(page);
    await requestRecommendation(page, '给我一份计划');

    await page.getByRole('button', { name: '生成计划并预览' }).click();
    await page.getByRole('dialog').last().getByRole('button', { name: '取消' }).click();
    await page.waitForTimeout(300);

    const state = await readState(page);
    check('取消预览后不写计划', state.plans.length === 0);
    check('取消预览后不改档案', state.profile?.daysPerWeek === 4);
    check('取消后回到建议步骤', await page.getByText('AI 规划摘要').isVisible());
    await context.close();
  }

  /* ── E. AI 返回非法参数 ──────────────────────────────────── */
  {
    const { context, page } = await newSession({
      planResponse: {
        status: 200,
        body: { recommendation: recommendation({ recommendedSettings: { daysPerWeek: 9 } }), model: 'deepseek-flash' },
      },
    });
    await openAiPlan(page);
    await page.getByLabel('训练需求描述').fill('随便排');
    await page.getByRole('button', { name: '生成训练建议' }).click();
    await page.getByRole('alert').waitFor({ timeout: 5000 });

    check('非法 daysPerWeek 被前端拒绝', await page.getByText(/daysPerWeek|不符合约定/).first().isVisible());
    const state = await readState(page);
    check('非法建议不会生成计划', state.plans.length === 0);
    await context.close();
  }

  /* ── F. 服务端错误 ───────────────────────────────────────── */
  {
    const { context, page } = await newSession({
      planResponse: { status: 502, body: { error: 'AI 返回的训练建议不符合约定结构' } },
    });
    await openAiPlan(page);
    await page.getByLabel('训练需求描述').fill('给我计划');
    await page.getByRole('button', { name: '生成训练建议' }).click();
    await page.getByRole('alert').waitFor({ timeout: 5000 });

    check('服务端错误可见', await page.getByText('不符合约定结构').isVisible());
    const state = await readState(page);
    check('失败不改变旧计划', state.plans.length === 0);
    await context.close();
  }

  /* ── G. 档案不完整 ───────────────────────────────────────── */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' });
    const page = await context.newPage();
    await page.route(HEALTH, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, apiKeyConfigured: true }) }),
    );
    await page.goto(`${BASE}/coach`, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.removeItem('fitpilot:profile'));
    await page.reload({ waitUntil: 'networkidle' });

    await page.getByRole('button', { name: 'AI 定制训练计划' }).click();
    check('档案缺失时提示先完善', await page.getByRole('heading', { name: '先完善个人档案' }).isVisible());
    check('提供去档案页的入口', await page.getByRole('link', { name: '去完善档案' }).isVisible());
    await context.close();
  }

  /* ── H. Coach 入口与意图识别 ─────────────────────────────── */
  {
    const { context, page, errors } = await newSession();
    await page.goto(`${BASE}/coach`, { waitUntil: 'networkidle' });

    await page.getByRole('button', { name: 'AI 定制训练计划' }).click();
    check('Coach 页可打开 AI 定制', await page.getByRole('heading', { name: 'AI 定制训练计划' }).isVisible());
    await page.getByRole('button', { name: '取消' }).click();

    await page.getByLabel('给教练发消息').fill('帮我制定一个每周四练的增肌计划');
    await page.getByLabel('给教练发消息').press('Enter');
    await page.getByText('查看训练计划建议').waitFor({ timeout: 5000 });
    check('识别训练规划意图并给出入口', await page.getByRole('button', { name: '查看训练计划建议' }).isVisible());

    await page.getByRole('button', { name: '查看训练计划建议' }).click();
    await page.getByRole('heading', { name: 'AI 定制训练计划' }).waitFor();
    const prefill = await page.getByLabel('训练需求描述').inputValue();
    check('入口带入原需求描述', prefill.includes('每周四练'), prefill);
    check('Coach 流程无页面错误', errors.length === 0, errors.join(' | '));
    await context.close();
  }

  /* ── I. 375px ────────────────────────────────────────────── */
  {
    const { context, page, errors } = await newSession({ viewport: { width: 375, height: 812 } });
    await openAiPlan(page);
    await requestRecommendation(page, '手机端定制');

    const width = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    check('375px 规划流程无横向溢出', width.scrollWidth === width.clientWidth, `${width.scrollWidth}/${width.clientWidth}`);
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
