/* study-hub 双科目冒烟：真实题库，不注入夹具。 */
const fs = require("fs");
const path = require("path");
const http = require("http");
const assert = require("assert");
let webkit;
try { ({ webkit } = require("playwright-core")); }
catch (e) { ({ webkit } = require(path.resolve(__dirname, "..", "..", "modern-history-review", "node_modules", "playwright-core"))); }

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "test-results");
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".md": "text/markdown; charset=utf-8"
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
  const browser = await webkit.launch({ headless: true, executablePath: webkitExe() });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "zh-CN"
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForSelector(".subject-card");
  assert.strictEqual(await page.locator(".subject-card").count(), 2, "two subjects");
  const hubText = await page.locator("#main").innerText();
  assert(hubText.includes("沛沛专属"), "hub title");
  assert(hubText.includes("人体解剖学"), "anatomy card");
  assert(hubText.includes("1,407"), "hub history denominator uses source count");
  assert(hubText.includes("3,197"), "hub anatomy denominator uses full bank");
  await page.screenshot({ path: path.join(OUT, "hub.png"), fullPage: true });

  // 历史
  await page.click('[data-subject="history"]');
  await page.waitForSelector("#main .hero");
  let text = await page.locator("#main").innerText();
  assert(text.includes("纲要刷题"), "history brand");
  assert(text.includes("按章刷题"), "history chapter title");
  assert(text.includes("1,407") || text.includes("1407"), "history source total");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSubject().id), "history");
  await page.screenshot({ path: path.join(OUT, "history-home.png"), fullPage: true });

  await page.click('#tabbar [data-path="quiz"]');
  await page.click('.chapter-btn');
  await page.waitForSelector("#sessionClock");
  await page.click('.option[data-key="A"]');
  await page.click('[data-action="submit"]');
  await page.waitForTimeout(100);
  const historyAnswered = await page.evaluate(() => window.__MH_TEST__.getState().stats.answered);
  assert(historyAnswered >= 1, "history answer saved");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.key), "studyhub:v1:history", "history store key");
  await page.click('[data-action="exit-quiz"]');

  // 去科目中心，回首页
  await page.click('#main [data-action="subjects"]');
  await page.waitForSelector(".subject-card");
  const hub2 = await page.locator("#main").innerText();
  assert(/已刷\s*1/.test(hub2), "hub shows history progress");

  // 解剖
  await page.click('[data-subject="anatomy"]');
  await page.waitForSelector("#main .hero");
  text = await page.locator("#main").innerText();
  assert(text.includes("解剖刷题"), "anatomy brand");
  assert(text.includes("按系统刷题"), "anatomy chapter title");
  assert(text.includes("347") || text.includes("1,407") === false, "anatomy source total");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getSubject().id), "anatomy");
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("#main .hero");
  assert((await page.locator("#main").innerText()).includes("解剖刷题"), "anatomy direct hash reload");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.getState().stats.answered), 0, "anatomy state isolated");
  assert.strictEqual(await page.evaluate(() => window.__MH_TEST__.key), "studyhub:v1:anatomy", "anatomy store key");
  await page.screenshot({ path: path.join(OUT, "anatomy-home.png"), fullPage: true });

  // 解剖教材页：无历史专属标签
  await page.click('#tabbar [data-path="notes"]');
  await page.waitForSelector("#main .page");
  const notesText = await page.locator("#main").innerText();
  assert(notesText.includes("教材过关"), "notes page");
  assert(!notesText.includes("时间轴"), "no timeline tab for anatomy");
  assert(!notesText.includes("对比"), "no compare tab for anatomy");

  // 解剖刷题
  await page.click('#tabbar [data-path="quiz"]');
  await page.click('.chapter-btn');
  await page.waitForSelector("#sessionClock");
  await page.click('.option[data-key="A"]');
  await page.click('[data-action="submit"]');
  await page.waitForTimeout(100);
  assert(await page.evaluate(() => window.__MH_TEST__.getState().stats.answered) >= 1, "anatomy answer saved");
  await page.click('[data-action="exit-quiz"]');

  // 解剖额外模式：全部 3197 题，仍然每批 20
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

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(overflow <= 1, "mobile overflow: " + overflow);
  assert.deepStrictEqual(errors, [], "console errors: " + errors.join("\n"));

  console.log("PASS study-hub smoke; screenshots in " + OUT);
  await browser.close();
  server.close();
})().catch((e) => { console.error(e); try { server.close(); } catch (_) {} process.exit(1); });
