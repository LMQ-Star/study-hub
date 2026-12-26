/* 验证旧历史/旧解剖本地进度会迁入各自新 key，互不串科。 */
const fs = require("fs");
const path = require("path");
const http = require("http");
const assert = require("assert");
let webkit, chromium;
try { ({ webkit, chromium } = require("playwright-core")); }
catch (e) { ({ webkit, chromium } = require(path.resolve(__dirname, "..", "..", "modern-history-review", "node_modules", "playwright-core"))); }

const ROOT = path.resolve(__dirname, "..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".md": "text/markdown; charset=utf-8" };
function webkitExe() {
  const base = path.join(process.env.LOCALAPPDATA || "", "ms-playwright");
  if (!fs.existsSync(base)) return undefined;
  for (const d of fs.readdirSync(base).filter((n) => n.startsWith("webkit-")).sort().reverse()) {
    const p = path.join(base, d, "Playwright.exe");
    if (fs.existsSync(p)) return p;
  }
}
const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || "/").split("?")[0]);
  if (p === "/") p = "/index.html";
  const target = path.resolve(ROOT, "." + p);
  if (!target.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.readFile(target, (err, buf) => {
    if (err) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "content-type": MIME[path.extname(target).toLowerCase()] || "application/octet-stream" });
    res.end(buf);
  });
});

(async function main() {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port + "/";
  const useChromium = process.env.USE_CHROMIUM === "1";
  const browser = useChromium
    ? await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXE || undefined, args: ["--no-sandbox"] })
    : await webkit.launch({ headless: true, executablePath: webkitExe() });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem("modern_history_review_v1", JSON.stringify({
      v: 2,
      settings: { target: 60, examDate: "2026-12-28", theme: "light", dailyQuestions: 20 },
      stats: { answered: 7, correct: 5, seconds: 120 },
      progress: { h1: { attempts: 2, correct: 1, lastResult: true, lastAt: Date.now() } },
      wrong: { h1: { at: Date.now() } },
      notes: { selected: {}, mastered: {}, custom: [] }
    }));
    localStorage.setItem("anatomy_review_v1", JSON.stringify({
      v: 1, examDate: "2026-12-23", theme: "light",
      usage: { totalSec: 90, byDay: {} },
      attempts: [
        { q: "a1", c: true, t: Date.now() },
        { q: "a2", c: false, t: Date.now() },
        { q: "a3", c: true, t: Date.now() }
      ],
      wrong: { a2: { t: Date.now() } },
      knowledge: { selected: {}, mastered: {}, custom: [] },
      pomodoro: { focusMin: 25, remaining: 1500 }
    }));
  });

  await page.click('[data-subject="history"]');
  await page.waitForSelector("#main .hero");
  let v = await page.evaluate(() => ({
    key: window.__MH_TEST__.key,
    legacy: window.__MH_TEST__.getStore().legacyKey,
    stats: window.__MH_TEST__.getState().stats,
    saved: !!localStorage.getItem("studyhub:v1:history")
  }));
  assert.strictEqual(v.key, "studyhub:v1:history");
  assert.strictEqual(v.legacy, "modern_history_review_v1");
  assert.strictEqual(v.stats.answered, 7, "history legacy answered");
  assert.strictEqual(v.stats.correct, 5, "history legacy correct");
  assert.strictEqual(v.saved, true, "history migrated to new key");

  await page.click('#main [data-action="subjects"]');
  await page.waitForSelector(".subject-card");
  await page.click('[data-subject="anatomy"]');
  await page.waitForSelector("#main .hero");
  v = await page.evaluate(() => ({
    key: window.__MH_TEST__.key,
    legacy: window.__MH_TEST__.getStore().legacyKey,
    stats: window.__MH_TEST__.getState().stats,
    wrong: Object.keys(window.__MH_TEST__.getState().wrong),
    saved: !!localStorage.getItem("studyhub:v1:anatomy")
  }));
  assert.strictEqual(v.key, "studyhub:v1:anatomy");
  assert.strictEqual(v.legacy, "anatomy_review_v1");
  assert.strictEqual(v.stats.answered, 3, "anatomy legacy attempts");
  assert.strictEqual(v.stats.correct, 2, "anatomy legacy correct");
  assert.strictEqual(v.stats.seconds, 90, "anatomy legacy time");
  assert.deepStrictEqual(v.wrong, ["a2"], "anatomy legacy wrong");
  assert.strictEqual(v.saved, true, "anatomy migrated to new key");

  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("#main .hero");
  v = await page.evaluate(() => window.__MH_TEST__.getState().stats.answered);
  assert.strictEqual(v, 3, "anatomy reload stays migrated");

  await page.click('#main [data-action="subjects"]');
  await page.waitForSelector(".subject-card");
  await page.click('[data-subject="history"]');
  await page.waitForSelector("#main .hero");
  v = await page.evaluate(() => window.__MH_TEST__.getState().stats.answered);
  assert.strictEqual(v, 7, "history progress did not get overwritten");

  assert.deepStrictEqual(errors, [], "page errors: " + errors.join("\n"));
  console.log("PASS migration: history 7, anatomy 3; keys isolated");
  await browser.close();
  server.close();
})().catch((e) => { console.error(e); try { server.close(); } catch (_) {} process.exit(1); });
