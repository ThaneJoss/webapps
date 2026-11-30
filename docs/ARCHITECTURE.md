# 架构说明

## 定位

项目是静态的网页 APP 与开源项目导航目录，首页连接已经实际运行的独立子站及已发布的公开项目。产品真实性优先于入口数量：未实现的项目必须保持 `planned`，不能提供路由或链接。

## 目录边界

```text
src/
  components/            页面级通用组件
  features/catalog/      APP 目录单一事实来源、卡片与完整性测试
  lib/seo.ts             页面 metadata 单一事实来源
  router/                公开路由、滚动策略与客户端 metadata 同步
  sections/              联系页组合区块
  views/                 首页、联系页和 404 页面
scripts/
  harden-build.mjs       给生成的模块脚本添加 Rocket Loader 排除标记
  verify-dist.mjs        检查 SSG、链接、metadata、sitemap 与体积预算
  remote-smoke.mjs       公开生产域名 HTTP 与静态语义检查
tests/e2e/               桌面和移动端浏览器验收
```

`src/features/catalog/apps.ts` 是应用目录的单一事实来源。`category` 使用六个固定用途标识：`research`、`ai`、`development`、`network`、`operations`、`everyday`。`getCatalogGroups` 按分区定义顺序返回非空分组，每项只出现在所属分区；`getCatalogAppsNewestFirst` 按 `addedAt` 时间戳倒序返回副本，分类内同时间保留源目录顺序。分组与排序不修改源数组，源数组位置不代表新增时间。

首页按研究与实验、AI 应用、开发与远程、网络工具、运维管理、日常与收藏的顺序展示六块不同浅色背景。每块使用带名称的 `section` 和三级标题，卡片名称使用四级标题；区域边界同时由标题、间距和背景色表达。小屏单列排列，保持键盘焦点和减少动态效果支持。

卡片保留项目名称、描述、普通文字发布状态及入口，不显示 App 编号、功能标签、分类标签或访问条件。首页不增加搜索和标签筛选。`getLatestCatalogApp` 只为顶部「最新项目」摘要选择最新项，不再生成单独的重点卡片；空目录不渲染分区，最新项目摘要显示「暂无应用」。

状态与目标模型为：

- `planned`：`destination` 必须是 `null`，只渲染不可点击内容；
- `beta` / `live`：可以指向已注册的绝对站内路径，或使用 HTTPS 打开真实外部子站；
- `released`：指向已发布项目的公开 GitHub 仓库，显示「已发布」与「查看项目」，不作为网站入口；
- 每项通过受类型约束的 `category` 归入唯一分区，已核实的自有公开仓库可配置 `repositoryUrl` 并显示独立的「查看源码」按钮；
- `catalogIntegrity.test.ts` 验证分组归属、20 项无遗漏或重复、组内时间顺序和空分组行为，同时验证外部地址唯一且符合预期，以及所有站内目标均已注册到真实路由。

### 目录新增时间依据

以下记录首次加入目录的历史时间；当前首页按用途分区，时间只决定分区内顺序及最新项目摘要，旧 App 编号不再显示。

历史应用的 `addedAt` 来自各应用首次进入目录的 Git 提交者时间（`git show -s --format=%cI <commit>`），不是独立应用仓库的创建时间或最近一次描述修改时间。新增应用在加入目录时记录真实时间。

| 应用 | 首次加入目录时间（UTC+08:00） | Git 提交 |
| --- | --- | --- |
| BGP 路径观测 | 2026-09-22 22:18:40 | [`e4d9d45`](https://github.com/ThaneJoss/webapps/commit/e4d9d4597666525e30db87599c026f88261e663a) |
| Fast 反向代理 | 2026-09-21 01:24:56 | [`2d3e01a`](https://github.com/ThaneJoss/webapps/commit/2d3e01a1e6d753ed62c97371cf27570ba5e51ea6) |
| 卡间拾光 | 2026-09-16 18:13:14 | [`5c6197a`](https://github.com/ThaneJoss/webapps/commit/5c6197ab05d337b4b0bf1c3a25e3e592f7268ee9) |
| 文件中转站、AI API 网关、Cloudflare 用量卫士、T3 Code、Codex 工作台、服务状态、Portainer、WebSSH、远程桌面 | 2026-08-22 03:13:13 | [`b19ae19`](https://github.com/ThaneJoss/webapps/commit/b19ae1947e09ead19e46480c081315542c7345df) |

卡间拾光在后续提交 `5b97223` 被移到目录第一项，因此不能通过反转数组还原时间顺序。同一提交加入的九个应用没有更细的目录时间记录，保留该批次原有顺序。新增应用时填写真实的带时区 ISO 8601 `addedAt`；描述、域名和卡片位置调整不修改它。构建直接使用已记录的时间，无需运行时访问 Git 或 GitHub。

叶读（LeafRead）加入目录时记录的时间为 `2026-09-23T08:15:09Z`（UTC+08:00 为 2026-09-23 16:15:09），在当时的全局时间列表中展示于 BGP 路径观测之前。

Dify AI 工作台加入目录时记录的时间为 `2026-09-26T17:24:43Z`（UTC+08:00 为 2026-09-27 01:24:43），当时展示在叶读之前，旧编号为 App 14。

FlowMaster 研究工作区加入目录时记录的时间为 `2026-10-04T18:23:15Z`（UTC+08:00 为 2026-10-05 02:23:15），当时展示在 Dify 之前，旧编号为 App 15。入口为 `https://flow.thanejoss.com`，访问工作区需要 FlowMaster Token。

形 · 流 / Manifold 加入目录时记录的时间为 `2026-10-08T14:51:34Z`，当时成为最新应用，旧编号为 App 16；当前在研究与实验分区内仍排在 FlowMaster 之前。入口为 `https://manifold.thanejoss.com`，提供手绘轮廓、局部速度场与二维边界演化实验。

CCFA、title2doi 与 Cloudflare IP 候选 · Speed Test 同批加入目录，`addedAt` 为 `2026-10-12T14:56:53Z`，使用首次加入本站的时间，不使用独立仓库创建时间。该批旧编号依次为 App 19、18、17；时间相同时保留源目录顺序，CCFA 为该批最新项目。

映渡 · 网页投屏于 `2026-11-30T08:43:22Z` 加入日常与收藏分区。

### 公开项目核对（2026-10-12）

匿名 GitHub 用户仓库 API 返回 14 个公开仓库；相对既有展示目录，补入 CCFA、title2doi 与 Cloudflare Speed Test。`file-transfer-api` 的公开 README 已标记弃用，其后端迁入已有文件中转站；`agentic-inbox` 是无已证实独立入口的上游 fork；本站仓库自身不作为应用重复收录。没有读取或展示私有仓库信息。

| 项目 | 功能与入口证据 | 本次只读检查 |
| --- | --- | --- |
| title2doi | [README 与部署域名](https://github.com/ThaneJoss/title2doi/blob/3a1b921dc689c2c64eb09e6ba04e314f5efebfdf/README.md) | `https://title2doi.thanejoss.com` GET 200，页面及模块资源可访问；未在真实 Zotero 中执行回填 |
| CCFA | [项目说明](https://github.com/ThaneJoss/ccfa/blob/388c7b51aa7c5bf4b0642d8e6624a209e06ea849/README.md)、[v1.0.1 Release](https://github.com/ThaneJoss/ccfa/releases/tag/v1.0.1) | 公开仓库与发布页可访问，正式发布且含 XPI 安装包；没有独立网站证据 |
| Cloudflare Speed Test | [项目说明](https://github.com/ThaneJoss/cloudflare-speed-test/blob/f2edda800d336c94fd34ecc07d72d3f7ba0e9245/README.md)、[部署域名](https://github.com/ThaneJoss/cloudflare-speed-test/blob/f2edda800d336c94fd34ecc07d72d3f7ba0e9245/wrangler.jsonc) | `https://cf-speed-test.thanejoss.com` 跳转 Access 登录；`probes.json` 为空，真实测速与 DNS 写入未就绪 |
| FlowMaster | [当前功能说明](https://github.com/ThaneJoss/flowmaster/blob/985aa3c0901a202f5e18ab7d9cb5f72b719a5c2f/README.md) | 网站 GET 200，匿名 MCP 返回 401，读写需要 Token；未访问工作区数据 |
| Fast | [代理与管理页说明](https://github.com/ThaneJoss/fast/blob/4dd01b58b5f01325f5ee4789eb4bd45a475230ed/README.md) | 匿名入口返回 403，符合 IP 白名单要求；未更改放行规则或访问管理数据 |

公开 HTTP 检查用于核对入口与访问限制，不替代各项目的完整功能验收。核对这些项目时仅执行只读检查，未修改各项目的部署、DNS 或权限。

### 项目介绍复核（2026-10-22）

当时根据两个项目默认分支的 README 与实现，同步目录卡片和本站 README；描述更新没有改变 `addedAt`、当时的编号、入口或可用状态。

| 项目 | 固定版本证据 | 当前行为 |
| --- | --- | --- |
| BGP 路径观测 | [项目说明](https://github.com/ThaneJoss/bgp/blob/64ad2bd8c3e0768876f8938b55ad95a89587a8d4/README.md)、[获取与导入控件](https://github.com/ThaneJoss/bgp/blob/64ad2bd8c3e0768876f8938b55ad95a89587a8d4/components/bgp-data-controls.tsx) | 用户按需获取 RouteViews HKIX 原始数据或导入本地 MRT 文件，在浏览器中解压、解析和查询。数据保留在当前页面内存，刷新后需重新获取；没有每日自动更新。全球拓扑仍使用 CAIDA 静态快照。 |
| 叶读 · LeafRead | [项目说明](https://github.com/ThaneJoss/epub/blob/726949e3b09d77d31bd4717477e1320a543b8f4c/README.md)、[阅读预设](https://github.com/ThaneJoss/epub/blob/726949e3b09d77d31bd4717477e1320a543b8f4c/reader/presets/default.js)、[阅读模式兼容层](https://github.com/ThaneJoss/epub/blob/726949e3b09d77d31bd4717477e1320a543b8f4c/reader/integration.js) | 电脑、手机及横屏均固定单页分页；旧滚动设置不会覆盖该模式。目录、字号、书签与同一浏览器内的阅读位置继续保留。 |

以上为仓库说明与代码核对，不替代两个子站的部署或浏览器功能验收。

## 渲染模型

Vite SSG 在构建时生成：

- `index.html`，对应 `/`；
- `contact.html`，对应 `/contact`；
- `404.html`，由 catch-all 路由使用 `/404` 构建。

页面首个 HTTP 响应已经包含标题、正文和完整 metadata，不依赖 JavaScript 才出现语义内容。客户端继续使用 Vue Router hydration，保留无刷新导航和交互。

## TypeScript 与 Vue SFC 类型检查

`pnpm run typecheck` 依次执行 `typecheck:native` 与 `typecheck:vue`，分别验证 TypeScript 源码和 Vue SFC。通用 CI 从 `package.json` 自动发现并执行 `typecheck` 脚本，两项检查任一失败都会使该脚本失败。

`@typescript/native` 通过 npm alias 指向 `typescript@7.0.2`。`typecheck:native` 显式执行 `node_modules/@typescript/native/bin/tsc`，检查 `tsconfig.native.json` 纳入的 TypeScript 源码、配置和测试；这项原生检查本身不分析 Vue SFC 的脚本或模板。

`typecheck:vue` 执行 `vue-tsc --noEmit -p tsconfig.app.json`，检查 Vue SFC 的脚本、模板表达式、组件属性和事件类型。`tsconfig.app.json` 开启 `strictTemplates`，额外 HTML 属性仅允许标准 `data-*`，保留对未知属性的检查。

`typescript` 指向 `@typescript/typescript6@6.0.2`，同时向 `typescript-eslint` 与 vue-tsc 提供所需 API。vue-tsc 3.3.13 自动识别该别名并使用兼容编译器，无需自建启动器；Vue 检查仍使用 TypeScript 6 API，并非 TypeScript 7 原生检查。组件与浏览器测试仅覆盖已编写的行为断言，不能替代静态类型检查。

## 工具链与依赖

开发、CI 与 Cloudflare Workers Builds 使用 `.node-version` 固定的 Node.js 26.10.0 Current，以及 `package.json#packageManager` 固定的 pnpm 12.9.1；`package.json#engines` 允许 `^24.21.0 || ^26.10.0`。

依赖由 `pnpm-lock.yaml` 锁定，干净环境使用 `pnpm install --frozen-lockfile` 安装。更新依赖时使用 pnpm，并同步提交依赖声明与锁文件的对应变化。

## 构建约束

- 使用 Vite 8 默认 Rolldown 拆包；
- CSS 作为 hash 静态资源缓存；
- 图标从本地 Solar icon data 按需编译；
- 页面不得包含内联脚本，以保持 CSP 不需要 `unsafe-inline`；
- 所有生成的模块脚本必须在 `src` 前包含 `data-cfasync="false"`；
- CSS/JS gzip 总预算为 220 KB，单 CSS 50 KB，单 JS 120 KB。
