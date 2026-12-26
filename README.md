# 沛沛专属 · 多科目刷题

> 一个入口，多个科目；题目、词条、教材和进度各自独立。

纯静态 PWA，无后端、无账号、无 iframe。题库按科目懒加载，所有学习进度只保存在当前浏览器本机。首次进入某个科目后，该科题库会被 Service Worker 缓存，之后可离线使用。

- 线上地址：https://lmq-star.github.io/study-hub/
- 仓库：https://github.com/LMQ-Star/study-hub

![study-hub 二维码](qr-code.png)

## 已接入科目

| 科目 | 题量 | 原题 | 词条 | 教材过关 | 目标 | 考试日期 |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 中国近现代史纲要 | 2018 | 1405 | 513 | 54 | 60 | 2026-12-28 |
| 人体解剖学 | 726 | 342 | 245 | 210 | 40 | 2026-12-23 |
| 计算机（计算与人工智能通识） | 342 | 206 | 51 | 11 | 60 | 2026-12-26 |

- 历史源数据来自学习通课程作业，并补入自建词条、教材知识点、时间轴、专题对比、卡片和模拟卷；第 8 章没有学习通作业，所以没有第八章原题，但教材知识点仍保留第八章。
- 解剖数据由原 `anatomy-review-40` 项目迁移并完成质量清理：726 题、342 道资料原题、245 条名词、210 条教材/速记笔记。默认先刷 343 道资料原题；“全部题库”可继续刷其余拓展/改写题。看题背答案一次性展示全部 342 道资料原题。
- 计算机科目按老师最新通知覆盖《计算与人工智能通识》1—9 章；在 206 道学习通原题基础上新增 136 道教材补充题（76+60，共 342 题、51 个词条、11 篇速记），按单选/多选/判断/填空标注“易考/易错/易考·易错”，并新增一张 100 分期末仿真卷。B12 重点加练覆盖数值转换、音视频/图像大小计算、寻址空间、数据类型、分类/回归、AI 流派、大模型与具身智能等。
- 三个科目共用同一套刷题、错题本、教材、词条、模拟考、番茄钟、备份导入功能；没有历史专属模块的科目会自动隐藏对应入口。
- 刷题每批 20 题，未做完退出后首页会出现“继续上次”；错题答题时立即写入错题本。
- 解析只保留真正有信息量的内容，模板化的“先分点作答/先记住答案”和空占位不显示；每道题都可在答完后点“问 AI”用通俗的话再讲一遍。
- 刷题不会的题不用硬做：题目顶部可点“上一题 / 下一题”、点“题卡 N / 20”查看整组题目和状态并任意跳转；手机可左右滑动切题，电脑可用方向键 ← → 切题。未答题直接切走不会被算作答错或跳过，回来时草稿仍保留。
- 问 AI 在电脑本机用流式输出（先出字再逐步补全）；通过公网隧道时自动改为一次返回，避免免费隧道按分片限速导致手机端拖到 20 秒；同一道题同一配置的讲解会缓存在本机，再次点“问 AI”秒回，点“重新生成”才会重新请求。回答采用记忆友好的 5 段式：一句话结论、顺一遍逻辑（因果关系 + 生活化类比）、对错对照（正确项绿色 ✓、错误项红色 ✗）、记忆钩子（口诀/对比/画面联想）、5 秒自测（主动回忆），顶部还有正确答案和你的选择速览卡。
- 问 AI 默认使用免 Key、支持浏览器跨域直连的云端免费通道（Pollinations，`https://text.pollinations.ai/openai`，模型 `openai`），**不依赖任何个人电脑开机、不需要手动填 Key、不读取 Gist 隧道**。旧的隧道配置（`lhr.life`、`tunnelmole.net`、`serveousercontent.com` 等）在未填 Key 时会自动迁回云端免费默认。免费通道按公网 IP 限流（约 45 秒 1 次），遇到限流 402 时前端会自动按剩余秒数等待并重试（最多自动重试 2 次，弹层显示排队倒计时，无需重复点）；同一道题同一配置的讲解会缓存在本机，再问秒回。
- 做题页（刷题和看题背答案）会在题目下方按题干/选项/解析关键词直接显示一张相关教材图，**不再把图片塞进“问 AI”弹层里**（`assets/ai-figures/`，已随 Service Worker 离线缓存）：**人体解剖学共 57 张**，覆盖骨与关节、胸廓、上肢骨、下肢骨、男女骨盆、肩/髋/膝关节、膈、口腔咽、唾液腺、牙舌、腹膜网膜、直肠肛管、鼻腔鼻旁窦、胸膜、纵隔、肺、肾剖面、膀胱三角、乳房、肾上腺、胃/肝胆囊胰/小肠大肠、脾、心脏四腔与瓣膜、冠状动脉、心传导系、全身动脉、全身静脉、肝门静脉、淋巴与胸导管、视器、耳、甲状腺、脊髓、脑干、小脑、间脑丘脑、端脑基底核与内囊、脑膜硬脑膜窦、脑脊液循环、脑底动脉环、脊神经与神经丛、十二对脑神经、交感/副交感神经等；历史另保留 6 张常用地图/照片。首页“教材图库”提供单独的图库页，按系统分组展示全部知识点图与对应考点。匹配时题干权重最高，其次选项，最后才是解析和章节兜底，避免解析里顺带提到的器官抢走配图；未命中关键词时解剖按系统给一张代表图（运动系统→骨的构造，内脏学→胃，脉管系统→右心室，感觉器→眼球，神经系统→脑干，绪论/综合→全身骨骼）。图片仅作复习示意，版权归原教材及出版社。
- 手机和电脑默认都直连同一个云端免费入口，互不依赖电脑开关机；用户自行填写的 DeepSeek / 阿里云百炼等自定义 API 地址、模型和 Key 会完整保留（填入自己的 Key 后按所选服务商规则计费/限流，不触发免费通道的自动排队重试）。如果以后想切回“自己电脑上的百炼 Key 桥接”，可在设置里填写对应地址，旧工具 `tools/ai-bridge.ps1` 仅作为可选自建方案保留。
- 题库内容不是南华大学官方期末真题；解析为自拟，模拟卷是按 100 分制搭建的练习结构，具体题型和分值以任课老师为准。

## 问 AI 入口说明（v1.0.29 起）

- **默认方案（云端直连，免运维）**：前端默认 `endpoint = https://text.pollinations.ai/openai`、`model = openai`、`key = ""`，浏览器直接跨域调用（接口 `Access-Control-Allow-Origin: *`）。它不走 GitHub Gist、不走本机 `127.0.0.1:8899`、不走 tunnelmole，因此用户电脑关机、人在外地、手机用流量都能直接用。注意匿名公共接口有按网络 IP 的频率限制（约 45 秒一次），短时间连续对多道新题点“问 AI”时可能会遇到一次自动排队等待，属正常现象；已生成过的讲解存在本机缓存里，再次打开秒回。
- **可选自建方案（本机百炼 Key + 隧道桥，已不再默认启用）**：若用户自己的电脑开机并运行以下旧链路，也可手动把地址填入设置使用：由 `tools/ai-bridge.ps1` 管理的 HTTPS 隧道（tunnelmole，`https://<随机>.tunnelmole.net`），`https://<随机>.tunnelmole.net`），实测比 localhost.run 更快（健康检查约 0.7 秒、单次问答约 2.5 秒），不再使用 10 分钟就会过期的 Serveo 匿名隧道或被限速的 localhost.run。免费域名在进程重启后会变化，脚本会把最新地址发布到公开 Gist `aacfa442254b722d06b78f4ff05e5d86` 的 `ai-endpoint.json`（只包含 endpoint/model/provider/updatedAt，不含任何密钥）。
- **网页如何发现新入口**：`app.js` 的 `resolveAITarget()` 在免费默认模式下优先请求 `https://api.github.com/gists/aacfa442254b722d06b78f4ff05e5d86`（GitHub API 无 CDN 缓存），失败时回退到 raw 地址；请求失败会刷新发现并重试一次，仍失败且在本机时回退 `http://127.0.0.1:8899/v1/chat/completions`。电脑端每次问 AI 前还会用 0.7 秒超时探测本机 `/health`，本机可用就直接走本机，不必经过可能被免费隧道限速的公网链路。
- **运行依赖**：
  - 本机小喜鹊（Magpie），监听 `127.0.0.1:3425`；
  - ai-hub 反代：`E:\deepseek-harness\default-workspace\ai-hub`，`config.json` 中 `magpie` 启用、`cors_origins` 含 `https://lmq-star.github.io`，`hub/relay.py` 保留 CORS/OPTIONS 处理并监听 `127.0.0.1:8899`；公网入口只允许来自 `https://lmq-star.github.io` 的 Origin 调用 `/v1/*`，禁止公网访问 `/admin*` 和面板，并对公网请求做每分钟 40 次限流，避免入口被滥用消耗百炼额度；
  - Node.js 与本地 tunnelmole CLI（安装在 `%LOCALAPPDATA%\StudyHubTools\tunnelmole`）、PowerShell 7（`C:\AIPowerShell7\pwsh.exe`）、GitHub CLI `gh`（已登录 LMQ-Star，具备 gist 权限）；
  - 仓库不保存任何 API Key、令牌或私钥。
- **电脑重启 / 断线后的行为**：Windows 计划任务 `StudyHub AI Bridge` 在用户登录后约 20 秒运行一次，并每 2 分钟做一次轻量自检（只检查本地端口、Magpie 上游、`8899/health` 与公网 `/health`，正常时几秒内退出）。发现 Magpie / ai-hub / 隧道进程退出或公网不可达时会自动拉起并重启隧道，把新入口写回 Gist；网页下一次点“问 AI”会自动使用新入口。旧的 `MagpieKeepalive` 保持禁用，不会恢复。
- **仍需你手动做的事**：
  - 保持电脑开机并已登录 Windows，且小喜鹊有可用免费额度；
  - 以下自建模式需电脑开机在线才可用（默认云端免费通道不受电脑开关机影响）；
  - 可选：如果以后想要 Serveo 免费固定子域名，需要你本人打开 `https://console.serveo.net/ssh/keys?add=SHA256%3AT7HdoV25YWv1o29xsG2Xy8Q50qYdONafFILEVotqBfE`，用 GitHub/Google 登录并点一次 Authorize 授权注册本机 SSH 公钥。当前 tunnelmole 方案不依赖这一步，不授权也能正常用。
- **手动排查**：

  ```powershell
  pwsh -NoProfile -ExecutionPolicy Bypass -File F:\沛沛文件\study-hub\tools\ai-bridge.ps1
  Get-Content F:\沛沛文件\study-hub\test-results\ai-bridge.log -Tail 20
  Get-Content F:\沛沛文件\study-hub\test-results\ai-bridge-state.json
  ```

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
│  ├─ ai-bridge.ps1       问 AI 保活：Magpie + ai-hub + tunnelmole 隧道 + 发布 Gist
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

- `tools/smoke.js`：科目中心 → 历史首页/刷题 → 上一题/下一题/题卡总览跳转（未答不计作答）→ 退出并刷新后继续上次 → 错题本 → 免费 AI 通过 Gist API 发现最新入口、缓存秒回 → 自定义 AI 接口（SSE 流式、结构化图文排版与教材配图实际加载）→ 科目中心 → 解剖首页/刷题 → 教材页 → 全部题库 → 模拟考 → AI 设置（默认地址、旧 Serveo 迁移、保留自定义 DeepSeek 配置）→ 电脑端公网失败回退 `127.0.0.1:8899`；检查两科存储 key 隔离、解析过滤、进度恢复、移动端无横向溢出、无控制台错误。截图在 `test-results/`。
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
