/* study-hub 线上冒烟：科目中心、两科加载、Service Worker。 */
const fs = require("fs");
const path = require("path");
const assert = require("assert");
let webkit;
try { ({ webkit } = require("playwright-core")); }
catch (e) { ({ webkit } = require(path.resolve(__dirname, "..", "..", "modern-history-review", "node_modules", "playwright-core"))); }

const URL = process.env.STUDY_HUB_URL || "https://lmq-star.github.io/study-hub/";
const OUT = path.join(__dirname, "..", "test-results");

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

(async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await webkit.launch({ headless: true, executablePath: webkitExe() });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "zh-CN"
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForSelector(".subject-card", { timeout: 60000 });
  assert.strictEqual(await page.locator(".subject-card").count(), 3, "three subject cards");
  const hubText = await page.locator("#main").innerText();
  assert(hubText.includes("沛沛专属"), "hub title");
  assert(hubText.includes("中国近现代史纲要"), "history card");
  assert(hubText.includes("人体解剖学"), "anatomy card");
  assert(hubText.includes("计算机"), "computer card");
  assert(hubText.includes("726"), "hub anatomy total");
  assert(hubText.includes("342"), "hub computer total");

  const sw = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return "unsupported";
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((resolve) => setTimeout(() => resolve(null), 120000))
    ]);
    if (!reg) return "not-active";
    const worker = reg.active || reg.waiting || reg.installing;
    if (!worker) return "no-worker";
    if (worker.state === "activated") return "activated";
    await Promise.race([
      new Promise((resolve) => {
        worker.addEventListener("statechange", () => { if (worker.state === "activated") resolve(); });
      }),
      new Promise((resolve) => setTimeout(resolve, 60000))
    ]);
    return worker.state;
  });
  assert.strictEqual(sw, "activated", "service worker active");
  await page.screenshot({ path: path.join(OUT, "live-hub.png"), fullPage: true });

  await page.locator(".subject-card").filter({ hasText: "中国近现代史纲要" }).click();
  await page.waitForFunction(() => location.hash.includes("subject=history"), { timeout: 90000 });
  await page.waitForSelector('[data-action="nav"][data-path="quiz"]', { timeout: 90000 });
  const historyText = await page.locator("#main").innerText();
  assert(historyText.includes("沛沛专属"), "history profile");
  assert(historyText.includes("1,405") || historyText.includes("1405"), "history source count");
  await page.screenshot({ path: path.join(OUT, "live-history.png"), fullPage: true });

  await page.locator('[data-action="subjects"]').click();
  await page.waitForSelector(".subject-card", { timeout: 90000 });
  await page.locator(".subject-card").filter({ hasText: "人体解剖学" }).click();
  await page.waitForFunction(() => location.hash.includes("subject=anatomy"), { timeout: 90000 });
  await page.waitForSelector('[data-action="nav"][data-path="quiz"]', { timeout: 90000 });
  const anatomyText = await page.locator("#main").innerText();
  assert(anatomyText.includes("沛沛专属"), "anatomy profile");
  assert(anatomyText.includes("342"), "anatomy source count");
  await page.screenshot({ path: path.join(OUT, "live-anatomy.png"), fullPage: true });

  await page.click('#tabbar [data-path="quiz"]');
  await page.waitForSelector('[data-action="start-all-bank"]', { timeout: 90000 });
  await page.screenshot({ path: path.join(OUT, "live-anatomy-practice.png"), fullPage: true });

  // 计算机：确认 1—9 章与重点加练批次已部署
  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForSelector(".subject-card", { timeout: 90000 });
  await page.locator(".subject-card").filter({ hasText: "计算机" }).click();
  await page.waitForFunction(() => location.hash.includes("subject=cs"), { timeout: 90000 });
  await page.waitForFunction(() => {
    const t = window.__MH_TEST__;
    return t && t.getSubject && t.getSubject() && t.getSubject().id === "cs" && t.getData() && t.getData().items.length === 342;
  }, null, { timeout: 90000 });
  const csLive = await page.evaluate(() => ({
    items: window.__MH_TEST__.getData().items.length,
    focus: window.__MH_TEST__.getData().items.filter((q) => q.importance).length,
    chapters: window.__MH_TEST__.getSubject().stats.chapters
  }));
  assert.strictEqual(csLive.focus, 136, "live computer exam-focus pool");
  assert.strictEqual(csLive.chapters, 9, "live computer chapters");
  await page.screenshot({ path: path.join(OUT, "live-cs-focus.png"), fullPage: true });

  assert.strictEqual(errors.length, 0, "console/page errors: " + errors.join(" | "));
  await browser.close();
  console.log("PASS live study-hub: hub=3 subjects, SW=" + sw + ", history=1405, anatomy=342, cs=342, examFocus=136");
})().catch((e) => { console.error("FAIL " + e.stack); process.exit(1); });
