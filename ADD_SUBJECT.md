# 给 study-hub 加一个科目

新增科目只动“数据 + 一行配置”，不要复制 `app.js`，不要写 iframe，也不要为某一科在共享引擎里加死逻辑。

## 1. 新建配置

复制 `subjects/history/config.js` 为 `subjects/<id>/config.js`，只改这些字段：

```js
window.STUDY_SUBJECT_CONFIGS = window.STUDY_SUBJECT_CONFIGS || {};
window.STUDY_SUBJECT_CONFIGS.chemistry = {
  id: "chemistry",
  order: 3,
  name: "有机化学",
  shortName: "有机",
  icon: "化",
  brand: "有机刷题",
  profileText: "沛沛专属",
  accent: "#2f6f5e",
  target: 60,
  examDate: "2026-12-29",
  dataUrl: "subjects/chemistry/data.js",
  dataVersion: "1.0",
  legacyKey: "",
  reportUrl: "",
  stats: { items: 500, source: 300, terms: 60, notes: 20, chapters: 8 },
  hubTotal: 300,
  labels: { chapterTitle: "按章刷题", chapterShort: "章", notes: "教材过关", memory: "速记" },
  features: { read: true, termGuess: true, mock: true, pomodoro: true, allBank: false, timeline: false, compare: false, cards: false }
};
```

- `hubTotal` 是科目中心卡片的分母；不填则回退到 `stats.source` 或 `stats.items`。`stats.source` 是首页“几天过完”的题数，`stats.items` 是整个题库数量。
- `features` 控制教材页是否显示时间轴 / 对比 / 卡片，以及练习页是否显示“全部题库”入口。没有对应数据就设 `false`。
- 旧站点有独立进度 key 时填 `legacyKey`；没有就留空。
- `dataUrl` 必须相对站点根目录，且能被 Service Worker 缓存到。
- 配色建议：不同科目用不同 `accent`，只影响科目中心图标和首页主色。

## 2. 准备题库

`subjects/<id>/data.js` 顶层必须是：

```js
window.__DATA__ = {
  meta: {
    title: "有机化学", brand: "有机刷题", profileText: "沛沛专属",
    target: 60, examDate: "2026-12-29", version: "1.0.0"
  },
  items: [
    {
      id: "q-001", type: "single", chapter: "第1章",
      stem: "题干", options: ["A...", "B...", "C...", "D..."],
      ans: "A", explanation: "解析", origin: "资料原题",
      keywords: ["某名词"], accepted: []
    }
  ],
  terms: [
    { id: "term-1", name: "名词", definition: "释义", category: "formal", chapter: "第1章" }
  ],
  notes: [
    { id: "note-1", title: "知识点", body: "内容", chapter: "第1章", kind: "textbook" }
  ],
  timeline: [],
  comparisons: [],
  cards: [],
  sources: [],
  mock: { title: "模拟考", total: 100, sections: [] }
};
```

`items[].type` 只使用：`single`、`multi`、`judge`、`fill`、`term`、`short`、`material`。  
单选/多选 `ans` 用选项字母（多选如 `AC`）；判断用 `T` / `F` 或 `正确` / `错误`；填空用 `accepted` 数组；简答用 `points` 或 `explanation`。不同数据的方言字段由 `app.js` 的 `normalizeItem` 兼容，但新数据最好直接用上面的标准字段。

## 3. 注册

1. `index.html` 按顺序加 `<script src="subjects/chemistry/config.js"></script>`。
2. `subjects/registry.js` 的 `order` 加 `"chemistry"`。
3. `sw.js` 的 `ASSETS` 加配置和题库文件。
4. 修改 `sw.js` 的 `CACHE` 版本号。
5. 如需要，`source` 报告放到 `sources/`，配置里填相对路径。

## 4. 验收

```powershell
cd F:\沛沛文件\study-hub
node tools\smoke.js
node tools\test-migration.js
```

再用手机宽度检查：

- 科目中心能出现新卡片，目标、考试日期、原题总数正确；
- 点进去首页的“按章刷题 / 按系统刷题”来自新科目；
- 刷题、错题、教材、词条、模拟考至少各点一次；
- 切回历史/解剖后，进度不互相覆盖；
- 浏览器刷新后仍停在正确科目；
- 控制台没有错误，页面不横向溢出。

## 5. 可复制的“新增科目”提示词

以后拿到新科目的题库时，把下面这段连同题库文件发给负责打包的模型即可：

```text
你要给现有静态多科目刷题站 study-hub 增加一个科目 <科目名>。
现有结构：subjects/<id>/config.js 定义科目，subjects/<id>/data.js 用 window.__DATA__ = {...} 存数据，
subjects/registry.js 的 order 决定顺序，app.js 是两科共用的引擎，不要复制它，不要用 iframe。
请输出：
1) subjects/<id>/config.js（id、order、name、shortName、icon、brand、accent、target、examDate、
   dataUrl、dataVersion、hubTotal、stats、labels、features、legacyKey、reportUrl）
2) subjects/<id>/data.js；字段必须尽量使用 meta/items/terms/notes/timeline/comparisons/cards/sources/mock。
   items 的 type 使用 single/multi/judge/fill/term/short；保留题目原始 id、解析、来源和章节。
   没有的词条/时间轴/对比/卡片就输出空数组，不要把历史内容混进来。
3) 修改 index.html 的 script 列表、subjects/registry.js 的 order、sw.js 的 ASSETS 和 CACHE 版本。
4) 不修改旧项目，不删除旧 key，不把进度 key 写死为 history。
5) 跑 node tools/smoke.js 和 node tools/test-migration.js；先做科目中心、首页、刷题、
   教材、模拟考、刷新、切科目的移动端验收。
输出文件名、每步改动和验证结果；如果数据字段不完整，先列出缺口，不要编造题目。
```

模板只描述结构，不代替题库本身。新科目必须有自己的真实数据，不能把历史或解剖的内容复制过去。
