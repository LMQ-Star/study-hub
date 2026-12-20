# 沛沛专属 · 多科目刷题

> 一个入口，多个科目；题目、词条、教材和进度各自独立。

纯静态 PWA，无后端、无账号、无 iframe。题库按科目懒加载，所有学习进度只保存在当前浏览器本机。首次进入某个科目后，该科题库会被 Service Worker 缓存，之后可离线使用。

- 线上地址：https://lmq-star.github.io/study-hub/
- 仓库：https://github.com/LMQ-Star/study-hub

![study-hub 二维码](qr-code.png)

## 已接入科目

| 科目 | 题量 | 原题 | 词条 | 教材过关 | 目标 | 考试日期 |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 中国近现代史纲要 | 2020 | 1407 | 513 | 54 | 60 | 2026-12-28 |
| 人体解剖学 | 3197 | 347 | 245 | 210 | 40 | 2026-12-23 |

- 历史源数据来自学习通课程作业，并补入自建词条、教材知识点、时间轴、专题对比、卡片和模拟卷；第 8 章没有学习通作业，所以没有第八章原题，但教材知识点仍保留第八章。
- 解剖数据由原 `anatomy-review-40` 项目迁移：3197 题、347 道资料原题、245 条名词、210 条教材/速记笔记。默认先刷 347 道资料原题；练习页的“全部题库 20 题”可继续刷其余 2,850 道拓展/改写题。
- 两个科目共用同一套刷题、错题本、教材、词条、模拟考、番茄钟、备份导入功能；没有历史专属模块的科目会自动隐藏对应入口。
- 刷题每批 20 题，未做完退出后首页会出现“继续上次”；错题答题时立即写入错题本。
- 解析只保留真正有信息量的内容，模板化的“先分点作答/先记住答案”和空占位不显示；每道题都可在答完后点“问 AI”用通俗的话再讲一遍。
- 问 AI 默认使用 OpenCode 的 DeepSeek V4.1 Flash 1214 免费模型（`opencode-zen/deepseek-v4.1-flash-free`），经本机小喜鹊 `127.0.0.1:8899` 转发；浏览器默认不需要 API Key。
- 手机/微信使用免费 AI 时，需要电脑上的小喜鹊和公网转发保持在线；当前默认公网地址：`https://6432151ff2153197-49-93-87-137.serveousercontent.com/v1/chat/completions`。转发地址变化时，在「设置 → 问 AI」修改 API 地址，点「免费默认」可恢复当前内置地址。电脑端公网转发断开时会自动尝试本机 `127.0.0.1:8899`。
- 题库内容不是南华大学官方期末真题；解析为自拟，模拟卷是按 100 分制搭建的练习结构，具体题型和分值以任课老师为准。

## 数据与进度

- 历史数据文件：`subjects/history/data.js`，进度 key：`studyhub:v1:history`
- 解剖数据文件：`subjects/anatomy/data.js`，进度 key：`studyhub:v1:anatomy`
- 两科进度完全隔离；导出备份时也会记录科目，导入时拒绝导入其他科目的备份。
- 旧站点进度自动迁移：
  - `modern_history_review_v1` → `studyhub:v1:history`
  - `anatomy_review_v1` → `studyhub:v1:anatomy`
- 旧 key 会保留，不删除；首次打开新站点并进入对应科目时自动换算并写入新 key。
- 未完成练习保存在 `studyhub:v1:<id>:session`，完成一组后自动清除；问 AI 设置保存在 `studyhub:v1:ai`。
- 所有进度都在 `localStorage`，没有云端同步。换手机或清浏览器数据前，请在「我的 → 数据」导出备份 JSON。

## 目录

```text
study-hub/
├─ index.html
├─ app.js                 共享引擎
├─ style.css
├─ sw.js                  PWA 离线缓存
├─ manifest.webmanifest
├─ subjects/
│  ├─ registry.js         科目注册表和排序
│  ├─ history/
│  │  ├─ config.js        科目名、目标、考试日期、功能开关
│  │  └─ data.js          window.__DATA__ = { ... }
│  └─ anatomy/
│     ├─ config.js
│     ├─ data.js
│     └─ data.raw.js      原始解剖数据（仅留作转换来源，不被页面加载）
├─ sources/               公开资料与检索报告
├─ tools/
│  ├─ smoke.js            两科真实题库的 WebKit 冒烟
│  ├─ test-migration.js   旧进度迁移测试
│  └─ convert_anatomy.py  原解剖数据转换脚本
└─ test-results/          本地测试截图（不进入仓库）
```

## 本地运行

项目不需要构建。直接起一个静态服务器即可：

```powershell
cd F:\沛沛文件\study-hub
python -m http.server 8800
```

打开 `http://127.0.0.1:8800/`。不要直接双击 `index.html`，部分浏览器在 `file://` 下会限制 Service Worker 和 localStorage。

## 测试

需要已安装 Playwright 的 WebKit；本机测试会复用 `..\modern-history-review\node_modules\playwright-core`。

```powershell
cd F:\沛沛文件\study-hub
npm run verify
```

也可以单独运行 `node tools\check-data.js`、`node tools\smoke.js`、`node tools\test-migration.js`。

- `tools/smoke.js`：科目中心 → 历史首页/刷题 → 退出并刷新后继续上次 → 错题本 → 模拟 AI 接口 → 科目中心 → 解剖首页/刷题 → 教材页 → 全部题库 → 模拟考 → AI 设置；检查两科存储 key 隔离、解析过滤、进度恢复、移动端无横向溢出、无控制台错误。截图在 `test-results/`。
- `tools/test-migration.js`：写入旧历史/旧解剖本地状态，断言迁移后各归其位、重载后不丢、切换科目不串进度。

## 新增一个科目

不需要改共享引擎。以 `chemistry` 为例：

1. 复制一个已有的 `subjects/<id>/config.js`，改 `id`、`order`、`name`、`shortName`、`icon`、`brand`、`accent`、`target`、`examDate`、`dataUrl`、`dataVersion`、`stats`、`labels`、`features`。
2. 在 `subjects/<id>/data.js` 写入：
   ```js
   window.__DATA__ = {
     meta: { /* 标题、目标、考试日期等 */ },
     items: [ /* id,type,chapter,stem,options,answer,definition,origin,... */ ],
     terms: [],
     notes: [],
     timeline: [],
     comparisons: [],
     cards: [],
     sources: [],
     mock: { title, total, sections: [] }
   };
   ```
3. 在 `index.html` 中按顺序加载新增的 `subjects/<id>/config.js`。
4. 在 `subjects/registry.js` 的 `order` 数组中加入 `id`，以及 `sw.js` 的 `ASSETS` 加入配置和题库。
5. 更新 `sw.js` 的缓存版本号，避免老浏览器继续使用旧文件。
6. 运行 `node tools\smoke.js`，在科目中心检查新科目卡片、首页题量、考试倒计时和进度隔离。

详细验收步骤和可直接复制的生成提示词见 [ADD_SUBJECT.md](ADD_SUBJECT.md)。

## 发布

这是纯静态站点，直接把仓库根目录发布到 GitHub Pages。发布前确认：

- `subjects/registry.js`、`index.html`、`sw.js` 的科目配置一致；
- 缓存版本号已更新；
- 两科数据文件都能被静态服务器访问；
- 线上打开后，Service Worker 能进入 active 状态。

## 隐私

- 仓库不包含学习通账号、Cookie、enc 参数、原始截图、私人题库 JSON。
- 公开的只有用户可见的资料说明和整理后的学习数据。
- 题库和进度在本机；只有点击“问 AI”后，才会向配置的 API 地址发送当前这道题的内容。默认免费通道会经本机小喜鹊和自己的公网转发；填写 API Key 时 Key 只存在当前浏览器本机。
