# 84 R6 实施记录：统一服务目录与版本化成果

2026-12-21 · [70 开发交接](70-delivery.md) · [83 契约](83-services-and-figures.md) · [决策 R6](decisions.md)

**状态**：R6 已实现。本地契约、回归、发布测试与真实 DSH Web 联合验收均通过；调用者/工作区隔离、宿主管理的成果引用、跨插件提供方生命周期与卸载演练仍是 `HOST_SEAM_BLOCKER`，不宣称通过（见文末）。

## 1. 模块边界

| 文件 | 职责 |
|---|---|
| `plugin/index.js` | 宿主薄适配：导出 `name`、`inject = ['tools']`，注册四个工具与只读资源路由、POST invoke 路由、viewer 页；不把任意路径或调用者身份放进参数 |
| `plugin/lib/service-registry.js` | 共享服务目录：描述符与参数 schema 校验、精确 `id@version` 注册、查询、调用、注销、运行中注销复核 |
| `plugin/lib/builtins.js` | 内置两个 processor、两个 renderer 的描述符与 handler；Python 渲染子进程与超时；旧预设到服务的映射 |
| `plugin/lib/backend.js` | 与传输无关的结果后端：来源/输入引用解析、Result、View、`acc_show` 兼容、服务调用、PNG 发布、列表与资源读取 |
| `plugin/lib/store.js` | `state.json` / `catalog.json` 原子写入、`blobs/<sha256>.png` 不可变内容存储、发布原子提交与失败清理 |
| `plugin/lib/errors.js` | `AccError`、无损 JSON、路径擦洗 |
| `plugin/render/image_tool.py` | Pillow 真实解码 PNG 并生成有界缩略图（Node 先核验 header/字节/尺寸上限） |
| `plugin/web/core.js` | 共用呈现核心：Canvas 绘制、坐标/色标、探针读数、图像 fit/zoom 数学、参数 schema 控件与请求 |
| `plugin/web/workspace.js` + `workspace.css` | v6 风格共享工作区：Shadow DOM 隔离、来源/成果数据树、最多 4 个画布子栏、检视器、展示/后处理菜单、图组/版本切换、窄栏折叠、主题与轮询 |
| `plugin/web/client-ui.js` | 右侧栏 React 外壳：挂载共享工作区、注册页签与词典，不包含第二套业务 UI |
| `plugin/web/viewer-ui.js` + `viewer.css` | 独立页最小外壳：挂载共享工作区并按当前结果更新 `?id=`；无外部资源、内嵌框架或绝对 URL |
| `plugin/build-web.mjs` | 把 `web/` 源（core + workspace + 入口）生成到 `plugin/client.js` 与 `plugin/viewer/index.html`；`--check` 检查同步 |
| 根 `package.json` + `cordis.patch.yml` + `locale/` + `client.js` | GitHub 直装的产品包 `dsh-acc-frontend`：`main`/exports 指向 `plugin/` 运行时，根客户端 bundle id 为 `dsh-acc-frontend`，根 patch 默认只带已入库的合成 GPT/GDF 示例源；`files` 列出运行时、元数据与示例源 |

后续修改前端只改 `plugin/web/*`，然后运行 `node plugin/build-web.mjs`；生成的 `client.js` 与 `viewer/index.html` 一并提交。`tests/contract.mjs` 会执行 `--check`。

## 2. 服务目录

- 描述符只含 JSON 安全字段：`id`、精确 `version`（`x.y.z`）、`providerId`、`kind`（`processor` / `renderer`）、`title`、可选 `category` / `description`、`accepts` 输入能力列表、`output`（renderer 固定为 `view`）、参数 JSON Schema 子集（`type/title/description/minimum/maximum/enum/default/properties/required/additionalProperties/items/pattern`）以及 processor 可选 `defaultRenderer`。
- handler 只由宿主侧可信提供方通过 `register(descriptor, handler)` 绑定，不进入描述符、不序列化、不经工具或网络下发。重复的 `id@version` 在注销前返回 `SERVICE_CONFLICT`。
- `list` 返回已安装服务的可用性与原因：`INPUT_REQUIRED`、`SERVICE_DISABLED`、`CAPABILITY_MISMATCH`（包含双方能力）。未安装或仅规划项不在目录，因此不会进入菜单。
- 调用时重新校验：精确版本存在且启用、输入引用仍被授权、输入能力匹配、参数按 schema 校验并填入默认值、handler 返回的输出类型/形状。handler 异步完成后再次检查提供方记录仍注册且启用（运行中注销返回 `SERVICE_REVOKED`）。发布前后端还重查输入来源。
- 内置服务：

| 服务 | 类型 | 输入 → 输出 | 参数 | 默认展示 |
|---|---|---|---|---|
| `field.slice@1.0.0` | processor | `field.grid` → `grid` | `field`（默认 `Ez`）、`plane`（`x/y/z/xz/xy/yz`，默认 `y`）、`position{value,unit}` | `plot.heatmap@1.0.0` |
| `screen.xy@1.0.0` | processor | `screen.records` → `points` | `screenRef`（`''`/`screen-01`） | `plot.scatter@1.0.0` |
| `plot.heatmap@1.0.0` | renderer | `grid` → `view` | 无 | — |
| `plot.scatter@1.0.0` | renderer | `points` → `view` | `pointSize`（1–12，默认 2） | — |

- 旧 `acc_show` 仍保留原参数、返回字段和错误码；内部按 `warpx_field_slice → field.slice + plot.heatmap`、`gpt_screen_xy → screen.xy + plot.scatter` 的精确版本映射到目录。旧调用被禁用服务或提供方缺失拦住时返回带 `SERVICE_DISABLED` / `SERVICE_*` 的失败记录；旧视图数据仍可读。
- 统一列表中的条目类型：`native_view`（含失败的旧调用记录）、`image`、`figure_group`、`result`（只有 Result、没有可用 renderer 的预览占位，明确标注“已生成，当前无法预览”）。未渲染 Result 仍可被 `acc_invoke` 渲染服务作为输入，列表在出现 View 后不再单列它。

### 持久化与提供方

- `state.json`：持久化 `result` / `view` 计数器和 `disabledServices`（键 `id@version`）。重启后新原生 View 不复用旧 id，旧内存引用不会指向另一张图；显式停用的精确服务在重新绑定提供方时保持禁用；插件释放只清挂载，不清启用配置。
- `catalog.json`：已发布成果、版本、来源引用、警告、请求幂等记录；原图与缩略图在 `blobs/<sha256>.png`，内容寻址且重命名前不覆盖已有文件。
- `stateDir` 默认 `<dataRoot>/runs/acc-state`，可由配置覆盖。它由插件管理，不依赖宿主私有存储接口。
- 跨插件提供方挂载未在真实宿主公开 seam 上验证；可信进程内提供方通过 `backend.registerProvider(providerId, definitions)` 绑定，并要求 `providerId` 在配置 `approvedProviders` 中（内置 `acc.builtin` 默认批准）。测试提供方仅存在于 `tests/r6-backend.mjs`，不进入内置目录。

## 3. 发布（`acc_publish`）

### 引用、配置与存储

- 授权根来自配置，不来自调用参数：`dataRoot`（来源与相对根）、`artifactRoot`（默认 `runs/acc-artifacts`，相对于 `dataRoot`）、`artifactAlias`（默认等于 `rootAlias` 即 `demo`）。`artifact://demo/<relative path>` 解析到授权根内的普通文件，经 `realpath` 包含校验；拒绝绝对路径、`..`、外部别名、URL、符号链接逃逸和缺失文件。
- 引用格式：`publicationRef = acc://publications/pub-<n>`；`versionRef = acc://publications/pub-<n>/v<m>`；`viewRef = acc://views/pub-<n>-v<m>`（也是独立页 `?id=` 使用的 id）。`requestId` 是发布者选择的幂等键。
- 只有 PNG 被接受：Node 先查文件大小、PNG 签名、IHDR 尺寸；随后 Pillow 实际 `verify()` + `load()` 解码并生成缩略图（最长边 320 px）。

### 上限（写入代码常量并在此记录）

| 项 | 默认值 |
|---|---|
| 单图字节 | 16 MiB |
| 单边尺寸 | 8192 px |
| 单图解码像素 | 33,554,432 |
| 图组图数 | 16 |
| 图组原图总字节 | 64 MiB |
| 可声明来源引用数 | 16 |
| 成果标题 / 子图标题 | 200 / 160 字符 |
| requestId | 128 字符，字母数字开头，字符集 `[A-Za-z0-9._:-]` |
| 缩略图最长边 | 320 px（可配置范围 32–512） |
| 列数 | 1–4 的整数；图组省略时默认 2 |

`limits` 可通过插件配置覆盖；单图总量检查也受 `maxGroupBytes` 约束。

### 校验、幂等与修订

- 单图必须给 `artifactRef`，不收 `figures` / `layout`；图组必须给非空 `figures`，不收顶层 `artifactRef`；字段互斥、子图标题非空、布局字段未知即拒绝。`sourceRefs` 为可选的逻辑来源引用，逐个按来源白名单解析；缺省时写入“未关联运行”警告，并保留发布者与时间。
- 请求指纹包含类型、标题、列数、每幅图内容 sha256（不是路径字符串）、来源引用、修订目标（`publicationRef` 与 `expectedVersionRef`）。当前实现按配置的单一工作区与发布主体（可信上下文缺省 `owner`，不从工具参数读取身份）去重：同一 `requestId` 指纹相同返回原成功结果并标 `deduplicated:true`；不同则 `REQUEST_CONFLICT`。失败的请求不写幂等记录，修正内容后可用同一 `requestId` 重试。
- 修订必须带新 `requestId`、原 `publicationRef` 与 `expectedVersionRef`，且类型与已发布成果一致；基版不等于最新版返回 `VERSION_CONFLICT`；类型不符 `REVISION_TYPE_MISMATCH`；缺少成对字段 `REVISION_INVALID`。修订成功后旧版本条目及其原图、缩略图、标题、来源和警告保持独立；同名新图使用新 `requestId` 会新建 publication，不覆盖。
- 图组先逐幅验证并生成缩略图，全部就绪、再次核对来源与 artifact 授权后才一次性写 blob 与替换 `catalog.json`。任何一幅失败都报告子图序号与标题、清理暂存，不新增 blob，不发布半组，旧版本继续可读。
- 资源读取：路由由宿主默认鉴权（本插件未设置 `anonymous`），资产 URL 只由服务端根据已发布的版本与图序号生成。blob 丢失时对应版本在列表/详情中标 `state: unavailable`、`error.code: ASSET_MISSING`，资源接口返回 410，不降级读取同名其他文件。
- 静态图条目从不发布物理读数；没有适用 renderer 的 Result 以 `preview: unavailable` 明示，不伪造读数。

## 4. 界面（UI-01）

- **共享工作区**：`web/workspace.js` + `workspace.css` 同时生成进 `client.js` 与 `viewer/index.html`，右栏与独立页使用同一实现。工作区在 Shadow DOM 内渲染，避免宿主样式互相污染；保留 `--dsw-alias-label-primary` 的 token 映射，并提供自己的深/浅主题。宿主源码未修改。
- **布局**：宽视口（≥ 900 px）沿用 v6 三栏骨架——左侧「来源→结果」数据树、中央画布子栏、右侧读数/属性/来源检视器；窄栏折叠为当前结果下拉 + 下方检视器。数据树按已发布成果（publication 聚合版本）与逻辑来源分组；当前结果即使不在最近一页也保留。最多打开 4 个子栏，行尾数字标明结果所在的子栏；支持添加、关闭与切换当前子栏。
- **展示与后处理**：子栏标题行提供「展示 ▾」与「后处理…」。菜单和弹窗只从 `/acc/api/services?inputRef=<resultRef|sourceRef>` 读取已安装服务；不可用项显示原因，未安装或仅规划项不出现。展示参数应用与后处理运行都经 `POST /acc/api/invoke` 生成新 View/Result，自动选中并标记「派生」，原结果不修改。静态图只提供图片查看，不显示物理读数、数值处理或后处理。
- **图组、版本与原生视图**：图组按声明列数展示，不足一行留空；点击子图进入单图查看，返回保留位置与缩放。版本切换保留当前子图与缩放，旧版有明确徽标；新版本到达只更新列表，不替换当前画面。原生视图显示物理读数、悬停探针、来源与展示参数；单图支持滚轮缩放、拖拽平移、双击复位、适应窗口、原始像素与 `−/+`。独立页切换当前结果时更新 `?id=`，旧版可直接用 URL 重开。
- **同步与状态**：列表每 4 秒轮询，变化时刷新树并失效当前详情/数据；手动刷新、加载更多、错误/离线/空态、帮助浮层与快捷键（仅在工作区获得焦点时生效）均在页内处理。
- **生成**：`plugin/client.js` 与 `plugin/viewer/index.html` 由 `plugin/build-web.mjs` 生成；`plugin/web/*` 中不含外部 URL、嵌入框架或宿主私有导入。

## 5. 验证证据

### 本地自动化（本机，合成数据）

| 命令 | 覆盖 | 结果 |
|---|---|---|
| `node tests/contract.mjs` | 本地包与产品根包 manifest/patch/exports、生成物同步、产品根包文件清单与示例源、locale/icon/detail、`inject = ['tools']`、invoke 路由类型、无机器路径/凭据 | PASS，54 项 |
| `node tests/harness.mjs` | 假 ctx + 真 HTTP：两条旧预设、拒绝码、页面绑定、self、无 web 的 headless 注册、右侧栏静态契约 | PASS，76 项 |
| `node tests/r6-backend.mjs` | 服务注册/参数 schema/生命周期、动态测试提供方（重命名合成表列 + 复用散点绘制语义的 renderer）、注销阻断与旧 View 固定、禁用重启、发布幂等/冲突/修订/图组/坏图/符号链接/上限/原子失败/资产缺失、存储重启、HTTP 路由与查看页 | PASS，177 项 |
| `node plugin/build-web.mjs --check` | `web/` 源与生成物一致 | PASS |
| `.tools/envs/demo/bin/python tests/check_values.py` | 渲染器切片与原始 plotfile 逐 cell 对值 | PASS，max abs diff 9.537e-07 |
| `runs/scratch/prod-viewer-flow.mjs`（本地浏览器，真实插件路由 + 独立页） | 31 项：数据树/子栏、展示菜单与不可用原因、场切片后处理生成派生视图并自动选中、散点参数应用、图组网格/单图、版本切换保留缩放、静态图只读、添加/关闭子栏、主题、刷新、窄屏结果下拉与菜单边界 | PASS（本机忽略目录记录，不属于提交的测试） |
| `runs/scratch/prod-host-test.mjs`（本地浏览器，假 DSH 外壳 + 真实插件路由 + 本地 React bundle） | 右栏 React 外壳挂载共享工作区；compact/wide 切换、数据树、结果下拉、展示/后处理弹窗 | PASS（本机忽略目录记录，不属于提交的测试） |

`tests/r6-backend.mjs` 与 UI 冒烟需要 Pillow；本机使用示例环境 `.tools/envs/demo/bin/python`（包含 VTK、easygdf、Pillow）。

### 真实 DSH Web 验收（固定版本）

- 宿主：本地构建的 DSH `0.3.0-rc.4-9e7a095`，`web` profile（复制到可写隔离 `DSH_HOME`，安装 `@local/acc-frontend` 的 link 指向本仓 `plugin/`，端口 `7321`，登录 token 由宿主启动日志生成）。`GET /acc/api/self` 返回 `version: 2026-12-21.1`、`webServed: true`、`storeAvailable: true`。
- 启动时真实宿主暴露的缺陷（已修）：新 `index.js` 初版漏写 `export const name` / `export const inject = ['tools']`，真实 profile 报 `cannot get property "tools" without inject`，插件没有激活。补齐后无警告启动；`tests/contract.mjs` 增加静态回归断言。
- 真实宿主暴露的第二个问题（已修）：DSH `WebResourceRoute` 只回答 GET/HEAD，`POST /acc/api/invoke` 最初被宿主 405 拦截；现 `/acc/api/invoke` 单独注册为 exact `handler` 路由（Node `IncomingMessage` 有界读取 JSON），其余只读资源仍用 `resource` 前缀路由。未授权 `curl` 访问 `/acc/api/results`、`/acc/view`、资产路由均返回 401。
- 正式 v6 工作区替换后复验（2026-12-21，隔离 `DSH_HOME`，同一固定版本与端口）：右栏页签挂载共享工作区；默认窄栏显示当前结果下拉、下方检视器与图组单图查看；宿主全屏后进入三栏，数据树、图组网格与检视器可见；添加/关闭子栏、刷新重开、独立页三栏与图组查看均通过。该真机示例库为 4 项已发布成果（两个图组、两个单图版本）；原生显示/后处理与参数应用已在本地浏览器以真实插件路由覆盖，本轮未在真机重新触发 Agent 生成原生视图。截图：`runs/scratch/prod-dsh-01.png`、`prod-dsh-02-compact.png`、`prod-dsh-05-fullscreen.png`、`prod-dsh-07-standalone.png`。
- 产品根包 GitHub 直装复验（2026-12-22，全新隔离 `DSH_HOME` 与可写 HOME/pnpm store）：从远端 `github:ArmourPiercer1/dsh-acc-frontend` 安装 `dsh-acc-frontend@0.2.0` 成功（无需 `allowBuilds`），profile `dsh.profile.bundles` 自动追加 `dsh-acc-frontend`，`--dump-config` 显示 `acc-frontend` 行及内置 GPT 示例源。用安装后的根包启动 DSH Web，`GET /acc/api/self` 返回 `2026-12-21.1` / `webServed: true` / `storeAvailable: true`；`npm pack --dry-run` 清单含运行时与示例源、无 `__pycache__`。在隔离 home 中用安装包后端写入合成 PNG 发布记录（渲染 Python 通过 `DSH_ACC_PYTHON` 指向示例环境），`/acc/view?id=pub-1-v1` 与真机右侧栏页签均显示该图、无 pageerror；右栏客户端来自根包 `client.js`（模块 id `dsh-acc-frontend`）。这一复验使用已有的本地会话脚手架打开右栏，不代表多用户/多工作区隔离；真实数据来源与自定义 Python 仍由部署者配置。
- 真实 Agent 调用（使用 DSH 内置 Agent 与会话，工具调用成功后只回复“完成”）：

| 工具 | 实际请求 | 结果 |
|---|---|---|
| `acc_services` | `inputRef=acc://demo/sources/warpx-output/v1` | 返回目录与可用性，会话正常 |
| `acc_invoke` | `screen.xy@1.0.0` on `acc://demo/sources/gpt-output/v1` | `ok`，新建原生 View |
| `acc_publish` 单图 | `requestId=live-agent-img-1`，`artifact://demo/live-spot.png` | `pub-1-v1`，`acc://publications/pub-1/v1` |
| `acc_publish` 修订 | 新 `requestId=live-agent-img-2`，旧 `publicationRef` + `expectedVersionRef` | `pub-1-v2`，版本 2 |
| `acc_publish` 图组 | `live-agent-grp-1`，3 图 2 列 | `pub-2-v1`，figureCount 3 |
| `acc_publish` 2×2 图组 | `live-agent-grp4-1`，4 图 2 列 | `pub-3-v1`，figureCount 4，columns 2 |

- 初版界面验收（2026-12-21，正式 v6 工作区替换前；保留作历史记录。以下旧 UI 的选择器与“新版本提示/最近 8 条”等行为已被共享工作区取代）：
  - 右侧栏「开始」页出现可选指南卡片；点开「加速器」页签后自动选中最新可用成果；图组显示有序缩略图、点击缩略图更新标题/组内位置/原图。
  - 原生视图显示物理读数；展示菜单列出已安装 renderer、对缺少输入者显示原因；参数表单应用后生成新 View 并返回对应 `pointSize` 数据。
  - 查看旧版 `pub-1-v1` 后发布 v2：当前仍显示 v1 的标题与原图，只出现新成果提示与“新版本 v2 可用”；手动切到 v2 后标题、原图与版本同步，100% 缩放保留；刷新并重新打开右栏后旧版仍在列表并可打开。
  - 右栏全屏模式（宿主 `[data-sidebar-right-mode]` 切换）进入宽布局；2×2 图组显示 4 格且无占位；点击子图进入单图，返回图组保留选中位置。
  - 独立页 `/acc/view?id=pub-1-v1` 可打开旧版并通过版本按钮切到 v2（URL 更新、像素更新、缩放保留）；`/acc/view?id=pub-2-v1` 宽页显示 2 列图组、点开子图与返回位置保留；原生独立页显示 canvas、读数、渲染器参数与展示菜单。
  - 重启 DSH Web 后已发布版本（`pub-1-v1`/`v2`、`pub-2-v1`、`pub-3-v1`）与资产仍可读；四图全屏网格与旧版独立页复核通过；整个过程 `pageerror` / console error 为空。
  - 本地截图记录（忽略目录，非仓库内容）：`runs/scratch/live-10-pane.png`、`live-11-right-rail.png`、`live-13-right-rail-fullscreen.png`、`live-18-fullscreen-four-grid.png`、`live-15-viewer-v2.png`、`live-16-viewer-group.png`、`live-17-viewer-native.png`。

本地 harness / 浏览器冒烟不等于真实 DSH 集成；上述真实宿主结论只覆盖该构建、该单用户配置与该组合成样例。

## 6. HOST_SEAM_BLOCKER 与未证实项

| 项 | 现状与影响 | 最小后续验证 |
|---|---|---|
| **调用者 / 工作区身份与读取隔离** | 当前权威范围来自插件配置的 `dataRoot`/`rootAlias`/`artifactRoot`/`stateDir`；`acc_publish` 的 `publisherId` 在无可信上下文时为 `owner`，不从工具参数接受自报身份。没有按多用户或多工作区隔离结果与图片；DSH Web 路由已验证未登录返回 401，但没有第二个无权工作区主体可测。LIVE-01 的这一项仍阻塞 | 在目标 DSH 公开接口上核对工具执行上下文/Peer 的主体与工作区字段；用两个主体做列表、详情、原图、独立页、发布的拒绝探针；接入拒绝时不得用任意路径绕过 |
| **宿主管理的 Agent 成果引用** | `artifact://demo/<rel>` 由插件配置的授权 `artifactRoot` 解析与包含校验，拒绝任意路径/URL/符号链接逃逸；未接宿主 artifact/file service 的公开 seam，也无宿主对发布者所有权的确认。没有可验证来源时以 `sourceRefs` 描述并用警告标明是声明引用 | 核实目标 DSH 的公开文件/成果引用接口并绑定；对同文件不同主体、撤权后重试发布做拒绝测试 |
| **跨插件提供方生命周期** | 运行时动态注册/注销与持久化禁用已在本进程提供方测试中验证；没有依赖 DSH 跨插件服务注册接口。未在真实宿主中安装第二个提供方插件并重启复核 | 用宿主公开插件接入方式载入测试提供方，验证注册/注销/重启绑定/旧 View 固定与未批准提供方拒绝 |
| **宿主存储与并发** | 使用插件自有 `stateDir`（默认 `runs/acc-state`）和不可变 blob 目录；已验证单进程重启恢复，但没有多进程并发写锁或宿主管理的工作区存储 seam | 核对宿主存储接口；若保留插件目录，补充多进程互斥或明确单实例约束并在部署中检查 |
| **权限撤销 / 资产缺失逐次检查** | 路由依赖宿主默认鉴权，资产缺失本地已验证 `ASSET_MISSING` 与 410；发布后复制入受控 blob，不再依赖源 artifact 存在。没有真实多用户撤权后逐次读取演证 | 第二主体/撤权场景下验证列表、缩略图、原图、独立页的每次授权；核对原图缺失后的状态与不降级读取 |
| **卸载与跨版本** | 本轮真实宿主验证了 profile 链接加载与重启，未演练卸载清理；仅在本地构建 0.3.0-rc.4-9e7a095 上实测，未在本轮重新验证已发布的旧 rc.1 二进制 | 在目标版本执行安装/卸载/升级流程并检查工具、路由、挂载与状态保留边界 |

## 7. 回滚

- 代码回滚：恢复 `plugin/index.js`、`plugin/client.js`、`plugin/viewer/index.html` 与移除 `plugin/lib/`、`plugin/web/`、`plugin/build-web.mjs`、`plugin/render/image_tool.py`、`tests/r6-backend.mjs`。R5 期没有 `state.json` / `catalog.json` 依赖，旧版加载器不会读取这两个文件。
- 配置回滚：从 profile 的 bundle 列表和 `node_modules` 移除 `@local/acc-frontend` 后重启；`stateDir` 与 `artifactRoot` 是插件自有目录，是否保留由部署者决定（删除会丢失历史发布与停用配置）。
- 已发布内容不能靠回滚恢复为未发布；需要保留时先备份 `stateDir`（`state.json`、`catalog.json`、`blobs/`）。
