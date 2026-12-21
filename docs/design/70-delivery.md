# 70 开发交接 · 服务注册与成果展示

2026-12-21 · [决策 R6](decisions.md) · [服务与成果契约、JSON 示例及界面要求](83-services-and-figures.md)

**当前任务**　让现有两种预设通过通用服务注册机制工作，让 Agent 生成的单张 PNG 和有序图组进入同一结果区，并能跨重启回看。交付到这一步即演示。下方旧版验收记录只用于回归对照。

**状态（2026-12-21）**　R6 已实施；实现、上限、命令与真实 DSH 证据见[84 实施记录](84-r6-implementation.md)。调用者/工作区隔离、宿主成果引用、跨插件提供方与卸载演练仍是 `HOST_SEAM_BLOCKER`（LIVE-01 部分阻塞），不得把本地 harness 或单用户真机验收当作隔离已通过。

## 开发顺序

以 `e9e8273` 为基线，复用已交付的 Canvas、右侧栏和独立页。先提交注册接口及现有预设迁移，再交付成果发布与显示。不要等待新版三维方案，也不要求先实现全部 UI v2 原型。

| 顺序 | 开发任务 | 交付与出口 |
|---|---|---|
| 1 · REG-01 | 在 [host](../../plugin/index.js) 建立服务目录，定义注册、查询、执行、注销、精确版本与重启恢复 | 两个内置 processor 和对应 renderer 通过同一目录发现和调用。使用测试提供方验证动态注册、重复版本拒绝和卸载，禁用后重启不复活。 |
| 2 · REG-02 | 将现有 `acc_show` 预设映射到目录，GUI 和 Agent 共用服务描述、验证与执行。将[右栏](../../plugin/client.js)和[独立页](../../plugin/viewer/index.html)的呈现逻辑提取为共用模块 | 原有 WarpX 与 GPT 请求和结果继续工作。新服务按能力进入展示或后处理菜单，无需手改菜单分支。旧图按原版本打开。 |
| 3 · PUB-01 | 核实授权成果入口。实现 `acc_publish`、受控内容存储、清单索引与幂等修订。先跑通单图，再复用同一路径提交图组 | 真 Agent 将授权绘图环境中的 PNG 发布到工作区。一次提交四图，失败无半组。同名文件更新不改变历史内容。 |
| 4 · UI-01 | 结果列表加入缩略图、来源与版本。窄栏看单图，全屏看图组，独立页按版本重开 | 用户能在内置图、单图与图组间切换。新图不抢焦点。切到历史版、重启再打开，像素与标签仍匹配。 |
| 5 · LIVE-01 | 在固定 DSH Web 版本完成下方联合验收，更新 [插件使用说明](../../plugin/README.md)和测试记录 | 交回可安装插件、依赖锁定、示例调用、版本证据、未通过项及回滚步骤。 |

REG-01 时就核对下列宿主条件。某个接口缺失时继续完成不依赖该接口的本地契约与 UI 验证，真实集成项保持阻塞。

## HOST_SEAM_BLOCKER · 本版待核实

既有页签布局会话隔离不能证明结果数据隔离。当前 `results` 为进程内 Map，不能将其直接落盘后向所有会话开放。以下均须在锁定版本通过公开接口验证。

| 条件 | 最小探针与阻塞范围 |
|---|---|
| 调用者与工作区 | 对同一成果在工具、列表、原图及独立页核对真实主体。第二个无权限工作区不可列出或打开。无法绑定可信范围时拒绝发布或读取。 |
| Agent 成果引用 | 由已授权的绘图环境生成合成 PNG，取到合法文件引用，在插件中只读解析并验证授权。引用不可用时记录实际限制，不接受任意磁盘路径替代。 |
| 持久存储 | 核对宿主管理的存储或经授权的插件独立目录，重启验证启用配置、清单及原图，核查停用与卸载时保留或清理的边界。 |
| 提供方生命周期 | 插件内目录先支持动态挂载与注销。跨插件装载仅在宿主公开接入方式验证后启用。不得依赖 Team 私有接口或改宿主源码。 |

## 验收脚本

1. 真实 Agent 复跑 `warpx_field_slice` 和 `gpt_screen_xy`，对照原数值、单位、警告与读数。动态加入测试服务，确认 GUI 与 Agent 查到同一版本及参数。注销后不可新调，恢复启用并重启后可发现。提供方缺失不自动换版。
2. 人放大屏斑并停留。Agent 经授权生成并发布一张 PNG，再发布四张图组成的 2 × 2 图组。当前视图保持不变。核对缩略图、子图标题、顺序、原始尺寸和全屏原图。再追加足够结果使当前图移出最近八条，确认仍可返回。
3. 人查看图组 v1 的第二张。Agent 换字体并发布 v2。确认 v1 仍可见，手动切到 v2 比较。重启后从列表和独立页分别打开旧版，核对原图摘要。不同版本不能复用同一可变文件地址。
4. 重试同一请求、提交旧基版修订、混入损坏或超限图片、撤销一张图的权限、尝试跨工作区读取。核对去重、冲突、拒绝及失败清理。静态图不应显示物理读数或可执行后处理。

| 验收记录 | 当前 |
|---|---|
| REG-01 / REG-02 · 目录生命周期与两预设回归 | PASS（本地 177 项后端测试 + 真实 DSH Agent `acc_services`/`acc_invoke`；跨插件提供方挂载仍为 `HOST_SEAM_BLOCKER`） |
| 产品化 · 根包与 GitHub 直装 | PASS（全新隔离 `DSH_HOME`：`dsh plugin --profile web add github:ArmourPiercer1/dsh-acc-frontend` 成功且自动加入 bundle 列表，无需 `allowBuilds`；`npm pack --dry-run` 清单通过；安装后的 DSH Web 打开 `/acc/view` 与右侧栏并读取 `acc/api/self`、合成发布记录；Python 与真实数据来源仍由部署配置） |
| PUB-01 · 真 Agent 单图、图组、修订和失败原子性 | PASS（真实 DSH Agent：单图、修订 v2、3 图组、2×2 四图组与重启恢复；坏图/冲突/权限/原子失败由本地 177 项测试覆盖；宿主调用者/成果引用边界未证实） |
| UI-01 · 两入口、窄栏与全屏、稳定焦点、版本回看 | PASS（正式 v6 工作区：本地真实插件路由下独立页 31 项、假宿主右栏 compact/wide；真机 DSH 复验右栏挂载、窄栏结果下拉、全屏三栏、图组网格、子栏添加/关闭、刷新重开与独立页。原生显示/后处理由本地真实路由覆盖，未在真机重新触发 Agent 生成原生视图） |
| LIVE-01 · 宿主隔离、重启、注销与完整流程 | `PARTIAL` / `HOST_SEAM_BLOCKER`：DSH 本地构建 `0.3.0-rc.4-9e7a095` 上真 Agent、两入口、全屏 2×2、重启持久化、未登录 401 已验证；调用者/工作区隔离、宿主成果引用、跨插件提供方、卸载/升级与旧 rc.1 未验证 |

各 PR 列出 R6 条款、环境与提交号、实际请求及结果、测试和未证实项。区分 `PASS`、`FAIL`、`NOT_RUN`、`ENV_BLOCK`。先跑 `node tests/contract.mjs`，补齐服务生命周期、发布原子性及 UI 回归测试，再在真实宿主复跑。只用合成材料。截图、Mock、harness 不证明真实集成。

**延后**　新增物理后处理、更多求解器、绘图脚本执行器、三维重构、快捷交互、自动化分析均不纳入本次交付。

---

## 历史交接 · ParaView 最小演示

> 以下保留 R5 原计划及实施记录。实际视口已改用 Canvas，历史记录不代表 R6 通过。

2026-12-16 · [决策 R5](decisions.md) · **状态：三项验收已在真实 DSH 会话中通过；2026-12-18
起交付形态改为 DSH 右侧栏的可选页签（WebUI，完整交互视口），已在真机 GUI 上端到端验证。**
见文末[实施记录](#实施记录2026-12-16)与
[12-18 落点变更](#2026-12-18交付形态改为右侧栏页签webui可选打开)。

**演示结束条件**　研究者在真实 DSH 中让 Agent 先展示一份 WarpX 结果，再展示一份 General Particle Tracer（GPT）输出的 GDF。两次都能打开 ParaView 交互视图、缩放和检查标注。第二次调用不覆盖第一张图。Agent 全程只传参数，无需写绘图脚本。

按下列三个任务顺序实施。保留插件、读取器、绘图模板和启动说明作为首版基础。先做本机、单用户、小数据、单帧。前端调研、完整格式矩阵和六类视图不作为开工条件。

## 默认技术路径

```text
DSH Agent → acc_show → DSH Adapter（身份、授权、来源版本、结果登记）
                           ├─ WarpX plotfile → ParaView AMReX Grid Reader → Slice
                           └─ GPT .gdf → GPT Data Adapter → VTK PolyData 点集
                                          ↓
                       共用 ParaView 渲染与查看服务 → DSH 结果入口
```

- 使用本机 ParaView 发行版的 `pvpython` 和 `paraview.simple`。复用 [ParaView trame 组件](https://github.com/Kitware/paraview-trame-components)提供交互视口，先只提供取景、缩放、平移、复位及必要的轴和色标。无需重做 ParaView 桌面 UI。固定实测可用的 DSH、ParaView、Python、trame 和 GDF 读取器版本。
- 优先挂到 DSH 公开 Web 入口。若不支持内嵌，使用 DSH 公开结果入口打开同一受授权的本地交互页，并明确记录“独立页，未内嵌”。**2026-12-18 更新**：右侧栏是 tabbed dock，公开 `ctx.sidebarRightTabs` + slot `sidebar.right.pane.tab` 两阶段注册，故交付形态为"读者可选打开的右侧栏页签，页签体就是完整交互视口"；会话面板 section 形态已试过并被用户判为"图片展示器"，已废弃。仅返回 PNG、仅在 ParaView 手动打开文件或只跑通独立脚本，都不能通过端到端验收。
- 由插件管理本地服务的启停与清理。服务只绑定回环地址，按工作区和结果隔离并校验访问权限，不向页面开放任意文件、Python 或通用管线执行入口。原始文件只读。结果至少保留到本次会话结束。

## 1 · DSH-01　交付可安装的 DSH Adapter

第一个 PR 先做真实宿主探针，沿用 HOST-01 的验证顺序。

1. 选开发机上的一个 DSH 版本，核对公开插件入口、生命周期、工具注册、调用者身份、数据授权与结果展示方式。用干净配置完成安装、调用、卸载，并确认宿主源码未改、工具和进程已清理。可参考[候选接口](10-architecture.md)，逐项重新验证。
2. 注册一个 `acc_show`。由宿主绑定调用者，把授权来源引用解析到固定版本，只接受下述两种预设及明确参数。GUI 打开结果和 Agent 建图沿用同一授权服务。先用插件自带的合成小场验证传输与交互，该样例只验收接线。
3. 用真实普通 Agent 发起调用，用户从 DSH 打开结果，验证缩放、复位和拒绝未授权来源。未确认的安装、身份、授权及展示接口逐项记为 `HOST_SEAM_BLOCKER`，附宿主版本和复现步骤。无法核实权限时拒绝访问。禁止改宿主、调用 Team 私有运行时或绕过审批。

**建议的最小工具参数**　以下是两次独立调用的示例。引用由授权的工作区提供，示例值仅用于说明。字段、坐标和单位须经读取器核实。

```json
{
  "sourceRef": "acc://demo/sources/warpx-output/v1",
  "preset": "warpx_field_slice",
  "field": "Ez",
  "plane": "xz",
  "position": { "value": 0, "unit": "m" }
}
```

```json
{
  "sourceRef": "acc://demo/sources/gpt-output/v1",
  "preset": "gpt_screen_xy",
  "screenRef": "screen-01"
}
```

单一可用截面可省略选择，多个截面且未指定时返回可选引用和位置供重试。工具不接受绝对路径、身份、代码或任意命令。成功返回 `viewRef`、来源版本、图名、关键读数和警告。启动中只报 `accepted`，首帧可用后才报 `ok`。失败说明原因与下一步，不泄露本机路径。

## 2 · WARPX-01　用一份 WarpX 输出展示场切片

**默认样例**　准备由 WarpX 实际写出的、小型三维直角网格 AMReX plotfile 目录，包含非恒定的电场分量。优先单层网格、单时间步。使用合成仿真输入，随样例记录 WarpX 版本、生成方式及已知坐标范围。

1. 通过已授权的完整目录和 ParaView 的 AMReX/BoxLib Grid Reader 读取数据。检查数组名、单元或节点关联、范围、坐标轴、单位和时刻。只读已授权目录成员。
2. 用 [ParaView Slice](https://docs.paraview.org/en/latest/UsersGuide/filteringData.html) 在指定位置取 XZ 面。示例要求 y = 0 在计算域内且存在 Ez。正对切面取景，使用带单位的色标，显示切片位置、分量和时刻。字段不存在或平面越界时列出可用量或有效范围。
3. 由 Agent 调用工具，在 DSH 结果入口打开场图。对照原始诊断或独立读取的已知位置与数值，记录轴方向、范围以及采样误差。不得靠画面看起来合理判定通过。

依据见 [WarpX 的 ParaView 说明](https://warpx.readthedocs.io/en/latest/dataanalysis/paraview.html)和 [AMReX 可视化文档](https://amrex-codes.github.io/amrex/docs_html/Visualization.html)。若只有 WarpX 生成的 openPMD，可先用它完成一次 WarpX 展示，注明实际格式与读取器，原生 plotfile 仍记为未验证。核对版本相关坐标问题，不硬编码旋转。

## 3 · GPT-01　交付 GPT Data Adapter 并展示 GDF 束斑

**默认样例**　准备由 General Particle Tracer 实际输出的二进制 GDF，含至少一个非空 screen 的横向坐标。保存求解器版本及合成算例说明。不得用自行写出的 GDF、初始粒子文件或 CSV 替代真实输出验收。

1. 优先验证 [EasyGDF 的 screen / tout 读取接口](https://github.com/electronsandstuff/easygdf)。适配器列出可选屏、采样位置和粒子记录数。明确区分穿屏记录与定时快照，只需完成一种展示路径。
2. 读取指定 screen 的 x、y 和已确认单位，检查列长度、非有限值、空集及局部坐标定义。将有效记录构造成带顶点的 VTK PolyData，取屏面局部二维坐标作图。显示平面不代表实验室 z = 0。若依赖与 `pvpython` 不兼容，可在独立 Python 环境转换成临时 `.vtp`，记录源版本并在结束时清理。
3. 复用同一服务，以正交相机、等比例坐标轴显示 X–Y 束斑，标注屏位置、单位、有效数与排除数。与 GPT 对应屏的参考输出核对计数、坐标极值及若干样本。缺屏或单位不明时明确失败。禁止按行号重建轨迹。

若手头的真实 GDF 仅有 tout，允许改为指定时刻的三维粒子云，使用单独的 `gpt_tout_xyz` 预设并如实标注。若无实际求解器输出，记录 `ENV_BLOCK` 和所需最小样例，继续完成适配器单测。

## 开发端交回什么

- 可安装插件、固定依赖、最短启动与卸载步骤，以及两条能复跑的 Agent 请求。
- 两份仿真样例的来源、版本、摘要和再现步骤。仅提交允许分发的合成材料。不得提交实验数据、凭据、私有手册或机器绝对路径。
- 在同一真实 DSH 会话完成下表，给出版本、实际参数、结果引用、数值核对和负例记录。截图或录屏仅辅助说明。每个 PR 写明对应任务、测试和未证实项。

| 验收项 | 通过条件 | 当前 |
|---|---|---|
| DSH-01 | 真实安装与卸载、Agent 调用、交互查看、越权拒绝、无残留 | PASS（卸载、越权拒绝、无残留仍只有测试证据，见备注） |
| WARPX-01 | 真实 WarpX 输出可视，已注明格式，方向和场值核对通过 | PASS |
| GPT-01 | GPT 产出的 GDF 通过适配器展示，采样语义、数量及坐标核对通过，首图可返回 | PASS |

状态使用 `PASS`、`FAIL`、`NOT_RUN`、`ENV_BLOCK`。三行依据的是 **2026-12-17 在真实 DSH
0.3.0-rc.1 上的实际运行**：插件装进 `web` profile（`--dump-config` 可见行），真 Agent 在
headless 会话与 Web GUI 会话里各调用 `acc_show` 两次，两次都返回 `ok`，结果页在带登录
token 的同一浏览器会话里打开（HTTP 200）。明细见下文"真实 DSH 会话验收"。
DSH-01 里的**卸载**、**越权拒绝在真实会话中的表现**、**进程退出后无残留**这三项仍只有测试
证据，未在真实会话逐个演练，故它们保留在 HOST_SEAM_BLOCKER 表里。
2026-12-18 在同一台机器、同一 profile 上复跑，两条结果（`acc://views/r-1` / `r-2`，来源摘要
`sha256:f25c99e6…` / `sha256:f15f77bf…` 与 12-17 一致）仍为 `ok`；这次复跑暴露的是"修好的
代码没进已启动进程"，见下文"2026-12-18 复跑"。
三个任务完成后先演示，再决定[更多视图和前端设计](30-workspace-and-ui.md)。CST、完整轨迹、几何、动画、持久化和分析工具均不阻塞本次交付。

## 真实 DSH 会话验收（2026-12-17）

宿主：DSH 0.3.0-rc.1（`0.3.0-rc.1-bb6cdc3`），profile `web`，插件以 `link:` 装入。

| 验收动作 | 做法 | 实况 |
|---|---|---|
| 安装 | `dsh plugin --profile web add link:…/plugin` | `package.json` 的 `dsh.profile.bundles` 末尾追加 `@local/acc-frontend`；`--dump-config` 打印该行及两个来源 |
| Agent 调用（无 GUI） | `DEEPSEEK_API_KEY=… dsh --profile headless --permission-mode workspace-write --approval-policy never "调用 acc_show 两次…"` | 两次都 `ok (first frame ready)`；`viewRef: acc://views/r-1` / `r-2`；来源摘要 `sha256:f25c99e6…` / `sha256:f15f77bf…` |
| Agent 调用（Web GUI） | 带 token 打开 GUI → New Session → 在输入框发同一请求 | 会话里出现两条 `Tool call · acc_show`，回答给出 `acc://views/r-1` 与 `/acc/view?id=r-1` |
| 交互查看 | 同一浏览器会话 `GET /acc/view?id=r-1`、`?id=r-2` | 均 200，页面显示 `state: ok · r-1`、`Ez [V/m]` 色标、`PLANE_SNAPPED` 警告条、`有效 5000 / 共 5000`；悬停读数 `x ≈ 0.948 µm · z ≈ 0.707 µm · Ez = -3.35e9 V/m`，滚轮缩放生效 |
| 结果 API | 登录后 `GET /acc/api/results` | `{"ok":true,"results":[{"id":"r-2",…},{"id":"r-1",…}]}` |
| 数值核对 | 会话返回的读数 vs `tests/check_values.py` | `field_min=-2.49319e10`、`field_max=2.28634e10`、`cells=9216`、`time_s=4.76644e-16` 与独立二进制核对一致；GPT `valid_records=5000`、`excluded_records=0`、`screen_z_m=0.5` |

截图（同一鉴权会话）：`runs/scratch/gui-3.png`（GUI 里的两次工具调用）、
`runs/scratch/gui-view-r-1.png`、`runs/scratch/gui-view-r-2.png`、`runs/scratch/gui-view-hover.png`。

### 真实集成才暴露的两个缺陷（已修）

1. **`value is not lossless JSON`**：首轮真 Agent 调用两次都失败，宿主拒绝工具返回值——
   记录里显式写了 `error: undefined` / `finishedAt: undefined`，JSON 往返会丢键。修法：工具
   出口统一过 `lossless()`（丢弃 undefined 成员、非有限数变 null），并加回归测试
   "the tool result is lossless JSON"。
2. **工具注册被 Web 服务绑死**：`inject = ['tools', 'webServer']` 是必需依赖，headless
   profile 里整插件停在 `pending (waiting for service: webServer)`。改为 `inject = ['tools']`
   + `ctx.inject(['webServer'], …)` 注册页面与结果 API。

### 2026-12-18 复跑：修好的代码要重载才进宿主实例

第二天重开 GUI 会话再调 `acc_show`，两次仍然报 `value is not lossless JSON`，而同一条请求在
新起的 `dsh --profile headless` 进程里成功。逐项排除后确认**磁盘上的模块是修好的**（同一
`plugin/index.js`、无影子副本、profile 里是指向本仓的 `link:`），且该 web 进程启动于修复
之后；也就是说问题不在数据、不在渲染器、也不在代码，而在"**已启动的宿主实例手里握着的
那份模块**"。

| 观察 | 做法 | 结果 |
|---|---|---|
| 复现 | 在 GUI 会话调 `acc_show`（两条参数同 12-17） | 两次都 `Error: tool "acc_show" returned invalid output: value is not lossless JSON`；拒绝路径（未知来源）正常返回 typed error，说明工具本身在、只是成功返回值过不了宿主的 JSON 校验 |
| 离线复核 | 用宿主判据（`packages/util/values/src/index.ts` 的 `walkJsonValue`：非有限数、`-0`、非 plain 原型、非枚举键、稀疏数组均拒绝）跑 `runs/scratch/strict-probe.mjs`，以及直接 `import` 宿主的 `snapshotJsonValue` | 同一份代码、同一组参数，返回 `ok` 且 violations = 0 |
| 触发重载 | 在 `~/.dsh/profiles/web/cordis.patch.yml` 末尾临时加一条 `- id: acc-frontend` 的 config 覆盖（`patchReload: live` 会重应用该行） | 之后 `acc_show` 立刻返回 `ok (first frame ready)`，结果 id 从 `r-1` 重新计数 → 插件被重新实例化，且新实例跑的是磁盘上带 `lossless()` 的代码 |
| 回滚 | 把 patch 还原成原文件（再次触发重载） | 仍然 `ok`，id 又回到 `r-1`；profile patch 已恢复原样，无残留 |

结论（照实写）：**profile 的 `patchReload: live` 是一条可用的重载通道**——改 patch 层会让 DSH
重新应用该行，重新实例化后的插件跑的是磁盘当前的模块；而一个已经启动的进程不会因为源文件
改动而更新（`dsh-base` 插入的 server module HMR 默认关闭）。至于"启动时那份实例为什么仍是
修复前的行为"，宿主侧没有留下可核实的日志，本轮**没有定位到根因**，也没有改宿主源码；操作
上的补救是明确的：改完插件代码后改一次 profile patch（或重启 `dsh web`）再验证。

为了让"重载了没有"可观测，插件新增只读路由 `GET /acc/api/self`：返回
`{module, version, routes, moduleDigest, moduleMtime}`，`moduleDigest` 是该进程加载时刻模块文件
的 sha256。旧实例没有这条路由，新实例有——重启/重载前后各取一次即可判定。`tests/harness.mjs`
增加了对应断言（现共 57 项）。

## 2026-12-18：交付形态改为右侧栏页签（WebUI，可选打开）

用户两次收紧验收标准，两次都改变了落点：

1. 11:08 —— 「我需要的是一个 WebUI，在 DSH 的**右侧边栏**需要有一个**常驻的 UI**」：独立页
   `/acc/view` 不合格。
2. 12:00 —— 看到「会话面板 section 里的缩略图卡片 + 读数」后：「我要的是落在侧栏中，在侧栏
   中的一个常驻 GUI，日后我们还会为它添加更丰富的功能键和交互。……我要做的是他妈的一个
   **GUI**，不是图片展示器。」
3. 12:0x —— 「这个 GUI 需要能够选择是否打开，它不应该影响其他的、不是用来做加速器设计的
   会话」：**不能自动打开**，必须是读者可选打开的页签，且只出现在他要的会话里。

结论：交付物是 **DSH 右侧栏的一个页签类型**，页签体是完整可交互视口（滚轮缩放、拖拽平移、
双击复位、悬停读数、结果下拉），由读者从右栏「开始」页的卡片自行打开。

### 落点选择

| 候选 | 结论 |
|---|---|
| `rightbar` | **不可用**：single 槽，已被宿主 `ui-sidebar-right` 占用 |
| `conversation.composer.dock` | 已废弃：真机 DOM 里从未出现（旧实现，挂在输入框上方） |
| `conversation.session.panel.section` | **试过，被判不合格**：宿主默认 `pinned: true`，会在**每个会话**里自动出现一个窄条分区；且 section 的语义是"信息卡片"，不是交互视口。已从 `client.js` 移除 |
| `ctx.sidebarRightTabs` + slot `sidebar.right.pane.tab` | **采用**：右侧栏是 tabbed dock，公开两阶段注册；页签由读者点开、布局按会话记忆 |

### 两阶段注册（宿主规则）

```js
// 阶段一：类型 + 指南页入口
ctx.sidebarRightTabs.register({
  id: '@local/acc-frontend', kind: 'acc', priority: 'extension',
  title: () => t('tab.title'),                                        // 「加速器」，短到不被页签截断
  guide: [{ id: 'open', order: 15, title, description }],             // 「开始」页上的可选卡片
})
// 阶段二：页签体
ctx.slots.register({ name: 'sidebar.right.pane.tab', key: 'acc' }, AccPane)
```

- `defaultSeed` 只在"全系统**只有一个** guide 条目"时把新 pane 默认设成该类型；宿主自带
  文件/终端/浏览器三个条目，所以新会话不会被自动占用——这是"可选打开"的机制保证，不是
  插件自觉。`tests/harness.mjs` 用 `!client.includes('openTab(')` 把它钉住。
- 布局按会话持久化在 `localStorage['dsh.sidebar-right.v1.<sessionId>']`，页签记录
  `{ id, kind: 'acc', contentId: 'sidebar://acc', title: '加速器' }`。会话之间互不可见。
- 页面型页签的 `contentId` 是 `sidebar://<kind>`；只有 `sidebar://<kind>/content/…`（窗口内
  临时内容）会在恢复时被 `restoredLayout` 关掉（`isContentTab`），我们的页签不受影响——
  这是"刷新后没了"最初被误判为宿主丢弃的原因，实际是当时验证的是空会话草稿（草稿切走即
  丢弃，页签随之消失）。

### 客户端实现（`plugin/client.js`，手写 bundle，只 require `react`）

- `window.__ModuleLoader__.load({ id: '@local/acc-frontend', factory })`；
- `inject: ['slots', 'locale', 'sidebarRightTabs']`；`package.json` 的 `dsh.client` 为
  `{ platform: 'web', immediately: true, inject: ['@deepseek-ai/dsh-client-ui-sidebar-right',
  '@deepseek-ai/dsh-client-locale'] }`；
- 绘制核心与独立页 `viewer/index.html` 同源：grid 逐 cell 最近邻 `ImageData`、points 散点 +
  零轴虚线；色标画在坐标轴下方的独立带里（早期版本色标叠在数据上，窄栏下压住 x 轴刻度，
  已修）；点集用 `payload.range`、网格用 `payload.extent` 取边界（两种 preset 的字段不同名，
  早期只读 `extent`，开 GPT 结果时抛 `undefined is not iterable` 导致页签空白——已修，并加
  `data-acc-draw-error` 兜底）；栅格按**设备像素**生成再用 `drawImage` 贴回（`putImageData`
  不吃 canvas 的 dpr 变换，2x 屏上会把图缩到左上角 1/4——2026-12-18 用户在 HiDPI 屏看到的
  就是这个，已修并加测试）；
- 主题只用 `--dsw-*`；文案 zh/en 双语；数据面只读 `/acc/api/results` 与
  `/acc/api/result/<id>/data`，不 iframe、不开端口、不内联脚本。

### 真机验收（DSH 0.3.0-rc.1 `0.3.0-rc.1-bb6cdc3`，web profile 7318 实例，Playwright，1440×900，zh-CN）

脚本：`runs/scratch/e2e-tab5.mjs`（持久化 / 会话隔离 / 全屏）、`probe-zoom.mjs`（缩放复位
像素 hash）、`shots-final.mjs`（截图）、`shots-gpt3.mjs`（GPT 屏斑）。

| 检查 | 断言 / 观察 | 结果 |
|---|---|---|
| 不自动打开 | 新会话 | `[data-sidebar-right-open]` 为 null，`[data-sidebar-right-guide-entry="acc"]` 存在（计数 1） |
| 点开 | 点卡片 | 页签出现（标题「加速器」），`[data-acc-pane]` 存在，`[data-acc-state]` = `ok`，入口卡片消失（1 → 0） |
| 刷新后仍在 | `page.reload()` | `{open:"true", tabs:["加速器","Ez slice, y = 1.25e-07 m"], state:"ok", canvas:[625,648]}` |
| 别的会话不受影响 | 切到另一条真实会话 | 该会话 `{open:null, tabs:[], pane:false}`，其布局里没有 `acc` 页签 |
| 切走再切回 | 回到原会话 | 页签与图仍在（`state: ok`），无需重新点卡片 |
| 缩放 / 复位 | 滚轮 +400 → 双击 | canvas 像素 hash `2404083107` → `3653205023` → `2404083107`（复位精确复原） |
| 平移 | 拖拽 60×30 px | hash 改变；双击后回到 `2404083107` |
| 悬停读数 | 指针在图上 | `x ≈ 0.636 µm · z ≈ 0.218 µm · Ez = 1.15e9 V/m` |
| 语义一致 | 读数行 | `field_min -2.49e10 / field_max 2.29e10 / cells 9220 / time_s 4.77e-16`，与 `acc_show` 返回一致 |
| 警告 | 警告盒 | `PLANE_SNAPPED: … nearest cell centre 1.25e-7 m (cell size 2.5e-7 m)` |
| 来源行 | 底部 | 「来源: WarpX field slice (demo plotfile) · v1 · sha256:f…」 |
| 多结果 | 结果下拉 | `r-2 · Screen spot at z = 0.5 m` / `r-1 · Ez slice, y = 1.25e-07 m`；切到 r-2 后 `state: ok`，5000 点散点 + 零轴虚线，读数 `valid_records 5000 / excluded 0 / screen_z_m 0.5` |
| 全屏 | 点右上角模式按钮 | canvas `625×648` → `1418×648`（`[data-sidebar-right-mode]` 是**下一个**模式，`fullscreen` = 现在停靠） |
| 主题 | `emulateMedia({colorScheme:'dark'})` | `body` `rgb(21,21,23)`，页签内文字/边框跟随 `--dsw-*`，无硬编码色 |
| 无报错 | `pageerror` | `[]` |
| HiDPI | `deviceScaleFactor: 2`（用户在 2x 屏上看到的"角落半张图"） | canvas `1250×1296`，场图铺满坐标框；缩放/复位 hash `325514968 → 3308914245 → 325514968`；`pageerror` `[]` |

截图：`runs/scratch/tab-live-light.png`（1440×900 全景，最有力的证据：右栏页签「加速器」+
完整 Ez 切片）、`tab-guide-entry.png`（「开始」页的可选卡片）、`tab-gpt.png`（GPT 屏斑）、
`tab-fullscreen.png`（全屏 1418 px）、`tab-pane-hover.png`、`tab-pane-dark.png`。

### 回归测试

- `tests/harness.mjs` `[8] web client placement`（现共 75 项）：manifest 的 sidebar-right 依赖
  边；两阶段注册；`kind === 'acc'`；带 guide 条目；`!openTab(`；canvas + wheel + dblclick；
  只读 `extent ?? range`；有 `data-acc-draw-error` 兜底；只用 `--dsw-*`；无绝对 URL / iframe /
  机器路径；双语词典。
- `tests/contract.mjs`（现共 27 项）：把旧的 session-panel 断言替换为"必须注册页签类型与
  页签体，且旧落点 `conversation.session.panel.section` 已消失"。
- `python tests/check_values.py`：PASS，`max |slice − raw plotfile| = 9.537e-07`。

### 由此更新的 HOST_SEAM_BLOCKER

1. **页签宽度归宿主**：停靠 ≈305 px（1440×900），插件只能自适应或借宿主全屏模式；
   固定宽视口仍需独立页 `/acc/view?id=…`。
2. **`dsh.client` 改 manifest 必须重启宿主**（`platform` / `inject` 在 boot 时读取）；只改
   `client.js` 刷新页面即可（boot URL 带 `rev=`）。
3. **同一会话只保留一个该类型页签**：入口卡片只在指南页出现，页签打开后即不可见；插件没有
   第二个入口，也不打算用 `openTab` 抢焦点。

## 实施记录（2026-12-16）

### 本地预验证（非验收，未经 DSH）

| 项 | 结果 | 证据 |
|---|---|---|
| 渲染器读真实 WarpX plotfile，Ez XZ 切片 | PASS | 96×96 cell，extent ±12 µm，Ez ∈ [−2.49e10, 2.29e10] V/m，time 4.77e-16 s，轴 x/z；与原始 `Cell_D_00000` 逐 cell 对比最大差 9.5e-7（仅 6 位小数舍入） |
| 渲染器读真实 GPT GDF screen | PASS | 5000/5000 有效、0 排除，x/y ∈ ±1489 µm，屏 z = 0.5 m，单位 µm；与 GPT 自带 `gdf2a` 的导出逐点对比最大差 4.9e-7 m（导出只存 4 位有效数字） |
| 授权/拒绝路径 | PASS | 绝对路径、未知来源、错版本、预设不匹配、错平面等 8 类均返回 typed error，结果无本机路径 |
| 交互视图页（缩放/平移/复位/悬停/色标/坐标轴） | PASS | headless Chromium 截图逐项核对 |
| 工具 → 结果登记 → 轮询 → 首帧 ok（假 ctx + 真 http） | PASS | `node tests/harness.mjs` |
| manifest/patch/client/viewer/locale 静态契约 | PASS | `node tests/contract.mjs`（22 项，含无绝对路径、无凭据） |

复跑：

```sh
node tests/harness.mjs      # 端到端，需要 .tools/envs/demo 渲染环境
node tests/contract.mjs     # 静态契约
node tests/serve.mjs 7311   # 起本地服务并预渲染两条结果，浏览器手看
.tools/envs/demo/bin/python tests/check_values.py   # 与原始 plotfile 逐 cell 对值
```

截图：`runs/scratch/view-r-1.png`（WarpX 切片）、`runs/scratch/view-r-2.png`（GPT 束斑），
悬停态见同名 `*-hover.png`。截图机器需装 CJK 字体（本仓 `NotoSansSC` 在 `.tools/fonts/`，
已复制到 `$HOME/.fonts/` 并 `fc-cache`），否则中文是方块；截图里 WarpX 切片上的斑点是
缩放摩尔纹，视图为逐 cell 最近邻着色（1:1 裁剪已确认，相邻单元相关系数 0.999）。

### 真实的宿主启动证据（不是假 ctx）

插件在**真 DSH 进程里能加载**这一条，已有两类证据：

| 证据 | 命令 / 观察 | 结论 |
|---|---|---|
| 无 web 服务的 profile 里插件激活 | `dsh --profile headless --permission-mode workspace-write --approval-policy never "noop"` | 修好后不再打印 `acc-frontend: pending (waiting for service: webServer)`，只剩缺 LLM key 的 `MISSING_CREDENTIAL` |
| 运行中的 web 服务已注册 `/acc` 路由 | `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3080/acc/api/results` → `401`；`/acc/nope` → `404`；`/acc/api` 与 `/acc/view` 亦 `401` | 宿主对未匹配路径答 404、对已注册但需鉴权的路由答 401（`packages/host/webserver/src/index.ts:428,639`），故 `/acc/api` 这个 prefix 路由确已挂上 |

第一行同时修正了一个真实缺陷：模块级 `export const inject` 数组是**必需**依赖，原先写
`inject = ['tools', 'webServer']` 会让**整个插件**（含 `acc_show`）在没有 HTTP 服务的 profile
里停在 pending。现改为 `inject = ['tools']` + `ctx.inject(['webServer'], …)` 注册页面与结果
API（依据 `dsh-doc` 的 `references/practices.md`：可选服务应放进 `inject` 或用
`ctx.inject([...], cb)`）。没有 web 服务时工具照样可用，只是结果里 `open:` 一行换成
`unavailable — this profile has no web server`。

仍未验证的是**调用**本身：本机没有 LLM key，web 端 `/acc/*` 需登录 token，两者都不在我手上。

### 与"默认技术路径"的实际偏差

- **没有用 ParaView 视口，也没有用 trame 组件。** `pvpython` 在本机 headless（EGL）下用
  `AMReXBoxLibGridReader → Slice → Surface` 只能渲染出黑线，`Surface With Edges` 才出面；
  `vtkAMReXBoxLibGridReader` 的 cell array **默认全部关闭**（必须 `UpdateInformation()` 后逐个
  `SetCellArrayStatus(name, 1)`），直接传 `Header` 会 segfault。故改为"同一 VTK reader 取数 →
  输出 JSON → 自写 canvas 页绘制"：切片数值与坐标语义同源，但**不是 ParaView 视口**。
- **完整视口现在就是右栏页签本身**，独立页 `/acc/view?id=…` 降为次入口（页签工具栏的
  「独立页 ↗」，同一份 `/acc/api/result/<id>/data`）。只有在需要"固定宽视口 / 并排两张"时
  才建议开独立页。
- WarpX 的 y = 0 不落在 cell 中心，切片吸附到 1.25e-7 m 并抛 `PLANE_SNAPPED` 警告，标题写实际值。
- GPT 样例的点分布是**规则点阵**（GPT 默认分层采样），不是随机高斯云；视图与文档如实标注。

### HOST_SEAM_BLOCKER（未证实项）

| 项 | 宿主版本 | 复现步骤 |
|---|---|---|
| **卸载**未演练：`dsh plugin --profile web remove @local/acc-frontend` 后 `acc_show` 是否消失、残留文件是否清干净 | DSH 0.3.0-rc.1（web profile） | 卸载后开新会话看工具表；装/卸过程只走 CLI，会话内没有 `plugin_manager` 工具 |
| **越权拒绝**只在测试里验过，真实会话里没逐个演练（绝对路径、未知来源、错版本、预设不匹配等 8 类） | 同上 | 在会话里让 Agent 用未授权 `sourceRef` 调 `acc_show`，确认返回 typed error 且无路径泄漏 |
| **进程退出后无残留**未逐项核对（结果为内存登记 + 临时目录） | 同上 | `dsh web` 退出后看临时目录与结果 API 是否清空 |
| ~~手写客户端 bundle 的卡片没渲染~~ **已解决（12-18）**：旧实现注册在 `conversation.composer.dock`，该落点在真机 DOM 里从不出现 | 同上 | 改为右侧栏页签类型后真机验证通过，见[12-18 落点变更](#2026-12-18交付形态改为右侧栏页签webui可选打开)；旧槽位原因仍未定位，但已不再使用 |
| ~~窄窗下面板降级为 overlay，需点「会话面板」按钮~~ **已消失（12-18）**：旧 session-panel 落点整体移除，页签的显隐由读者自己控制 | — | 现在只剩"页签宽度归宿主"这一项限制，见下方新表 |
| **改 `plugin/package.json` 的 `dsh.client` 必须重启宿主**（`platform`/`inject` boot 时读取）；`client.js` 带内容 rev，刷新页面即生效 | 同上 | 改 `dsh.client.inject` 后只刷新页面，页签不按新依赖加载；重启后生效 |
| **页签宽度归宿主**：停靠时右栏宽 ≈305 px（1440×900），插件只能自适应或借宿主全屏模式（同一按钮切 `push`/`fullscreen`，全屏 canvas 1418 px）；固定宽视口需独立页 | 同上 | 拖右栏边缘 / 点全屏按钮，读 `[data-acc-canvas]` 的 `clientWidth` |
| **入口只有「开始」页那一张卡片**：页签打开后卡片不再出现（实测计数 1 → 0），插件没有第二个入口 | 同上 | 打开页签后再看 `[data-sidebar-right-guide-entry="acc"]` |
| **模块源码更新的生效通道**：已启动的 web 进程不会拾取 `index.js` 的改动（无 server module HMR），实测只能靠改 profile patch 触发重载或重启；重载是否重新 `import` 而非复用旧模块对象，未在宿主源码核实（行为上已取得磁盘版本）。启动实例为何保持旧行为，未定位 | 同上 | 改 `plugin/index.js` 后不改 patch、不重启，再调 `acc_show`，观察是否仍按旧代码返回；对照 `GET /acc/api/self` 的 `moduleVersion` |
| 调用者身份只到"宿主注入的会话"层，无多用户隔离 | 同上 | 授权仅由来源白名单 + dataRoot 包含校验决定 |

插件安装步骤、配置与两条可复跑请求见 [`plugin/README.md`](../../plugin/README.md)；
面向用户的视图说明见 [`plugin/docs/DETAIL.md`](../../plugin/docs/DETAIL.md)。
