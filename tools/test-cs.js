/* 计算机科目端到端测试（WebKit + 真实题库，不注入假题）：
 * 覆盖：三科目入口与隔离、首页无空入口、按模块刷题、单选/判断点选即判与答对自动跳题、
 * 错题入库、看题模式全量/按章节筛选、词条与速记、10 套模拟卷开考与全对 100 分（含单空/多空填空自动判分与错题原答案复现）、移动端无横向溢出。
 */
"use strict";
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
  const bases = [process.env.LOCALAPPDATA || "", process.env.HOME ? path.join(process.env.HOME, ".cache") : ""].filter(Boolean);
  for (const baseDir of bases) {
    const base = path.join(baseDir, "ms-playwright");
    if (!fs.existsSync(base)) continue;
    for (const d of fs.readdirSync(base).filter((n) => n.startsWith("webkit-")).sort().reverse()) {
      for (const sub of ["Playwright.exe", "pw_run.sh"]) {
        const p = path.join(base, d, sub);
        if (fs.existsSync(p)) return p;
      }
    }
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
    res.writeHead(200, { "content-type": MIME[path.extname(target).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" });
    res.end(buf);
  });
});

async function assertNoOverflow(page, label) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(over <= 1, label + " horizontal overflow: " + over);
}

async function fillMockValue(page, item, value) {
  const multiSel = '.mock-fill-input[data-mock-fill="' + item.qid + '"][data-fill-index]';
  const count = await page.locator(multiSel).count();
  if (count > 1) {
    const parts = String(value).split(/[；;|｜]/).map((s) => s.trim());
    for (let k = 0; k < count; k++) {
      await page.fill(multiSel + '[data-fill-index="' + k + '"]', parts[k] || "");
    }
  } else {
    const sel = '[data-mock-fill="' + item.qid + '"]';
    await page.fill(sel, String(value));
    await page.dispatchEvent(sel, "change");
  }
}

async function answerMockPaper(page, items, wrongFirstIdx, overrides) {
  const ov = overrides || {};
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const hasOv = Object.prototype.hasOwnProperty.call(ov, item.qid);
    if (item.type === "fill") {
      await fillMockValue(page, item, hasOv ? ov[item.qid] : item.ans);
    } else if (item.type === "multi") {
      const val = hasOv ? String(ov[item.qid]) : item.ans;
      for (const ch of val.split("")) {
        await page.click('.mock-question [data-action="mock-opt"][data-key="' + ch + '"][data-qid="' + item.qid + '"]');
      }
    } else {
      let key = item.type === "judge" ? (item.ans === "T" ? "A" : "B") : item.ans;
      if (i === wrongFirstIdx) key = key === "A" ? "B" : "A";
      if (hasOv) key = String(ov[item.qid]);
      await page.click('.mock-question [data-action="mock-opt"][data-key="' + key + '"][data-qid="' + item.qid + '"]');
    }
  }
}

async function currentMockQuestions(page) {
  return page.evaluate(() => {
    return Array.from(document.querySelectorAll(".mock-question")).map((box) => {
      const qidEl = box.getAttribute("data-qid") ? box : box.querySelector("[data-qid]");
      const fillEl = box.querySelector("[data-mock-fill]");
      const qid = qidEl ? qidEl.getAttribute("data-qid") : (fillEl ? fillEl.getAttribute("data-mock-fill") : "");
      const q = window.__MH_TEST__.getItem(qid);
      return { qid: qid, type: q.type, ans: q.ans };
    });
  });
}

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
  page.on("console", (m) => { if (m.type() === "error" && !/ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED|net::ERR_/i.test(m.text())) errors.push("console: " + m.text()); });
  page.on("dialog", (d) => { d.accept().catch(() => {}); });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("failed"));

  try {
    await page.goto(base, { waitUntil: "networkidle" });
    await page.waitForSelector(".subject-card", { timeout: 15000 });
    assert.strictEqual(await page.locator(".subject-card").count(), 3, "hub has 3 subject cards");
    console.log("PASS 1 科目中心显示 3 个科目");

    const t0 = Date.now();
    await page.locator(".subject-card").nth(2).click();
    await page.waitForSelector('#main [data-chapter="计算与思维变革"]', { timeout: 10000 });
    console.log("PASS 2 计算机科目秒开（耗时 " + (Date.now() - t0) + " ms）");
    assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSubject().id), "cs");
    assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.key), "studyhub:v1:cs", "cs storage key isolated");
    assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getData().items.length), 342, "cs bank has 342 items");
    assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getData().items.filter(function (q) { return q.importance; }).length), 136, "exam-focus pool has 136 items");

    const homeText = await page.locator("#main").innerText();
    assert(homeText.includes("计算机刷题"), "cs brand shown");
    assert(homeText.includes("按教材章节刷题"), "chapter brush label");
    for (const m of ["计算与思维变革", "信息数字化", "计算系统", "数据与大数据", "人工智能", "机器学习", "大语言模型", "具身智能", "WPS 办公"]) {
      assert(homeText.includes(m), "module card missing: " + m);
    }
    assert.strictEqual(await page.locator('#main [data-path="gallery"]').count(), 0, "cs hides empty gallery entry");
    assert.strictEqual(await page.locator('#main [data-path="mock"]').count(), 1, "mock entry shown");
    assert.strictEqual(await page.locator('#main [data-path="notes"]').count(), 1, "notes entry shown");
    assert.strictEqual(await page.locator('#main [data-path="terms"]').count(), 1, "terms entry shown");
    await assertNoOverflow(page, "cs home");
    console.log("PASS 3 首页 9 大章节齐全，无空图库入口");

    await page.click('#tabbar [data-path="quiz"]');
    await page.waitForSelector('#main [data-action="start-chapter"]');
    const moduleBtns = await page.locator('#main [data-action="start-chapter"]').allInnerTexts();
    assert.strictEqual(moduleBtns.length, 9, "quiz menu shows 9 chapter buttons: " + JSON.stringify(moduleBtns));
    assert.strictEqual(await page.locator('#main [data-action="start-all-bank"]').count(), 0, "all-bank hidden for cs");
    assert.strictEqual(await page.locator('#main [data-action="start-term-guess"]').count(), 1, "term-guess available with 51 terms");
    assert((await page.locator('#main [data-action="start-quick"]').innerText()).includes("考前 20 题"), "quick 20 title");
    console.log("PASS 4 刷题菜单模块与功能开关正确");

    assert.strictEqual(await page.locator('#main [data-action="start-exam-focus"]').count(), 1, "exam-focus entry shown");
    await page.click('#main [data-action="start-exam-focus"]');
    await page.waitForSelector('#main [data-action="opt"]');
    const focusInfo = await page.evaluate(() => {
      const sess = window.__MH_TEST__.getSession();
      const q = window.__MH_TEST__.getItem(sess.ids[0]);
      return { examFocus: !!sess.examFocus, length: sess.ids.length, importance: q.importance, tags: document.querySelectorAll("#main .q-tags").length };
    });
    assert.strictEqual(focusInfo.examFocus, true, "exam-focus mode flagged on session");
    assert.strictEqual(focusInfo.length, 20, "exam-focus batch still has 20 questions");
    assert(focusInfo.importance, "exam-focus question carries importance tag");
    assert(focusInfo.tags > 0, "importance tag visible in quiz UI");
    await page.screenshot({ path: path.join(OUT, "cs-exam-focus.png") });
    await page.click('[data-action="exit-quiz"]');
    await page.waitForSelector('[data-action="resume-session"]');
    await page.click('#tabbar [data-path="quiz"]');
    await page.waitForSelector('#main [data-action="start-chapter"]');
    console.log("PASS 4b 易考易错专项进入 20 题批次，题目上的重要度标签正常显示");

    await page.click('#main [data-action="start-chapter"][data-chapter="WPS 办公"]');
    await page.waitForSelector('#main [data-action="opt"]');
    let s = await page.evaluate(() => window.__MH_TEST__.getSession());
    assert(s && s.mode === "practice" && s.ids.length === 20, "WPS chapter starts batch of 20");
    const firstInfo = await page.evaluate(() => {
      const sess = window.__MH_TEST__.getSession();
      const q = window.__MH_TEST__.getItem(sess.ids[sess.index]);
      return { id: q.id, type: q.type, ans: q.ans };
    });
    assert.strictEqual(firstInfo.type, "single", "first WPS question is single");
    assert.strictEqual(await page.locator('#main [data-action="submit"]').count(), 0, "single has no bottom submit");
    await page.click('#main [data-action="opt"][data-key="' + firstInfo.ans + '"]');
    assert.strictEqual(await page.locator(".option.correct").count() > 0, true, "correct feedback shown immediately");
    await page.waitForFunction(() => {
      const sess = window.__MH_TEST__.getSession();
      return sess && (sess.index > 0 || sess.done);
    }, null, { timeout: 4000 });
    console.log("PASS 5 单选即点即判、答对自动跳下一题");

    let guard = 0;
    while (guard++ < 10) {
      const st = await page.evaluate(() => {
        const sess = window.__MH_TEST__.getSession();
        const q = window.__MH_TEST__.getItem(sess.ids[sess.index]);
        return { idx: sess.index, done: sess.done, type: q.type, id: q.id, ans: q.ans };
      });
      if (st.done || st.type === "multi") break;
      const rightKey = st.type === "judge" ? (st.ans === "T" ? "A" : "B") : st.ans;
      const wrongKey = rightKey === "A" ? "B" : "A";
      await page.click('#main [data-action="opt"][data-key="' + wrongKey + '"]');
      await page.waitForSelector(".feedback.bad, .option.wrong", { timeout: 2000 });
      const stayed = await page.evaluate(() => window.__MH_TEST__.getSession().index);
      assert.strictEqual(stayed, st.idx, "wrong answer stays on question");
      const wrongKeys = await page.evaluate(() => Object.keys(window.__MH_TEST__.getState().wrong || {}));
      assert(wrongKeys.indexOf(st.id) >= 0, "wrong question added to cs wrong book");
      break;
    }
    console.log("PASS 6 答错停留显示解析并写入本科错题本");

    await page.click('[data-action="exit-quiz"]');
    await page.waitForSelector('[data-action="start-read"]');
    await page.click('[data-action="start-read"]');
    await page.waitForSelector(".read-item", { timeout: 5000 });
    assert.strictEqual(await page.locator(".read-item").count(), 342, "read-all lists all 342 unique source questions");
    assert.strictEqual(await page.locator('[data-action="read-know"], [data-action="self"]').count(), 0, "no forced self-grade buttons in read-all");
    await page.click('[data-action="read-chapter"][data-value="计算与思维变革"]');
    await page.waitForTimeout(200);
    assert.strictEqual(await page.locator(".read-item").count(), 11, "read filter Chapter 1 shows 11");
    await page.click('[data-action="read-chapter"][data-value="具身智能"]');
    await page.waitForTimeout(200);
    assert.strictEqual(await page.locator(".read-item").count(), 31, "read filter Embodied AI shows 31");
    await assertNoOverflow(page, "cs read-all");
    await page.click('[data-action="read-exit"]');
    await page.waitForSelector('#main [data-action="start-chapter"]');
    console.log("PASS 7 看题模式列出全部 342 道唯一题、无强制自评、按章节筛选正常");

    await page.click('#tabbar [data-path="terms"]');
    await page.waitForSelector(".term-item");
    assert.strictEqual(await page.locator(".term-item").count(), 51, "51 terms listed");
    await page.locator(".term-item").first().click();
    await page.waitForSelector('#termSheet:not([hidden])');
    await page.click("#termSheetClose");
    await page.click('#tabbar [data-path="notes"]');
    await page.waitForSelector(".seg");
    const notesText = await page.locator("#main").innerText();
    assert(notesText.includes("教材过关") && notesText.includes("速记"), "notes tabs shown");
    assert(!notesText.includes("时间轴") && !notesText.includes("对比"), "timeline/compare hidden");
    console.log("PASS 8 名词解释 51 词条弹窗与速记笔记正常");

    await page.evaluate(() => { location.hash = "#/mock?subject=cs"; });
    await page.waitForSelector('[data-action="start-mock"]');
    assert.strictEqual(await page.locator(".mock-card").count(), 10, "10 mock papers listed");
    const finalMock = await page.evaluate(() => {
      const data = window.__MH_TEST__.getData();
      const m = data.mocks[data.mocks.length - 1];
      return { title: m.title, total: m.total, sections: m.sections.map((s) => s.items.length) };
    });
    assert.deepStrictEqual(finalMock.sections, [50, 24, 10, 8], "final mock matches 50/24/10/8 question paper");
    assert.strictEqual(finalMock.total, 100, "final mock is out of 100");
    await assertNoOverflow(page, "cs mock list");
    console.log("PASS 9 模拟考页展示 10 套卷，末套为 50 单选/24 多选/10 判断/8 填空的 100 分仿真卷");

    // 第 1 套（30 题，单选每题 3.3 分）：故意答错第 1 题、其余全对 -> 100 - 3.3 = 96.7
    await page.locator('[data-action="start-mock"]').nth(0).click();
    await page.waitForSelector('.mock-question [data-action="mock-opt"]');
    const paper1 = await currentMockQuestions(page);
    assert.strictEqual(paper1.length, 30, "paper 1 has 30 questions");
    await answerMockPaper(page, paper1, 0);
    await page.click('[data-action="mock-submit"]');
    await page.waitForSelector(".result-hero", { timeout: 10000 });
    const r1 = await page.evaluate(() => window.__MH_TEST__.getMSession().result);
    assert.strictEqual(r1.score, 96.7, "paper 1 score with 1 wrong single should be 96.7, got " + r1.score);
    assert.strictEqual(r1.correctCount, 29, "paper 1 correctCount = 29");
    assert.strictEqual(r1.wrongCount, 1, "paper 1 wrongCount = 1");
    assert((await page.locator("#main").innerText()).includes("错题回顾"), "wrong review shown");
    console.log("PASS 10 模拟考交卷自动判分精确（错 1 题得 96.7 分）与错题回顾");

    await page.click('[data-action="mock-history"]');
    await page.waitForSelector(".mock-card");
    assert((await page.locator("#main").innerText()).includes("历史成绩"), "mock history score card shown");
    await page.locator('[data-action="start-mock"]').nth(6).click();
    await page.waitForSelector('.mock-question [data-action="mock-opt"]');
    const paper7 = await currentMockQuestions(page);
    assert.strictEqual(paper7.length, 20);
    await answerMockPaper(page, paper7, -1);
    await page.click('[data-action="mock-submit"]');
    await page.waitForSelector(".result-hero", { timeout: 10000 });
    const r7 = await page.evaluate(() => window.__MH_TEST__.getMSession().result);
    assert.strictEqual(r7.score, 100, "paper 7 all correct must be 100/100, got " + r7.score);
    assert.strictEqual(r7.correctCount, 20);
    await page.screenshot({ path: path.join(OUT, "cs-mock-100.png") });
    console.log("PASS 11 具身智能模拟卷全对得 100 / 100");

    // 专题7 卷（75 题含填空）：只填对第 75 题填空，其余留空交卷 -> 仅 1 题正确、主观题 0、得分 1.4
    await page.click('[data-action="mock-history"]');
    await page.waitForSelector(".mock-card");
    await page.locator('[data-action="start-mock"]').nth(2).click();
    await page.waitForSelector('[data-mock-fill]');
    const fillInfo = await page.evaluate(() => {
      const el = document.querySelector("[data-mock-fill]");
      const q = window.__MH_TEST__.getItem(el.getAttribute("data-mock-fill"));
      return { qid: q.id, ans: q.ans };
    });
    await page.fill('[data-mock-fill="' + fillInfo.qid + '"]', fillInfo.ans);
    await page.dispatchEvent('[data-mock-fill="' + fillInfo.qid + '"]', "change");
    await page.click('[data-action="mock-submit"]');
    await page.waitForSelector(".result-hero", { timeout: 15000 });
    const r3 = await page.evaluate(() => window.__MH_TEST__.getMSession().result);
    assert.strictEqual(r3.subjectiveCount, 0, "fill auto-graded -> subjectiveCount=0, got " + r3.subjectiveCount);
    assert.strictEqual(r3.correctCount, 1, "only the filled blank right -> correctCount=1, got " + r3.correctCount);
    assert.strictEqual(r3.score, 1.4, "only fill right -> score=1.4, got " + r3.score);
    console.log("PASS 12 专题7 模拟卷中的填空题支持自动判分（填对得 1.4 分、无需自评）");

    // 新增专题1/专题2 填空与多空精确判分单测（不依赖索引，用来源编号定位题目）
    const basicIds = await page.evaluate(() => {
      const list = window.__MH_TEST__.getData().items.filter((q) => q.source === "超星作业·专题2");
      const byStem = (kw) => (list.find((q) => q.stem.indexOf(kw) >= 0) || {}).id;
      return { q79: byStem("十进制数79"), f8: byStem("(1101101011.111101)"), f9: byStem("(604.7)"), f10: byStem("1706D") };
    });
    assert(basicIds.q79 && basicIds.f8 && basicIds.f9 && basicIds.f10, "all 4 target questions found");
    const judgeChecks = await page.evaluate((ids) => {
      const T = window.__MH_TEST__;
      return {
        q79A: T.checkAnswer(ids.q79, ["A"], ""), q79D: T.checkAnswer(ids.q79, ["D"], ""),
        f8ok: T.checkAnswer(ids.f8, [], "36B.F4"), f8lower: T.checkAnswer(ids.f8, [], "36b.f4"), f8wrap: T.checkAnswer(ids.f8, [], "(36B.F4)H"),
        f8disp: T.displayStem(ids.f8), f8ansText: T.answerText(ids.f8),
        f9ok: T.checkAnswer(ids.f9, [], "110000100.111"), f9miss0: T.checkAnswer(ids.f9, [], "110000100.11"),
        f10parts: T.fillParts(ids.f10).length, f10text: T.answerText(ids.f10),
        f10ok1: T.checkAnswer(ids.f10, [], "3126；B1A6"), f10ok2: T.checkAnswer(ids.f10, [], "3126;B1A6"),
        f10swap: T.checkAnswer(ids.f10, [], "B1A6；3126"), f10miss: T.checkAnswer(ids.f10, [], "3126"), f10bad2: T.checkAnswer(ids.f10, [], "3126；B1A7")
      };
    }, basicIds);
    assert(judgeChecks.q79A && !judgeChecks.q79D, "q79 answer is A not D");
    assert(judgeChecks.f8ok && judgeChecks.f8lower && !judgeChecks.f8wrap, "f8 only accepts bare value like 36B.F4");
    assert(judgeChecks.f8disp.indexOf("______") >= 0 && judgeChecks.f8disp.indexOf("（……）") < 0, "f8 stem keeps its blank intact: " + judgeChecks.f8disp);
    assert.strictEqual(judgeChecks.f8ansText, "36B.F4");
    assert(judgeChecks.f9ok && !judgeChecks.f9miss0, "f9 binary answer exact");
    assert.strictEqual(judgeChecks.f10parts, 2, "f10 has 2 fill parts");
    assert.strictEqual(judgeChecks.f10text, "3126；B1A6", "f10 answer display");
    assert(judgeChecks.f10ok1 && judgeChecks.f10ok2, "f10 accepts both parts correctly");
    assert(!judgeChecks.f10swap && !judgeChecks.f10miss && !judgeChecks.f10bad2, "f10 rejects swapped/missing/wrong parts");
    console.log("PASS 13 专题2 填空精确比对与双空（区位码/国标码/机内码）按位判分正确");

    // 专题1 新原卷（索引 7，5 道单选每题 20 分）：全对得 100
    await page.click('[data-action="mock-history"]');
    await page.waitForSelector(".mock-card");
    await page.locator('[data-action="start-mock"]').nth(7).click();
    await page.waitForSelector('.mock-question [data-action="mock-opt"]');
    const paper8 = await currentMockQuestions(page);
    assert.strictEqual(paper8.length, 5, "paper 8 (topic 1) has 5 questions");
    await answerMockPaper(page, paper8, -1);
    await page.click('[data-action="mock-submit"]');
    await page.waitForSelector(".result-hero", { timeout: 10000 });
    const r8 = await page.evaluate(() => window.__MH_TEST__.getMSession().result);
    assert.strictEqual(r8.score, 100, "paper 8 all correct must be 100/100, got " + r8.score);
    assert.strictEqual(r8.correctCount, 5);
    console.log("PASS 14 专题1 计算与思维方式变革原卷全对得 100 分（与截图 100 分一致）");

    // 专题2 新原卷（索引 8，7 单选 + 3 填空共 100 分）：
    // 先按用户截图原答案作答（#3 选 D、#8 填带括号和 H 的值，其余按原正确答案）应恰好复现 80 分；再全填正确答案得 100 分。
    await page.click('[data-action="mock-history"]');
    await page.waitForSelector(".mock-card");
    await page.locator('[data-action="start-mock"]').nth(8).click();
    await page.waitForSelector('.mock-question [data-action="mock-opt"]');
    const paper9 = await currentMockQuestions(page);
    assert.strictEqual(paper9.length, 10, "paper 9 (topic 2) has 10 questions");
    assert.strictEqual(await page.locator('.mock-fill-input[data-mock-fill="' + basicIds.f10 + '"]').count(), 2, "f10 renders 2 input boxes in mock exam");
    const origWrong = {};
    origWrong[basicIds.q79] = "D";
    origWrong[basicIds.f8] = "( 36B.F4)H";
    await answerMockPaper(page, paper9, -1, origWrong);
    await page.click('[data-action="mock-submit"]');
    await page.waitForSelector(".result-hero", { timeout: 10000 });
    const r9orig = await page.evaluate(() => window.__MH_TEST__.getMSession().result);
    assert.strictEqual(r9orig.score, 80, "reproducing user original answers must score exactly 80, got " + r9orig.score);
    assert.strictEqual(r9orig.correctCount, 8, "original answers -> 8 correct");
    assert.strictEqual(r9orig.wrongCount, 2, "original answers -> 2 wrong");
    assert.strictEqual(r9orig.subjectiveCount, 0, "all questions including fills auto-graded");
    console.log("PASS 15 专题2 原卷按截图原作答实跑恰好复现 80 分（错 #3 与 #8）");

    await page.click('[data-action="mock-history"]');
    await page.waitForSelector(".mock-card");
    await page.locator('[data-action="start-mock"]').nth(8).click();
    await page.waitForSelector('.mock-question [data-action="mock-opt"]');
    await answerMockPaper(page, paper9, -1);
    await page.click('[data-action="mock-submit"]');
    await page.waitForSelector(".result-hero", { timeout: 10000 });
    const r9right = await page.evaluate(() => window.__MH_TEST__.getMSession().result);
    assert.strictEqual(r9right.score, 100, "paper 9 all correct must be 100/100, got " + r9right.score);
    assert.strictEqual(r9right.correctCount, 10, "paper 9 all correct -> correctCount=10");
    assert.strictEqual(r9right.subjectiveCount, 0, "paper 9 auto-graded -> subjectiveCount=0");
    console.log("PASS 16 专题2 原卷按正确答案作答（含第1/2空分别输入）全对得 100 分");

    const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf("studyhub:v1:") === 0));
    console.log("localStorage study keys:", keys);
    assert(keys.includes("studyhub:v1:cs"), "cs key persisted");
    assert(!keys.includes("studyhub:v1:history") && !keys.includes("studyhub:v1:anatomy"), "cs activity never wrote history/anatomy keys");

    await page.evaluate(() => { location.hash = "#/home?subject=history"; });
    await page.waitForFunction(() => window.__MH_TEST__.getSubject() && window.__MH_TEST__.getSubject().id === "history");
    assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSubject().id), "history");
    await page.evaluate(() => { location.hash = "#/home?subject=anatomy"; });
    await page.waitForFunction(() => window.__MH_TEST__.getSubject() && window.__MH_TEST__.getSubject().id === "anatomy");
    assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSubject().id), "anatomy");
    console.log("PASS 17 三科切换与进度存储隔离正常");

    assert.deepStrictEqual(errors, [], "no page/console errors: " + errors.join("\n"));
    console.log("\nALL CS E2E TESTS PASSED");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
