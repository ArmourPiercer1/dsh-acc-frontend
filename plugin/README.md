# acc-frontend 插件

一个 DSH 宿主插件，注册单个工具 `acc_show`：Agent 只传参数，插件把**已授权的**仿真来源
渲染成一张可交互的图，并在 DSH 里给你一个结果入口。两个预设：

| 预设 | 输入 | 视图 |
|---|---|---|
| `warpx_field_slice` | WarpX/AMReX plotfile 目录 | 常值坐标面上的场切片（默认 Ez、y 面），发散色标、轴刻度、悬停读数 |
| `gpt_screen_xy` | GPT `.gdf` 文件 | screen 横截面的 x–y 束斑，正交等比例、有效/排除计数、最近点读数 |

渲染器是 `render/render_source.py`（VTK 直接读 plotfile / easygdf 读 GDF），视图是自写的
canvas 页 `viewer/index.html`。**没有**在页面里开放任意文件、Python 或管线执行入口。

**状态**：已在真实 DSH 0.3.0-rc.1 上跑通——装进 `web` profile，真 Agent 在 headless 会话与
Web GUI 会话里各调 `acc_show` 两次，均返回 `ok`，结果页在带登录 token 的会话里打开（200）。
**2026-12-18 起主入口是 DSH 右侧栏里的一个页签类型**（`ctx.sidebarRightTabs` +
`sidebar.right.pane.tab`，kind `acc`）：读者在右侧栏「开始」页点「加速器结果视图」卡片
才打开，**不自动打开、不影响别的会话**，打开状态按会话记在布局里（刷新、切走再切回都在）。
真机 GUI 已端到端验证：右栏页签里是完整的交互视口（滚轮缩放、拖拽平移、双击复位、悬停
读数），不是缩略图。仍有未证实项（卸载、越权拒绝的真实演练），见文末
[HOST_SEAM_BLOCKER](#host_seam_blocker未证实项)。

## 安装

在 DSH 里加一个本地插件（二选一）：

1. **GUI**：Plugins → Add plugin，填本目录的绝对路径 `<repo>/plugin`。
2. **CLI**：在 profile 目录里装包，并把包名加进 `dsh.profile.bundles`（**两步都要**，bundle
   的 patch 层只有列进 bundles 才会应用）：

   ```sh
   dsh plugin --profile web add link:/abs/path/to/dsh-acc-frontend/plugin
   # 然后把 "@local/acc-frontend" 追加到 ~/.dsh/profiles/web/package.json 的
   # dsh.profile.bundles 数组末尾
   ```

**必须重启 DSH**：这个 profile 只在启动时应用插件变更（`restart-required`），装完不重启不会
出现 `acc_show`。重启后开**新会话**（工具表在会话启动时快照）。

安装是否生效可按顺序自查：profile 的 `node_modules/@local/acc-frontend` 指向本目录 →
`dsh --profile web --dump-config` 里出现 `id: acc-frontend` 那一层 → 重启后工具表里有
`acc_show` → `/acc/api/results` 返回 JSON 列表。

`/acc/api/self` 是只读的构建自查路由（这个进程跑的是哪份模块）。

确认生效：新开一个会话（工具在会话启动时快照），工具表应出现 `acc_show`；
`/acc/api/results` 应返回一个 JSON 列表。

**卸载**：Plugins 里移除该插件（或从 `dsh.profile.bundles` 删掉再从 profile 里
`pnpm remove @local/acc-frontend`），重启。插件不写宿主目录、不改宿主源码，注册的路由与
工具随插件卸载一起消失。

### 配置

`cordis.patch.yml`（安装时作为默认配置插入）：

```yaml
- insert:
    - id: acc-frontend
      name: '@local/acc-frontend'
      config:
        dataRoot: '.'                       # 授权根；所有来源必须解析到它下面
        sources:
          - id: warpx-output
            kind: warpx_plotfile
            version: v1
            path: runs/warpx-demo/diags/field000001
          - id: gpt-output
            kind: gpt_gdf
            version: v1
            path: samples/gpt-drift/demo.gdf
```

- `dataRoot` 按 profile 工作目录解析（相对路径）或绝对路径；插件对每个来源做
  `realpath` 包含校验，越界即 `SOURCE_NOT_AUTHORIZED`。
- 来源引用形如 `acc://<alias>/sources/<id>/v<version>`，`alias` 默认 `demo`（`rootAlias` 可改）。
  **工具不接受绝对路径**，传路径直接 `SOURCE_REF_INVALID`。
- 换数据：改 `sources[].path` 或加新条目（`id` 唯一，`kind` 决定可用预设），重启插件生效。
- `python` 可显式指定解释器；否则依次取 `DSH_ACC_PYTHON`、`<repo>/.tools/envs/demo/bin/python`。

## 交付形态：右侧栏的「加速器」页签

DSH 的右侧栏是一个可停靠、可浮层、可全屏的 tabbed dock。插件在它上面注册一个**页签类型**，
读者自己决定在不在这条会话里打开它：

| 位置 | 落点 | 怎么出现 |
|---|---|---|
| 右侧栏的「加速器」页签 | 类型：`ctx.sidebarRightTabs.register({ id: '@local/acc-frontend', kind: 'acc' })`；页签体：slot `sidebar.right.pane.tab`（`key: 'acc'`） | **不自动打开**：右栏「开始」页出现一张可选卡片（`[data-sidebar-right-guide-entry="acc"]`），点它才开页签；之后该会话的布局记住这个页签，刷新/切走再切回都还在 |
| 独立结果页（次入口，可选） | `/acc/view?id=r-N`（插件自己的 web 路由） | 页签工具栏的「独立页 ↗」，或直接访问 URL |

页签内容全部来自 `/acc/api/*`，与 Agent 拿到的是同一份登记结果：结果下拉（可切 r-1 / r-2）、
复位 / 刷新 / 独立页按钮、状态点（`就绪` / `渲染中` / `被拒绝`）、canvas 交互视口
（网格逐 cell 最近邻 + 发散/顺序色标 + 色标放在坐标轴下方的独立带里；点集散点 + 零轴虚线）、
悬停读数行、关键读数、警告盒、来源行（预设 · 来源 id · 版本 · sha 前 8 位）。失败时显示 typed
error code，绘制异常显示 `DRAW_FAILED` 而不是留白，都不回显本机路径；空态提示让 Agent 调
`acc_show`。

### 两阶段注册（宿主规则，不是插件选择）

1. `ctx.sidebarRightTabs.register({ id, kind, priority: 'extension', title, guide: [{ id, order,
   title, description }] })` —— 声明类型，并给出「开始」页上的那条可选入口。`title` 用
   `tab.title`（中文「加速器」，短到不被页签截断），`guide.description` 是一句话说明。
2. `ctx.slots.register({ name: 'sidebar.right.pane.tab', key: 'acc' })` —— 声明页签体。

`priority: 'extension'` 让它在同一 pane 里排在宿主自带的页面之后；`defaultSeed` 只在"全系统
只有一个 guide 条目"时把新 pane 默认设成该类型，而宿主自带文件/终端/浏览器三个条目，所以
**不会被自动占用**——这正是"可选打开"的机制保证（`tests/harness.mjs` 用 `!openTab(` 守住）。

布局按会话存在 `localStorage['dsh.sidebar-right.v1.<sessionId>']`，页签记录是
`{ kind: 'acc', contentId: 'sidebar://acc', title: '加速器' }`。每个会话一份，互不可见：
在 A 会话打开，B 会话的右栏不会多出这个页签。

### 主题与生效通道

- 只用宿主真实的设计 token：`--dsw-alias-label-primary/secondary`、
  `--dsw-alias-border-l2`、`--dsw-alias-link`、`--dsw-alias-state-{success,error,warn}-primary`、
  `--dsw-alias-state-warn-{label,secondary,tertiary}`。**前缀是 `--dsw-`**：`--dsh-*` 在 shell
  里不存在（`getPropertyValue` 返回空串），早先版本因此完全没跟随明暗主题。
- **改 `plugin/client.js` 不用重启 DSH**：boot manifest 里该 entry 的 URL 带内容 rev
  （`/plugins/??@local/acc-frontend/client.js&rev=…`），刷新页面即取到新内容。
- **改 `plugin/package.json` 的 `dsh.client` 必须重启 DSH**：`platform` / `inject` 在 boot
  时读取，改完不重启页签不会加载。
- 页签宽度由宿主给定：停靠时实测 **305 px**（1440×900 视口，canvas 625×648 物理像素），
  右栏全屏时 canvas 宽到 **1418 px**（右上角第一个按钮切换，`[data-sidebar-right-mode]` 的
  值是*下一个*模式——`fullscreen` 表示现在停靠）。停靠宽度下读数与来源行会被省略号截断，
  完整阅读请点全屏或独立页；页签本身不允许横向溢出。

## 两条能复跑的 Agent 请求

在已安装插件的 DSH 会话里，把下面两条原样发给 Agent（或直接调用工具）：

```json
{ "sourceRef": "acc://demo/sources/warpx-output/v1", "preset": "warpx_field_slice",
  "field": "Ez", "plane": "xz", "position": { "value": 0, "unit": "m" } }
```

```json
{ "sourceRef": "acc://demo/sources/gpt-output/v1", "preset": "gpt_screen_xy",
  "screenRef": "screen-01" }
```

`plane` 可写常值轴 `x|y|z`，也可写设计文档里的面名 `xz|xy|yz`（`xz` → 常值 y）。
`position` 可省略（默认 0 m），也可直接给数字（单位 m）。

返回：`state`（启动中 `accepted`，首帧可用 `ok`，拒绝或读取失败 `failed`）、`viewRef`
（`acc://views/r-N`）、`sourceRef` + `sourceVersion` + `sourceHash`、`title`、`readings`、
`warnings`、`error{code,message,hint?}`。GUI 里用结果入口（`/acc/view?id=r-N`）打开图。

拒绝类错误的 code：`SOURCE_REF_INVALID`、`SOURCE_NOT_AUTHORIZED`、`SOURCE_VERSION_UNKNOWN`、
`PRESET_SOURCE_MISMATCH`、`PRESET_NOT_SUPPORTED`、`PLANE_INVALID`、`FIELD_NOT_FOUND`、
`PLANE_OUT_OF_RANGE`、`SLICE_EMPTY`、`SCREEN_NOT_FOUND`、`SCREEN_AMBIGUOUS`、
`SCREEN_INCOMPLETE`、`SCREEN_EMPTY`、`READER_UNAVAILABLE`、`READER_FAILED`、`SOURCE_UNAVAILABLE`。
错误信息经过路径擦洗（`<path>`），不回显本机目录。

## 真实会话复跑（2026-12-17 的验收路径）

宿主需要有 LLM key，否则 `dsh` 会直接报 `MISSING_CREDENTIAL: llm-deepseek`。本机把
`~/.dsh/.credentials.yaml` 里 `refs` 的 `DEEPSEEK_API_KEY` 导出到启动环境即可（**不要把值
写进仓库或日志**）：

```sh
export DEEPSEEK_API_KEY=$(grep '^  DEEPSEEK_API_KEY:' ~/.dsh/.credentials.yaml | awk '{print $2}')
cd <本仓根目录>

# 1) 无 GUI：真 Agent 会话里调两次
dsh --profile headless --permission-mode workspace-write --approval-policy never \
  "调用 acc_show 两次：warpx_field_slice(Ez, plane=xz) 与 gpt_screen_xy(screen-01)，原样贴回返回内容"

# 2) 有 GUI：起一个 web 实例，日志里会打印带 token 的地址
dsh --profile web --port 7315 --no-open     # → http://127.0.0.1:7315/?token=…
```

带 token 的浏览器会话里先发同一请求，再打开 `/acc/view?id=r-1`。2026-12-17 的实况：
两次都 `ok`，`viewRef` 为 `acc://views/r-1`、`r-2`，结果页 200，悬停读数
`x ≈ 0.948 µm · z ≈ 0.707 µm · Ez = -3.35e9 V/m`。

一个只有真集成才会暴露的坑：工具返回值必须是**无损 JSON**（宿主会报
`value is not lossless JSON`）。记录里写了 `error: undefined` / `finishedAt: undefined`
就会中招，所以出口统一过 `lossless()`。

**改了 `index.js` 之后**：已经跑着的 web 进程不会拾取改动（DSH 的 server module HMR 默认
关闭）。两条路：

```sh
# 更快：改动 profile patch 层（哪怕只是加一条同 id 的 config 覆盖）触发重载，
# 之后结果 id 会从 r-1 重新计数 —— 这就是"插件被重新实例化"的信号。
# 更稳：重启 dsh web。
```

判定当前进程到底跑的是哪份模块：`GET /acc/api/self` 返回
`{module, version, routes, moduleDigest, moduleMtime}`；旧实例没有这条路由。
2026-12-18 就是靠它 + 加一条临时 config 覆盖重载，把"磁盘改好了但宿主没跑上"这个状态分离出来的。

## 依赖（本机实测版本）

| 组件 | 版本 | 用途 |
|---|---|---|
| DSH | 0.3.0-rc.1（web profile） | 宿主 |
| Node | ≥ 22 | 插件进程（只用内建模块，无 npm 依赖） |
| Python | 3.11.18 | 渲染器 |
| VTK | 9.7.1 | 读 AMReX plotfile、离屏渲染几何 |
| pywarpx / `warpx.3d` | 26.12 | 生成样例 plotfile |
| easygdf | 2.1.1 | 读 GPT GDF |
| GPT | 3.22（Windows） | 生成样例 GDF |
| Playwright + headless shell 1148 | 1.49.1 | 仅截图核对用，运行时不需要 |

除 Node 外都不是插件的依赖，只在**重新生成样例**或**渲染**时用。渲染进程由插件按
`config.python` 启动，`DISPLAY` 置空，走 VTK 的 EGL 离屏路径。

## 重新生成样例

样例都是合成仿真，可提交；`runs/` 与 `.tools/` 在 `.gitignore` 里，所以 plotfile 要自己生成。

```sh
# WarpX：生成 inputs，跑一次，产物在 runs/warpx-demo/diags/field000001
export HOME=$PWD/.home MAMBA_ROOT_PREFIX=$PWD/.tools/mamba XDG_CACHE_HOME=$PWD/.tools/cache
.tools/envs/demo/bin/python samples/warpx-slice/make_inputs.py
mkdir -p runs/warpx-demo && cp samples/warpx-slice/inputs runs/warpx-demo/
cd runs/warpx-demo && ../../.tools/envs/demo/bin/warpx.3d inputs
```

```sh
# GPT：调用 Windows 侧 gpt.exe，参数必须是 Windows 路径（wslpath -w 转换）
# <gpt-dir> = GPT 安装目录下的 bin；<win-tmp> = 任意 Windows 可写目录
cp samples/gpt-drift/demo.in "<win-tmp>/demo.in"   # 或直接写进 Windows 侧目录
"<gpt-dir>/gpt.exe" "$(wslpath -w <win-tmp>/demo.in)"
# 把生成的 demo.gdf 拷回 samples/gpt-drift/
```

样例的坐标与语义：WarpX 域 ±12 µm、96³ 单元、Ez 量级 ±2.4e10 V/m、时刻 4.77e-16 s；
GPT 屏在 z = 0.5 m、5000 粒子、x/y 范围 ±1489 µm（与 σ = 0.5 mm 的 3σ 一致）。

## 测试

```sh
node tests/harness.mjs    # 75 项：假 ctx + 真 http，工具调用 → 轮询 ok → payload、拒绝码、路由
node tests/contract.mjs   # 27 项：manifest/patch/client/viewer/locale 静态契约、无绝对路径/凭据
node tests/serve.mjs 7311 # 起一个本地服务并预渲染两条结果，浏览器打开打印出的 URL 手看
.tools/envs/demo/bin/python tests/check_values.py   # 绕开 VTK 直接读 plotfile 二进制，与切片逐 cell 对值
```

`tests/harness.mjs` 需要 demo 环境（渲染器）在默认位置；`tests/contract.mjs` 不需要。
两套都含 WebUI 落点的静态契约（`client.js` 必须两阶段注册页签类型与页签体、kind 是 `acc`、
带 guide 条目、不调 `openTab`、canvas 上有滚轮/双击/悬停、只用 `--dsw-*` token、无
`iframe`/绝对 URL/机器路径；manifest 必须声明 `dsh.client.platform === 'web'` 且在 `inject`
里声明 sidebar-right 包）。静态契约只证明接线；真正渲染见 `docs/design/70-delivery.md`
的 12-18 小节（真机 DOM 断言 + 像素 hash + 截图）。
`tests/check_values.py` 在没有 `runs/warpx-demo` 时打印 `SKIP` 并以 0 退出。

视图截图（辅助证据，不替代真实 DSH 会话）用 headless Chromium 拍：

```sh
node runs/scratch/shoot.mjs    # 需要 tests/serve.mjs 已在 7313 端口跑
```

截图机器的坑：镜像里没有 CJK 字体时中文全是方块。本仓把 `NotoSansSC-Regular.otf` 放在
`.tools/fonts/`（已被 gitignore），并复制到 `$HOME/.fonts/` 后 `fc-cache -f`；
`shoot.mjs` 里的 `HOME` 指到 `.home/`，所以换机器时要重做这一步。

数值核对（已做过一次，可复跑）：

- WarpX：插件切片与 `Level_0/Cell_D_00000` 原始 double 逐 cell 对比，最大差 `9.5e-7`
  （payload 只保留 6 位小数，属舍入）。
- GPT：插件点集与 GPT 自带 `gdf2a` 的 ASCII 导出逐点对比，最大差 `4.9e-7 m`（导出只存
  4 位有效数字）；记录数 5000 与导出行数一致。

## 已知限制

- **停靠宽度只有约 305 px**：页签在右栏停靠时图比较窄，图例与刻度仍在轴外自有带里，但读数
  行会被省略号截断。要宽视口点右上角全屏，或开独立页 `/acc/view?id=…`。
- 页签一次只画**一张**结果；有多张时顶部下拉切换（`r-N · title`），不是并排。第二次调用
  不会覆盖第一张，结果登记是 append。
- **没有用 ParaView 的代理层出图**：`pvpython` 里 `Slice + Surface` 在本机 headless 下只画出
  黑线（`Surface With Edges` 才有面），`vtkAMReXBoxLibGridReader` 必须显式
  `SetCellArrayStatus`（默认全关），直接喂 `Header` 会 segfault。因此视图改为「同一 VTK
  reader 取数 + 自写 canvas 绘制」，渲染语义未变（同一份切片数据），但**不是** ParaView 视口。
- WarpX 的 y = 0 落在两个 cell 之间，插件吸附到最近 cell 中心 1.25e-7 m 并发
  `PLANE_SNAPPED` 警告；图标题写的是实际值。
- GPT 样例的点分布是**规则点阵**（GPT 默认的分层采样），不是随机高斯云；视图如实显示，
  不要把点阵间隙读成物理结构。
- 截图里 WarpX 切片上的斑点是**图片缩放产生的摩尔纹**，不是数据噪声：视图是逐 cell
  最近邻着色的，1:1 裁剪可确认。数据本身光滑（相邻单元相关系数 0.999）。
- GDF 只有 screen 组会显示束斑；tout 快照、动量/相空间视图本轮不支持。
- 结果为内存登记 + 临时目录，进程退出即清理；`/acc/view` 只按 id 取，不做跨用户隔离
  （单机单用户场景）。

## 依赖声明（改这里之前先读）

`plugin/index.js` 里的 `export const inject = ['tools']` 是**必需**依赖清单：数组里每加一个
服务，插件在缺少该服务的 profile 里就完全不激活。`webServer` 因此**不在**里面——它通过
`ctx.inject(['webServer'], (webCtx) => …)` 按需取得，只影响 `/acc/view` 与 `/acc/api` 是否存
在。没有 Web 服务的 profile（如 `dsh --profile headless`）里 `acc_show` 依然可用，只是结果
里的 `open:` 行变成 `unavailable — this profile has no web server`。

早期版本写成 `inject = ['tools', 'webServer']`，后果是 headless profile 里整插件停在
`acc-frontend: pending (waiting for service: webServer)`、`acc_show` 完全没注册。复现命令：

```sh
dsh --profile headless --permission-mode workspace-write --approval-policy never "noop"
```

修好后这条命令不再打印 pending 警告。

## HOST_SEAM_BLOCKER（未证实项）

按 `docs/design/70-delivery.md` 的要求逐项列出，均附宿主版本与复现方式：

1. **插件安装/卸载入口未由本仓库验证**（DSH 0.3.0-rc.1）：当前会话的工具集里没有
   `plugin_manager`，无法在会话内安装；安装需要用户在 GUI 操作或 CLI 两步。装完后
   `acc_show` 是否出现、结果卡片是否渲染，需在那次真实会话里确认。
2. **页签宽度不由插件决定**：停靠时右栏宽度归宿主（1440×900 下实测 305 px），插件只能
   自适应或在宿主给的全屏模式里展开（同一按钮切 `push`/`fullscreen`，全屏时 canvas 1418 px）。
   想在更宽的固定视口里看，用独立页 `/acc/view?id=…`。复现：拖右栏边缘或点全屏按钮，
   观察 `[data-acc-canvas]` 的 `clientWidth`。
3. **`dsh.client` 的改动需要重启宿主**：`platform` / `inject` 在 boot 时读取；只改
   `client.js` 不必重启（URL 带内容 rev，刷新即生效）。复现：改 `package.json` 的
   `dsh.client.inject` 后不重启、只刷新页面，页签不会按新依赖加载。
4. **入口只在「开始」页出现一次**：页签打开后该 pane 显示的是页签体，指南页的卡片就不可见
   了（实测 `[data-sidebar-right-guide-entry="acc"]` 计数 1 → 0）。也就是说"再打开"等于
   "页签还在"，插件没有提供第二个入口；要并排两张结果请用页签内的下拉，或开两个独立页。
5. **调用者身份只到「宿主注入的会话」这一层**：插件不解析 payload 里的身份，授权完全由
   `sources` 白名单 + `dataRoot` 包含校验决定；多用户/多工作区隔离未实现。
