/* 计算机科目端到端测试（WebKit + 真实题库，不注入假题）：
 * 覆盖：三科目入口与隔离、首页无空入口、按模块刷题、单选/判断点选即判与答对自动跳题、
 * 错题入库、看题模式全量/按模块筛选、词条与速记、7 套模拟原卷开考与全对 100 分（含填空自动判分）、移动端无横向溢出。
 */
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const assert = require("assert");
let webkit;
try { ({ webkit } = require("playwright-core")); }
catch (e) { ({ webkit } = require(path.resolve(__dirname, "node_modules", "playwright-core"))); }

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

async function answerMockPaper(page, items, wrongFirstIdx) {
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.type === "fill") {
      const sel = '[data-mock-fill="' + item.qid + '"]';
      await page.fill(sel, item.ans);
      await page.dispatchEvent(sel, "change");
    } else if (item.type === "multi") {
      for (const ch of item.ans.split("")) {
        await page.click('.mock-question [data-action="mock-opt"][data-key="' + ch + '"][data-qid="' + item.qid + '"]');
      }
    } else {
      let key = item.type === "judge" ? (item.ans === "T" ? "A" : "B") : item.ans;
      if (i === wrongFirstIdx) key = key === "A" ? "B" : "A";
      await page.click('.mock-question [data-action="mock-opt"][data-key="' + key + '"][data-qid="' + item.qid + '"]');
    }
  }
}

async function currentMockQuestions(page) {
  return page.evaluate(() => {
    return Array.from(document.querySelectorAll(".mock-question")).map((box) => {
      const qidEl = box.querySelector("[data-qid]");
      const qid = qidEl ? qidEl.getAttribute("data-qid") : "";
      const q = window.__MH_TEST__.getItem(qid);
      return { qid: qid, type: q.type, ans: q.ans };
    });
  });
}

(async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port + "/";
  const browser = await webkit.launch({ headless: true, executablePath: webkitExe() });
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
    await page.waitForSelector('#main [data-chapter="信息与大数据"]', { timeout: 10000 });
    console.log("PASS 2 计算机科目秒开（耗时 " + (Date.now() - t0) + " ms）");
    assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSubject().id), "cs");
    assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.key), "studyhub:v1:cs", "cs storage key isolated");

    const homeText = await page.locator("#main").innerText();
    assert(homeText.includes("计算机刷题"), "cs brand shown");
    assert(homeText.includes("按模块刷题"), "module brush label");
    for (const m of ["信息与大数据", "机器学习", "人工智能", "大模型", "具身智能", "WPS 办公"]) {
      assert(homeText.includes(m), "module card missing: " + m);
    }
    assert.strictEqual(await page.locator('#main [data-path="gallery"]').count(), 0, "cs hides empty gallery entry");
    assert.strictEqual(await page.locator('#main [data-path="mock"]').count(), 1, "mock entry shown");
    assert.strictEqual(await page.locator('#main [data-path="notes"]').count(), 1, "notes entry shown");
    assert.strictEqual(await page.locator('#main [data-path="terms"]').count(), 1, "terms entry shown");
    await assertNoOverflow(page, "cs home");
    console.log("PASS 3 首页 6 大模块齐全，无空图库入口");

    await page.click('#tabbar [data-path="quiz"]');
    await page.waitForSelector('#main [data-action="start-chapter"]');
    const moduleBtns = await page.locator('#main [data-action="start-chapter"]').allInnerTexts();
    assert.strictEqual(moduleBtns.length, 6, "quiz menu shows 6 module buttons: " + JSON.stringify(moduleBtns));
    assert.strictEqual(await page.locator('#main [data-action="start-all-bank"]').count(), 0, "all-bank hidden for cs");
    assert.strictEqual(await page.locator('#main [data-action="start-term-guess"]').count(), 1, "term-guess available with 39 terms");
    assert((await page.locator('#main [data-action="start-quick"]').innerText()).includes("考前 20 题"), "quick 20 title");
    console.log("PASS 4 刷题菜单模块与功能开关正确");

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
    assert.strictEqual(await page.locator(".read-item").count(), 191, "read-all lists all 191 unique source questions");
    assert.strictEqual(await page.locator('[data-action="read-know"], [data-action="self"]').count(), 0, "no forced self-grade buttons in read-all");
    await page.click('[data-action="read-chapter"][data-value="具身智能"]');
    await page.waitForTimeout(200);
    assert.strictEqual(await page.locator(".read-item").count(), 20, "read filter Embodied AI shows 20");
    await assertNoOverflow(page, "cs read-all");
    await page.click('[data-action="read-exit"]');
    await page.waitForSelector('#main [data-action="start-chapter"]');
    console.log("PASS 7 看题模式列出全部 191 道唯一原题、无强制自评、按模块筛选正常");

    await page.click('#tabbar [data-path="terms"]');
    await page.waitForSelector(".term-item");
    assert.strictEqual(await page.locator(".term-item").count(), 39, "39 terms listed");
    await page.locator(".term-item").first().click();
    await page.waitForSelector('#termSheet:not([hidden])');
    await page.click("#termSheetClose");
    await page.click('#tabbar [data-path="notes"]');
    await page.waitForSelector(".seg");
    const notesText = await page.locator("#main").innerText();
    assert(notesText.includes("教材过关") && notesText.includes("速记"), "notes tabs shown");
    assert(!notesText.includes("时间轴") && !notesText.includes("对比"), "timeline/compare hidden");
    console.log("PASS 8 名词解释 39 词条弹窗与速记笔记正常");

    await page.evaluate(() => { location.hash = "#/mock?subject=cs"; });
    await page.waitForSelector('[data-action="start-mock"]');
    assert.strictEqual(await page.locator(".mock-card").count(), 7, "7 mock papers listed");
    await assertNoOverflow(page, "cs mock list");
    console.log("PASS 9 模拟考页展示 7 套完整原卷");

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

    const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf("studyhub:v1:") === 0));
    console.log("localStorage study keys:", keys);
    assert(keys.includes("studyhub:v1:cs"), "cs key persisted");
    assert(!keys.includes("studyhub:v1:history") && !keys.includes("studyhub:v1:anatomy"), "cs activity never wrote history/anatomy keys");

    await page.evaluate(() => { location.hash = "#/home?subject=history"; });
    await page.waitForSelector("#main .chapter-grid");
    assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSubject().id), "history");
    await page.evaluate(() => { location.hash = "#/home?subject=anatomy"; });
    await page.waitForSelector("#main .chapter-grid");
    assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSubject().id), "anatomy");
    console.log("PASS 13 三科切换与进度存储隔离正常");

    assert.deepStrictEqual(errors, [], "no page/console errors: " + errors.join("\n"));
    console.log("\nALL CS E2E TESTS PASSED");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
