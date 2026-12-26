/* study-hub 双科目冒烟：真实题库，不注入夹具。 */
const fs = require("fs");
const path = require("path");
const http = require("http");
const assert = require("assert");
let webkit, chromium;
try { ({ webkit, chromium } = require("playwright-core")); }
catch (e) { ({ webkit, chromium } = require(path.resolve(__dirname, "..", "..", "modern-history-review", "node_modules", "playwright-core"))); }

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "test-results");
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".md": "text/markdown; charset=utf-8"
};

function webkitExe() {
  if (process.env.WEBKIT_EXE && fs.existsSync(process.env.WEBKIT_EXE)) return process.env.WEBKIT_EXE;
  const base = path.join(process.env.LOCALAPPDATA || "", "ms-playwright");
  if (!fs.existsSync(base)) return undefined;
  for (const d of fs.readdirSync(base).filter((n) => n.startsWith("webkit-")).sort().reverse()) {
    const p = path.join(base, d, "Playwright.exe");
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || "/").split("?")[0]);
  if (p === "/") p = "/index.html";
  const target = path.resolve(ROOT, "." + p);
  if (!target.startsWith(ROOT)) { res.writeHead(403); res.end("forbidden"); return; }
  fs.readFile(target, (err, buf) => {
    if (err) { res.writeHead(404, { "content-type": "text/plain" }); res.end("not found"); return; }
    res.writeHead(200, { "content-type": MIME[path.extname(target).toLowerCase()] || "application/octet-stream" });
    res.end(buf);
  });
});

(async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port + "/";
  const useChromium = process.env.USE_CHROMIUM === "1";
  const browser = useChromium
    ? await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXE || undefined, args: ["--no-sandbox"] })
    : await webkit.launch({ headless: true, executablePath: webkitExe() });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "zh-CN",
    serviceWorkers: "block"
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

  const freshTunnelEndpoint = "https://fresh123.app.lhr.life/v1/chat/completions";
  const staleRawEndpoint = "https://stale000.app.lhr.life/v1/chat/completions";
  const chatRequests = [];
  let gistApiCalls = 0;
  let fallbackMode = false;
  let queueTestMode = false;
  let queueAttempts = 0;
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  };
  await page.route(/\/openai(\?.*)?$|\/v1\/chat\/completions(\?.*)?$/, async (route) => {
    const req = route.request();
    const url = req.url();
    if (req.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }
    chatRequests.push({ url: url, fallback: fallbackMode });
    if (fallbackMode && !url.startsWith("http://127.0.0.1:8899/")) {
      await route.abort("failed");
      return;
    }
    if (queueTestMode) {
      queueAttempts++;
      if (queueAttempts === 1) {
        await route.fulfill({
          status: 402,
          headers: Object.assign({ "Content-Type": "application/json" }, corsHeaders),
          body: JSON.stringify({ error: { message: "Free limit reached: 1 reply every 45 seconds per network. Please wait 1 seconds" } })
        });
        return;
      }
      await route.fulfill({
        status: 200,
        headers: Object.assign({ "Content-Type": "application/json" }, corsHeaders),
        body: JSON.stringify({ choices: [{ message: { content: "这是免费通道排队重试成功讲解：先看标准答案。" } }] })
      });
      return;
    }
    const content = fallbackMode ? "本地 8899 回退测试讲解" : "这是免费额度的测试讲解：先看时间点。";
    await route.fulfill({
      status: 200,
      headers: Object.assign({ "Content-Type": "application/json" }, corsHeaders),
      body: JSON.stringify({ choices: [{ message: { content: content } }] })
    });
  });
  // 模拟手机/公网环境：阻断本机健康探测，让默认免费模式走 Gist 发现公网入口
  await page.route("**/health", (route) => route.abort("failed"));
  await page.route(/api\.github\.com\/gists\//, (route) => {
    gistApiCalls++;
    route.fulfill({
      status: 200,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({
        files: {
          "ai-endpoint.json": {
            content: JSON.stringify({ endpoint: freshTunnelEndpoint, model: "dashscope-aliyuncs/deepseek-v4.1-flash-1214" })
          }
        }
      })
    });
  });
  await page.route("**/ai-endpoint.json*", (route) => route.fulfill({
    status: 200,
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    body: JSON.stringify({
      endpoint: staleRawEndpoint,
      model: "dashscope-aliyuncs/deepseek-v4.1-flash-1214"
    })
  }));
  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForSelector(".subject-card");
  assert.strictEqual(await page.locator(".subject-card").count(), 3, "three subjects");
  const hubText = await page.locator("#main").innerText();
  assert(hubText.includes("沛沛专属"), "hub title");
  assert(hubText.includes("人体解剖学"), "anatomy card");
  assert(hubText.includes("计算机"), "cs card");
  assert(hubText.includes("342"), "cs total on hub");
  assert(hubText.includes("1,405"), "hub history denominator uses source count");
  assert(hubText.includes("726"), "hub anatomy denominator uses cleaned full bank");
  await page.screenshot({ path: path.join(OUT, "hub.png"), fullPage: true });

  // 历史
  await page.click('[data-subject="history"]');
  await page.waitForSelector("#main .hero");
  let text = await page.locator("#main").innerText();
  assert(text.includes("纲要刷题"), "history brand");
  assert(text.includes("按章刷题"), "history chapter title");
  assert(text.includes("1,405") || text.includes("1405"), "history source total");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSubject().id), "history");
  await page.screenshot({ path: path.join(OUT, "history-home.png"), fullPage: true });

  await page.click('#tabbar [data-path="quiz"]');
  await page.click('.chapter-btn');
  await page.waitForSelector("#sessionClock");
  const navInfo = await page.evaluate(() => {
    const s = window.__MH_TEST__.getSession();
    return { len: s.ids.length, index: s.index, answered: window.__MH_TEST__.getState().stats.answered };
  });
  assert(navInfo.len >= 3, "chapter has enough questions for navigation");
  await page.click('.qp-btn[data-action="next-q"]');
  await page.waitForFunction(() => window.__MH_TEST__.getSession().index === 1);
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getState().stats.answered), navInfo.answered, "skipping to next via pager does not count as answered");
  await page.click('.qp-btn[data-action="prev-q"]');
  await page.waitForFunction(() => window.__MH_TEST__.getSession().index === 0);
  await page.click('.qp-mid[data-action="quiz-nav"]');
  await page.waitForSelector("#quizNavSheet:not([hidden])");
  assert.strictEqual(await page.locator(".qn-item").count(), navInfo.len, "quiz nav sheet lists all questions");
  await page.click('.qn-item[data-index="2"]');
  await page.waitForSelector("#quizNavSheet", { state: "hidden" });
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSession().index), 2, "jump directly to question 3");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getState().stats.answered), navInfo.answered, "jumping does not count as answered");
  await page.click('.qp-mid[data-action="quiz-nav"]');
  await page.click('.qn-item[data-index="0"]');
  await page.waitForSelector("#quizNavSheet", { state: "hidden" });
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSession().index), 0, "jump back to question 1");
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => window.__MH_TEST__.getSession().index === 1);
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(() => window.__MH_TEST__.getSession().index === 0);
  const firstHist = await page.evaluate(() => {
    const s = window.__MH_TEST__.getSession();
    const q = window.__MH_TEST__.getData().items.find((x) => x.id === s.ids[s.index]);
    const letters = String(q.ans || "").toUpperCase().replace(/[^A-H]/g, "");
    const choices = q.options && q.options.length ? q.options.map((_, i) => String.fromCharCode(65 + i)) : ["A", "B"];
    let wrong;
    if (q.type === "judge") {
      const truthy = ["对", "正确", "√", "是", "A"].includes(String(q.ans || "").trim());
      wrong = truthy ? "B" : "A";
    } else {
      wrong = choices.find((x) => !letters.includes(x)) || "A";
    }
    return wrong;
  });
  await page.click('.option[data-key="' + firstHist + '"]');
  if (await page.locator('[data-action="submit"]').count()) await page.click('[data-action="submit"]');
  await page.waitForTimeout(100);
  const historyAnswered = await page.evaluate(() => window.__MH_TEST__.getState().stats.answered);
  assert(historyAnswered >= 1, "history answer saved");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.key), "studyhub:v1:history", "history store key");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getUsefulExplanation("mh-ch1-001")), "", "generic history explanation hidden");
  assert((await page.evaluate(() => window.__MH_TEST__.getUsefulExplanation("mh-ch1-004"))).startsWith("关键词"), "useful keyword tail extracted from generic explanation");
  assert((await page.evaluate(() => window.__MH_TEST__.getUsefulExplanation("mh-x-001"))).includes("共产党人"), "useful source-keyword explanation kept");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.fillParts("mh-ch7-102").length), 2, "pipe-delimited history fill splits into two blanks");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.answerText("mh-ch7-102")), "反饥饿；反内战", "multi-fill answer text grouped by blank");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.checkAnswer("mh-ch7-102", [], "反饥饿；反内战")), true, "two history blanks graded separately");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.checkAnswer("mh-ch7-102", [], "反饥饿；反妥协")), false, "wrong second blank rejected");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.fillParts("mh-x-001").length), 1, "source parentheses are not extra graded blanks");
  assert((await page.evaluate(() => window.__MH_TEST__.displayStem("mh-x-001"))).includes("（……）"), "non-graded source omission is visually marked");
  await page.click('[data-action="ask-ai"]');
  await page.waitForSelector("#aiSheet:not([hidden])");
  await page.waitForFunction(() => document.getElementById("aiSheetBody").textContent.includes("免费额度的测试讲解"));
  assert((await page.locator("#aiSheetBody").innerText()).includes("免费额度"), "AI default answer shown without key");
  assert.strictEqual(gistApiCalls, 0, "cloud free AI does not depend on Gist tunnel discovery");
  assert(chatRequests.length === 1 && chatRequests[0].url.indexOf("https://text.pollinations.ai/openai") === 0, "default AI calls cloud free endpoint directly: " + JSON.stringify(chatRequests));
  await page.click("#aiSheetClose");
  await page.click('[data-action="ask-ai"]');
  await page.waitForSelector("#aiSheet:not([hidden])");
  await page.waitForFunction(() => document.getElementById("aiSheetActions").textContent.includes("本机缓存"));
  assert.strictEqual(chatRequests.length, 1, "cached answer reopens without a new request");
  assert((await page.locator("#aiSheetBody").innerText()).includes("免费额度"), "cached answer still shown");
  await page.click("#aiSheetClose");
  await page.click('[data-action="exit-quiz"]');

  // 同一科退出 + 刷新后仍能继续上次，不丢进度；错题本写入
  await page.waitForSelector('[data-action="resume-session"]');
  const resumeText = await page.locator('[data-action="resume-session"]').innerText();
  assert(resumeText.includes("继续上次") && resumeText.includes("2 / 20"), "resume card after exit");
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector('[data-action="resume-session"]');
  await page.screenshot({ path: path.join(OUT, "history-resume.png"), fullPage: true });
  await page.click('[data-action="resume-session"]');
  await page.waitForSelector("#sessionClock");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSession().index), 1, "resumed at next question");
  const wrongQ = await page.evaluate(() => {
    const s = window.__MH_TEST__.getSession();
    const q = window.__MH_TEST__.getData().items.find((x) => x.id === s.ids[s.index]);
    const letters = String(q.ans || "").toUpperCase().replace(/[^A-H]/g, "");
    const choices = q.options && q.options.length ? q.options.map((_, i) => String.fromCharCode(65 + i)) : ["A", "B"];
    let wrong;
    if (q.type === "judge") {
      const truthy = ["对", "正确", "√", "是", "A"].includes(String(q.ans || "").trim());
      wrong = truthy ? "B" : "A";
    } else {
      wrong = choices.find((x) => !letters.includes(x)) || "A";
    }
    return { id: q.id, stem: q.stem, wrong: wrong, type: q.type };
  });
  if (["single", "multi", "judge"].includes(wrongQ.type)) {
    await page.click('.option[data-key="' + wrongQ.wrong + '"]');
    if (await page.locator('[data-action="submit"]').count()) await page.click('[data-action="submit"]');
    await page.waitForTimeout(100);
    assert(await page.evaluate((id) => !!window.__MH_TEST__.getState().wrong[id], wrongQ.id), "wrong answer saved to wrong book");
  }
  await page.click('[data-action="exit-quiz"]');
  await page.click('[data-action="nav"][data-path="wrong"]');
  await page.waitForSelector("#main .wrong-item");
  const wrongBookText = (await page.locator("#main").innerText()).replace(/\s+/g, "");
  const wrongStateKeys = Object.keys((await page.evaluate(() => window.__MH_TEST__.getState().wrong)) || {});
  const wrongStateItem = await page.evaluate((keys) => {
    const items = window.__MH_TEST__.getData().items;
    for (const k of keys) { const q = items.find((x) => x.id === k); if (q) return String(q.stem || ""); }
    return "";
  }, wrongStateKeys);
  assert(wrongStateKeys.length >= 1 && wrongBookText.includes(wrongStateItem.replace(/\s+/g, "").slice(0, 10)), "wrong book shows missed history question");
  await page.click('#tabbar [data-path="home"]');

  // 模拟 AI 接口（SSE 流式 + 结构化图文排版）：不泄露真实 key，验证弹层、流式解析与返回内容
  await context.route("**/mock-ai", (route) => {
    const sse = [
      'data: {"choices":[{"delta":{"content":"**一句话结论**：这是测试讲解：关键是时间点对应正确项。\\n"}}]}',
      '',
      'data: {"choices":[{"delta":{"content":"**其他选项为什么错**：\\n- A：时间点对应正确项 ✅\\n- B：与题干时间不符 ❌\\n"}}]}',
      '',
      'data: [DONE]',
      ''
    ].join("\n");
    route.fulfill({
      status: 200,
      headers: { "Content-Type": "text/event-stream; charset=utf-8" },
      body: sse
    });
  });
  await page.click('#tabbar [data-path="quiz"]');
  await page.click('.chapter-btn');
  await page.waitForSelector("#sessionClock");
  await page.evaluate(() => localStorage.setItem("studyhub:v1:ai", JSON.stringify({
    endpoint: location.origin + "/mock-ai", model: "deepseek-chat", key: "test-key"
  })));
  const histAiWrong = await page.evaluate(() => {
    const s = window.__MH_TEST__.getSession();
    const q = window.__MH_TEST__.getData().items.find((x) => x.id === s.ids[s.index]);
    const letters = String(q.ans || "").toUpperCase().replace(/[^A-H]/g, "");
    const choices = q.options && q.options.length ? q.options.map((_, i) => String.fromCharCode(65 + i)) : ["A", "B"];
    if (q.type === "judge") {
      const truthy = ["对", "正确", "√", "是", "A"].includes(String(q.ans || "").trim());
      return truthy ? "B" : "A";
    }
    return choices.find((x) => !letters.includes(x)) || "A";
  });
  await page.click('.option[data-key="' + histAiWrong + '"]');
  if (await page.locator('[data-action="submit"]').count()) await page.click('[data-action="submit"]');
  await page.waitForSelector('[data-action="ask-ai"]');
  await page.waitForSelector(".q-card .ai-figure");
  await page.locator(".q-card .ai-figure").first().scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const img = document.querySelector(".q-card .ai-figure img");
    return !!img && img.complete && img.naturalWidth > 0;
  }, null, { timeout: 8000 });
  assert((await page.locator(".q-card .ai-figure img").first().getAttribute("src")).startsWith("assets/ai-figures/"), "textbook figure shown on question card");
  await page.screenshot({ path: path.join(OUT, "question-figure.png"), fullPage: true });
  await page.click('[data-action="ask-ai"]');
  await page.waitForFunction(() => {
    const b = document.getElementById("aiSheetBody");
    return b && b.textContent.includes("这是测试讲解");
  });
  assert((await page.locator("#aiSheetBody").innerText()).includes("关键是时间点"), "AI mock answer shown");
  assert((await page.locator("#aiQuickCard").innerText()).includes("正确答案"), "AI quick answer card shown");
  assert((await page.locator(".ai-sec-head").count()) >= 2, "AI structured section headers rendered");
  assert.strictEqual(await page.locator(".ai-opt-row.is-right").count(), 1, "AI correct option card rendered");
  assert.strictEqual(await page.locator(".ai-opt-row.is-wrong").count(), 1, "AI wrong option card rendered");
  assert.strictEqual(await page.locator("#aiSheetBody .ai-figure").count(), 0, "textbook figure is not inside AI sheet");
  await page.screenshot({ path: path.join(OUT, "ai-sheet.png"), fullPage: true });
  await page.click("#aiSheetClose");
  await page.click('[data-action="exit-quiz"]');

  // 去科目中心，回首页
  await page.click('#main [data-action="subjects"]');
  await page.waitForSelector(".subject-card");
  const hub2 = await page.locator("#main").innerText();
  assert(/已刷\s*[1-9]/.test(hub2), "hub shows history progress");

  // 解剖
  await page.click('[data-subject="anatomy"]');
  await page.waitForSelector("#main .hero");
  text = await page.locator("#main").innerText();
  assert(text.includes("解剖刷题"), "anatomy brand");
  assert(text.includes("按系统刷题"), "anatomy chapter title");
  assert(text.includes("342") || text.includes("1,405") === false, "anatomy source total");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSubject().id), "anatomy");
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("#main .hero");
  assert((await page.locator("#main").innerText()).includes("解剖刷题"), "anatomy direct hash reload");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getState().stats.answered), 0, "anatomy state isolated");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.key), "studyhub:v1:anatomy", "anatomy store key");
  await page.screenshot({ path: path.join(OUT, "anatomy-home.png"), fullPage: true });

  // 独立教材图库：按系统展示 160 张解剖教材图（第9版原图）
  await page.click('#main [data-path="gallery"]');
  await page.waitForSelector(".gallery-grid .gallery-item");
  const galleryText = await page.locator("#main").innerText();
  assert(galleryText.includes("教材图库"), "gallery page title");
  assert(galleryText.includes("160 张图"), "gallery lists all 160 anatomy figures");
  assert.strictEqual(await page.locator(".gallery-item").count(), 160, "gallery item count");
  await page.waitForFunction(() => {
    const img = document.querySelector(".gallery-item img");
    return !!img && img.complete && img.naturalWidth > 0;
  }, null, { timeout: 8000 });
  await page.screenshot({ path: path.join(OUT, "textbook-gallery.png"), fullPage: false });

  // 解剖教材页：无历史专属标签
  await page.click('#tabbar [data-path="notes"]');
  await page.waitForFunction(() => location.hash.indexOf("notes") !== -1 && document.getElementById("main") && document.getElementById("main").innerText.includes("教材过关"), null, { timeout: 8000 });
  const notesText = await page.locator("#main").innerText();
  assert(notesText.includes("教材过关"), "notes page");
  assert(!notesText.includes("时间轴"), "no timeline tab for anatomy");
  assert(!notesText.includes("对比"), "no compare tab for anatomy");

  // 解剖刷题
  await page.click('#tabbar [data-path="quiz"]');
  await page.click('.chapter-btn');
  await page.waitForSelector("#sessionClock");
  await page.click('.option[data-key="B"]');
  if (await page.locator('[data-action="submit"]').count()) await page.click('[data-action="submit"]');
  await page.waitForSelector(".q-card .ai-figure", { timeout: 8000 });
  assert(await page.locator(".feedback.bad").count() === 1, "wrong answer stays on question with explanation");
  assert(await page.locator(".q-card .ai-figure").count() >= 1, "anatomy question shows textbook figure");
  assert(await page.evaluate(() => {
    const c = document.querySelector(".q-card");
    const fig = c && c.querySelector(".ai-figure");
    const fb = c && c.querySelector(".feedback");
    return !!(fig && fb && (fb.compareDocumentPosition(fig) & Node.DOCUMENT_POSITION_FOLLOWING));
  }), "figure is placed below the explanation in the question card");
  await page.screenshot({ path: path.join(OUT, "anatomy-question-figure-1.0.16.png"), fullPage: true });
  assert(await page.evaluate(() => window.__MH_TEST__.getState().stats.answered) >= 1, "anatomy answer saved");
  await page.click('[data-action="exit-quiz"]');

  // 答对后自动进入下一题（无自评按钮、无需再点“下一题”）
  await page.click('#tabbar [data-path="quiz"]');
  await page.click('.chapter-btn');
  await page.waitForSelector("#sessionClock");
  assert.strictEqual(await page.locator('[data-action="submit"]').count(), 0, "single/judge has no bottom submit button");
  await page.click('.option[data-key="A"]');
  await page.waitForFunction(() => {
    const s = window.__MH_TEST__.getSession();
    return s && s.index === 1;
  }, null, { timeout: 4000 });
  await page.screenshot({ path: path.join(OUT, "anatomy-auto-next-1.0.19.png"), fullPage: true });
  await page.click('[data-action="exit-quiz"]');

  // 看题背答案：全部 342 道资料原题一页展示，滑过自动标绿，不需要“记住了/没记住”
  await page.click('#tabbar [data-path="quiz"]');
  await page.waitForSelector('[data-action="start-read"]', { timeout: 10000 });
  await page.click('[data-action="start-read"]');
  await page.waitForSelector(".read-all-page");
  assert.strictEqual(await page.locator(".read-item").count(), 342, "read-all shows all 342 source questions");
  assert.strictEqual(await page.locator('[data-action="read-know"], [data-action="self"]').count(), 0, "no forced self-grade buttons in read-all");
  await page.evaluate(() => { const el = document.querySelectorAll(".read-item")[1]; if (el) el.scrollIntoView(); });
  await page.waitForFunction(() => document.querySelectorAll(".read-item.seen").length >= 1, null, { timeout: 4000 });
  await page.screenshot({ path: path.join(OUT, "anatomy-read-all-1.0.19.png"), fullPage: false });
  await page.click('[data-action="read-exit"]');

  // 解剖额外模式：全部 726 题，每批 20 道（完整题库不再有伪题）
  await page.click('#tabbar [data-path="quiz"]');
  await page.waitForSelector('[data-action="start-all-bank"]', { timeout: 10000 });
  await page.screenshot({ path: path.join(OUT, "anatomy-practice-menu.png"), fullPage: true });
  assert.strictEqual(await page.locator('[data-action="start-all-bank"]').count(), 1, "anatomy all-bank entry");
  await page.click('[data-action="start-all-bank"]');
  await page.waitForSelector("#sessionClock");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSession().ids.length), 20, "all-bank batch 20");
  await page.click('[data-action="exit-quiz"]');

  // 考研共享模式：看释义猜名词（解剖）
  await page.click('#tabbar [data-path="quiz"]');
  await page.click('[data-action="start-term-guess"]');
  await page.waitForSelector(".option");
  assert.strictEqual(await page.locator(".option").count(), 4, "term guess four options");
  assert.strictEqual(await page.locator(".keywords").count(), 0, "term guess hides keyword hint");
  await page.click('[data-action="exit-quiz"]');

  // 模拟考（解剖）
  await page.click('#tabbar [data-path="me"]');
  await page.click('[data-path="mock"]');
  await page.waitForSelector('[data-action="start-mock"]');
  await page.click('[data-action="start-mock"]');
  await page.waitForSelector("#main .option");
  assert((await page.locator("#main").innerText()).includes("交卷"), "mock exam opens");
  await page.click('#tabbar [data-path="home"]');

  // 设置页 AI 表单
  await page.evaluate(() => { location.hash = "#/settings?subject=anatomy"; });
  await page.waitForSelector("#aiEndpoint");
  assert.strictEqual(await page.locator('[data-action="save-ai"]').count(), 1, "AI settings form present");
  assert.strictEqual(await page.locator("#aiKey").getAttribute("type"), "password", "API key is masked");
  const freeDefault = await page.evaluate(() => window.__MH_TEST__.aiDefault());
  assert(/^https:\/\/text\.pollinations\.ai\/openai$/.test(freeDefault.endpoint), "free default is cloud endpoint: " + freeDefault.endpoint);
  assert.strictEqual(freeDefault.model, "openai", "free default model constant");
  const openSettings = async function () {
    await page.evaluate(() => { location.hash = "#/home?subject=anatomy"; });
    await page.waitForSelector("#main .hero");
    await page.evaluate(() => { location.hash = "#/settings?subject=anatomy"; });
    await page.waitForSelector("#aiEndpoint");
  };
  await page.evaluate(() => localStorage.removeItem("studyhub:v1:ai"));
  await openSettings();
  assert.strictEqual(await page.locator("#aiEndpoint").inputValue(), freeDefault.endpoint, "free default endpoint");
  assert.strictEqual(await page.locator("#aiModel").inputValue(), "openai", "free default model");
  await page.screenshot({ path: path.join(OUT, "settings-ai.png"), fullPage: true });

  // 旧 Serveo / localhost.run / tunnelmole 隧道地址无 Key 时全部自动迁到云端免费默认，不破坏自定义配置
  for (const oldEndpoint of [
    "https://6432151ff2153197-49-93-87-137.serveousercontent.com/v1/chat/completions",
    "https://aa6530ea6cf662dd-114-221-1-70.serveousercontent.com/v1/chat/completions",
    "https://8e3ee4ee32aa19.app.lhr.life/v1/chat/completions",
    "https://5mktql-ip-114-221-1-71.tunnelmole.net/v1/chat/completions"
  ]) {
    await page.evaluate((ep) => localStorage.setItem("studyhub:v1:ai", JSON.stringify({
      endpoint: ep, model: "dashscope-aliyuncs/deepseek-v4.1-flash-1214", key: ""
    })), oldEndpoint);
    await openSettings();
    assert.strictEqual(await page.locator("#aiEndpoint").inputValue(), freeDefault.endpoint, "legacy Serveo migrated: " + oldEndpoint);
    assert.strictEqual(await page.locator("#aiModel").inputValue(), "openai", "legacy free model migrated");
    assert.strictEqual(await page.locator("#aiKey").inputValue(), "", "legacy Serveo key stays empty");
  }
  await page.evaluate(() => localStorage.setItem("studyhub:v1:ai", JSON.stringify({
    endpoint: "https://api.deepseek.com/chat/completions", model: "deepseek-chat", key: "sk-user-custom"
  })));
  await openSettings();
  assert.strictEqual(await page.locator("#aiEndpoint").inputValue(), "https://api.deepseek.com/chat/completions", "custom DeepSeek endpoint kept");
  assert.strictEqual(await page.locator("#aiModel").inputValue(), "deepseek-chat", "custom DeepSeek model kept");
  assert.strictEqual(await page.locator("#aiKey").inputValue(), "sk-user-custom", "custom DeepSeek key kept");
  await page.evaluate(() => localStorage.removeItem("studyhub:v1:ai"));
  await openSettings();

  const overflowSettings = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(overflowSettings <= 1, "settings mobile overflow: " + overflowSettings);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(overflow <= 1, "mobile overflow: " + overflow);
  assert.deepStrictEqual(errors, [], "console errors before fallback test: " + errors.join("\n"));

  // 批次轮转：练完一组后，下一组自动从整库取新题，不会来来回回同一批 20 道
  const rotation = await page.evaluate(() => {
    const src = window.__MH_TEST__.getData().items.filter((q) => q.origin === "资料原题");
    const st = window.__MH_TEST__.getState();
    st.progress = {};
    st.wrong = {};
    st.read = {};
    src.forEach((q, i) => { st.progress[q.id] = { attempts: 1, correct: 1, lastResult: true, lastAt: 1000 + i }; });
    window.__MH_TEST__.setState(st);
    const batches = [];
    for (let round = 0; round < 3; round++) {
      const ids = window.__MH_TEST__.pickNextBatch();
      batches.push(ids);
      const cur = window.__MH_TEST__.getState();
      ids.forEach((id, i) => { cur.progress[id].lastAt = 1000000000 + round * 1000 + i; });
      window.__MH_TEST__.setState(cur);
    }
    return batches;
  });
  assert.strictEqual(rotation[0].length, 20, "batch stays 20 questions");
  assert.strictEqual(new Set(rotation.flat()).size, 60, "next three batches rotate through 60 distinct questions");
  assert.strictEqual(rotation.flat().length, new Set(rotation.flat()).size, "no repeated question across consecutive batches");

  // 免费云端首次触发 402 限流时，自动等待后重试成功，不弹红字报错、不依赖电脑开机
  await page.click('#tabbar [data-path="quiz"]');
  await page.waitForSelector(".chapter-btn");
  await page.click(".chapter-btn");
  await page.waitForSelector("#sessionClock");
  await page.evaluate(() => {
    localStorage.removeItem("studyhub:v1:ai");
    localStorage.removeItem("studyhub:v1:ai-answers-v2");
  });
  await page.click('.option[data-key="A"]');
  if (await page.locator('[data-action="submit"]').count()) await page.click('[data-action="submit"]');
  await page.waitForSelector('[data-action="ask-ai"]');
  queueTestMode = true;
  const reqsBeforeQueue = chatRequests.length;
  await page.click('[data-action="ask-ai"]');
  await page.waitForFunction(() => document.getElementById("aiSheetBody").textContent.includes("排队重试成功讲解"), null, { timeout: 20000 });
  assert.strictEqual(queueAttempts, 2, "402 triggers one automatic wait-and-retry");
  assert.strictEqual(chatRequests.length - reqsBeforeQueue, 2, "two cloud requests made during queue retry");
  assert(chatRequests.slice(reqsBeforeQueue).every((r) => r.url.indexOf("https://text.pollinations.ai/openai") === 0), "queue retries stay on cloud free endpoint");
  assert.strictEqual(await page.locator("#aiAnswerText.ai-error").count(), 0, "no error state after successful queue retry");
  await page.click("#aiSheetClose");
  await page.click('[data-action="exit-quiz"]');

  // GitHub Pages 静态脚本偶发 503 时，index.html 内联加载器自动重试直至成功
  const retryCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const retryPage = await retryCtx.newPage();
  let csConfigFails = 0;
  await retryPage.route("**/subjects/cs/config.js*", async (route) => {
    csConfigFails++;
    if (csConfigFails <= 2) {
      await route.fulfill({ status: 503, headers: { "Content-Type": "text/plain" }, body: "Service Unavailable" });
      return;
    }
    await route.continue();
  });
  await retryPage.goto(base, { waitUntil: "domcontentloaded" });
  await retryPage.waitForSelector(".subject-card", { timeout: 20000 });
  assert.strictEqual(await retryPage.locator(".subject-card").count(), 3, "page recovers after transient 503 on cs config.js");
  assert(csConfigFails >= 3, "loader automatically retried failed config.js: " + csConfigFails);
  await retryCtx.close();

  console.log("PASS study-hub smoke; screenshots in " + OUT);
  await browser.close();
  server.close();
})().catch((e) => { console.error(e); try { server.close(); } catch (_) {} process.exit(1); });
