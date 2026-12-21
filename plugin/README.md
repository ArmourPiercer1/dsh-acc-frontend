# acc-frontend 插件（0.2.0 / R6）

一个 DSH 宿主插件：把**已授权的**加速器/电子光学结果变成可审查的专业视图，并把 Agent 生成的
PNG 单图与有序图组纳入同一结果区。当前提供四个工具：

| 工具 | 用途 |
|---|---|
| `acc_show` | 保留两条旧预设：`warpx_field_slice`（WarpX/AMReX plotfile 场切片）与 `gpt_screen_xy`（GPT GDF 屏斑）。内部映射到统一服务目录 |
| `acc_services` | 查询已安装的展示（renderer）/后处理（processor）服务、精确版本、输入能力、参数 schema 与当前调用的可用性/不可用原因 |
| `acc_invoke` | 按精确 `serviceId@version` 处理来源或结果；processor 产生 Result，renderer 产生 View 并保存展示参数 |
| `acc_publish` | 接收已授权环境生成的 PNG 单图或有序图组，真实解码、生成缩略图、不可变存储、幂等重试与版本修订 |

**查看入口**：DSH 右侧栏的「加速器」页签（读者从右栏「开始」页点卡片打开，不自动打开、按会话
记忆），以及独立页 `/acc/view?id=…`。两个入口共用 `web/workspace.js` + `web/workspace.css` 的 v6
风格三栏工作区：宽视口显示「来源→结果」数据树、最多 4 个画布子栏、右侧读数/属性/来源检视器；
窄栏折叠为当前结果下拉与下方检视器。可浏览原生视图、单图、图组与历史版本；子栏标题行提供
「展示 ▾」和「后处理…」，只列已安装服务并显示不可用原因，运行后生成带「派生」徽标的新
View/Result 并保留原结果。图组支持缩略图、列数网格（不足一行留空）、单图缩放/平移/适应窗口/
原始像素与版本切换；静态图片只读，不显示任何物理读数或数值处理。

完整设计条款见[服务与成果契约](../docs/design/83-services-and-figures.md)，本次实现、上限、测试与
真实宿主证据见[84 实施记录](../docs/design/84-r6-implementation.md)。未证实的宿主条件见文末
`HOST_SEAM_BLOCKER`。

**只想快速看界面**：打开 [`mock/r6/index.html`](../mock/r6/index.html) 或 [`mock/ui-v2/index.html`](../mock/ui-v2/index.html)（同一份单文件、合成数据、无外部资源）。正式右栏/独立页现已采用同一套 v6 三栏骨架，预览只是无后端的快速评审材料，不证明宿主集成；R6 之前的 v6 原型归档在 [`mock/ui-v2/index-v6.html`](../mock/ui-v2/index-v6.html)。

## 当前验证状态（2026-12-21）

- 本地：`tests/contract.mjs` 54 项、`tests/harness.mjs` 76 项、`tests/r6-backend.mjs` 177 项通过；
  `tests/check_values.py` 切片逐 cell 数值核对通过；`build-web.mjs --check` 通过。
- 本地浏览器（真实插件路由）：独立页正式工作区流程 31 项通过，覆盖数据树、子栏、展示菜单与不可用
  原因、场切片后处理生成派生视图并自动选中、散点参数应用、图组网格/单图、版本切换保留缩放、
  静态图只读、添加/关闭子栏、主题、刷新、窄屏结果下拉与菜单边界；假宿主右栏的 React 挂载在
  compact/wide 两种宽度下冒烟通过。脚本在忽略目录 `runs/scratch/prod-viewer-flow.mjs`、
  `runs/scratch/prod-host-test.mjs`。
- 打包与 GitHub 直装（2026-12-22）：全新隔离 `DSH_HOME` 中执行
  `dsh plugin --profile web add github:ArmourPiercer1/dsh-acc-frontend` 成功，profile 写入
  `dependencies["dsh-acc-frontend"] = "github:ArmourPiercer1/dsh-acc-frontend"` 且
  `dsh.profile.bundles` 自动追加 `dsh-acc-frontend`；安装不需要 `allowBuilds`，`--dump-config` 显示
  `acc-frontend` 层与内置 GPT 示例源。由安装在 profile 中的根包启动 DSH Web：`/acc/api/self` 返回
  `version: "2026-12-21.1"`、`webServed: true`、`storeAvailable: true`；用已安装包后端写入一张
  合成 PNG 发布记录后，`/acc/view?id=pub-1-v1` 正常挂载图片查看，真机右侧栏「加速器」页签加载根包
  客户端 bundle 并显示同一结果，无 pageerror。`npm pack --dry-run` 与 tarball 隔离安装同样通过；
  清单含运行时、locale/icon/detail、GPT 示例源，不含 `__pycache__` 或本机路径/凭据。
- 真实 DSH Web：本地构建 `0.3.0-rc.4-9e7a095`（web profile，隔离可写 `DSH_HOME`，端口 7321）。
  正式 v6 工作区复验：右栏页签挂载、窄栏结果下拉、全屏三栏与数据树、图组网格、添加/关闭子栏、
  刷新重开、独立页三栏均通过；当前真机示例库为 4 项已发布成果。原生显示/后处理与参数应用已在
  本地浏览器用真实插件路由验证，未在真机重新触发 Agent 生成原生视图。历史 R6 后端验证
  （`acc_services`、`acc_invoke`、`acc_publish`、未登录 401）仍通过，审计细节和截图名见 84 第 5 节。
- 第一次真机启动发现并修复：`index.js` 必须导出 `name` 与 `inject = ['tools']`（否则真实宿主报
  `cannot get property "tools" without inject`）；POST `/acc/api/invoke` 必须是单独的 handler 路由
  （DSH `resource` 路由只答 GET/HEAD）。`tests/contract.mjs` 增加了对应静态回归检查。

## 安装

### GitHub 直装（产品入口）

根包 `dsh-acc-frontend` 是可直接安装的 DSH bundle，已包含构建好的 `client.js` 与独立页，没有
`prepare`/构建脚本，不需要处理 pnpm 的 `allowBuilds`：

```sh
dsh plugin --profile web add github:ArmourPiercer1/dsh-acc-frontend
```

`dsh plugin` 会把依赖写入 profile 并自动把 `dsh-acc-frontend` 追加到 `dsh.profile.bundles`。
必须重启 DSH（或让宿主重载 profile patch 层）。重启后新开会话检查工具表应出现 `acc_show`、
`acc_services`、`acc_invoke`、`acc_publish`，`GET /acc/api/self` 应返回 `version: "2026-12-21.1"`
和 `storeAvailable: true`。工具表在会话启动时快照。需要 Node `>=22` 与 DSH `^0.3.0-rc.1`。
GitHub 仓库若需认证，由安装该 DSH 的环境提供 Git 凭据；需要可复现部署时可锁定提交：
`github:ArmourPiercer1/dsh-acc-frontend#<commit>`。

根包自带合成 GPT/GDF 示例源（`acc://demo/sources/gpt-output/v1`，数据根默认为安装包根），
打开右侧栏「加速器」或在独立页 `/acc/view?id=…` 查看；真实数据、WarpX 来源和可写持久目录
在 profile 的 `cordis.patch.yml` 里覆盖 `id: acc-frontend` 的配置（见下）。

### 本地开发安装

1. **GUI**：Plugins → Add plugin，填本目录的 `<repo>/plugin`。
2. **CLI**：`dsh plugin --profile web add link:<repo>/plugin`（本地包名为
   `@local/acc-frontend`，与根产品包共用工作区与后端实现，仅客户端 bundle id 不同）。

## 配置

GitHub 安装包的 `cordis.patch.yml` 默认配置：

```yaml
- insert:
    - id: acc-frontend
      name: 'dsh-acc-frontend'
      config:
        rootAlias: demo
        sources:
          - id: gpt-output
            kind: gpt_gdf
            version: '1'
            path: samples/gpt-drift/demo.gdf
            label: GPT screen spot (demo GDF)
```

本地 `plugin/` 包的 `cordis.patch.yml` 仍带仓库演示用 WarpX 来源
（`runs/warpx-demo/diags/field000001`）。安装到其他 DSH 后，在自己的
`$DSH_HOME/profiles/web/cordis.patch.yml` 中按 `id: acc-frontend` 覆盖配置即可加入自己的来源、
数据根和 Python 解释器：

```yaml
- id: acc-frontend
  config:
    dataRoot: /path/to/your/data-root
    stateDir: /path/to/writable/acc-state
    sources:
      - id: my-warpx
        kind: warpx_plotfile
        version: '1'
        path: runs/my-case/diags/field000001
        label: My WarpX field
      - id: gpt-output
        kind: gpt_gdf
        version: '1'
        path: samples/gpt-drift/demo.gdf
        label: GPT screen spot (demo GDF)
```

可选配置：

| 字段 | 默认 | 说明 |
|---|---|---|
| `rootAlias` | `demo` | 逻辑引用前缀；来源必须是 `acc://<rootAlias>/sources/<id>/v<version>` |
| `dataRoot` | 相对包根（即 `.`） | 授权数据根；所有来源 `realpath` 后必须在其内部 |
| `artifactRoot` | `runs/acc-artifacts` | `acc_publish` 的 `artifact://<artifactAlias>/<rel>` 授权根（相对 `dataRoot` 或绝对路径） |
| `artifactAlias` | 等于 `rootAlias` | `artifact://` 的逻辑根名 |
| `stateDir` | 相对 `dataRoot` 的 `runs/acc-state` | 插件自有持久目录：`state.json`、`catalog.json`、`blobs/`；部署时建议指向可写目录 |
| `python` | `DSH_ACC_PYTHON`，否则包内 `.tools/envs/demo/bin/python`（存在时），否则 `python3` | 渲染器与 PNG 校验/缩略图所用解释器；需 VTK、easygdf、Pillow |
| `approvedProviders` | `['acc.builtin']` | 允许在运行时绑定服务的提供方 id；测试提供方 `test.provider` 只在测试配置中出现 |
| `services.disabled` | 无 | 启动时禁用的精确 `id@version` 列表；运行时停用同样以 `disabledServices` 写入 `state.json` |
| `limits` | 见 84 第 3 节 | 图片字节/尺寸/像素、图组数量与总量、列数等上限可覆盖 |

来源引用与 artifact 引用均由配置授权根解析，**工具不接受文件路径、外部 URL 或自报身份**。解析
执行 `realpath` 包含校验并拒绝符号链接逃逸；失败为带 code 的脱敏错误（不含本机路径）。安装包
不会把其他 DSH 的数据目录或凭据打进包内；`.tools` 演示 Python 环境不属于发布包，安装在新的
机器上时请提供满足上表依赖的 `python`/`DSH_ACC_PYTHON`。

## 工具参考

### `acc_show`（兼容）

```json
{ "sourceRef": "acc://demo/sources/warpx-output/v1", "preset": "warpx_field_slice",
  "field": "Ez", "plane": "xz", "position": { "value": 0, "unit": "m" } }
```

```json
{ "sourceRef": "acc://demo/sources/gpt-output/v1", "preset": "gpt_screen_xy",
  "screenRef": "screen-01" }
```

返回沿用旧字段：`id`、`state`（`accepted` → `ok` / `failed`）、`viewRef`、`title`、`sourceRef`、
`sourceVersion`、`sourceHash`、`sourceLabel`、`preset`、`dataModel`、`readings`、`warnings`、`error`、
`createdAt`、`finishedAt`，并补充 `resultRef`、`resultType`、`processor`、`renderer`、
`rendererParams`。首帧宽限 1.5 s；失败或拒绝也生成带 typed error 的旧式记录。拒绝码保持旧集合
（`SOURCE_REF_INVALID`、`SOURCE_NOT_AUTHORIZED`、`SOURCE_VERSION_UNKNOWN`、`PRESET_SOURCE_MISMATCH`、
`PRESET_NOT_SUPPORTED`、`PLANE_INVALID`、`FIELD_INVALID`、`POSITION_INVALID`、`SCREEN_NOT_FOUND` 等）。

### `acc_services`

参数：`{ inputRef?: string }`。省略 `inputRef` 时列出所有已安装服务，每项 `available:false,
reason:"INPUT_REQUIRED"`；提供 `inputRef` 为来源引用（`acc://<root>/sources/<id>/v<version>`）或
结果引用（`acc://results/res-<n>`）时返回：

```json
{ "ok": true, "state": "ok", "inputRef": "acc://results/res-1",
  "input": { "kind": "result", "capabilities": ["points"], "label": "…" },
  "services": [
    { "id": "plot.scatter", "version": "1.0.0", "providerId": "acc.builtin", "kind": "renderer",
      "title": "散点图", "category": "二维展示", "accepts": ["points"], "output": "view",
      "parameters": { "type": "object", "additionalProperties": false, "properties": { "pointSize": { "type": "number", "title": "点径 (px)", "minimum": 1, "maximum": 12, "default": 2 } } },
      "enabled": true, "available": true },
    { "id": "plot.heatmap", "version": "1.0.0", "providerId": "acc.builtin", "kind": "renderer", "title": "场切片热力图", "accepts": ["grid"], "output": "view", "parameters": { "type": "object", "additionalProperties": false, "properties": {} }, "enabled": true, "available": false, "reason": "CAPABILITY_MISMATCH", "reasonMessage": "Accepts grid; the supplied input provides points." }
  ] }
```

enabled=false 的服务显示 `SERVICE_DISABLED`；未安装或仅规划项目不出现在列表；handler 从不暴露。
内置目录：`field.slice@1.0.0`（`field.grid → grid`，参数 `field/plane/position`，默认 renderer
`plot.heatmap@1.0.0`）、`screen.xy@1.0.0`（`screen.records → points`，参数 `screenRef`，默认 renderer
`plot.scatter@1.0.0`）、`plot.heatmap@1.0.0`、`plot.scatter@1.0.0`（`pointSize` 1–12，默认 2）。

### `acc_invoke`

参数：`{ serviceId, version, inputRef, params?: object }`（`serviceId`、`version`、`inputRef` 必填）。
- processor 成功：`ok:true, state:"ok", kind:"processor"`，含 `service`、`resultRef`、`resultId`、
  `resultType`、`title`、`readings`、`warnings`、`preview`。声明默认 renderer 且可用时自动生成 View
  并返回 `viewRef`/`viewId`；没有可用 renderer 时保留 Result，`preview:"unavailable"` 并带
  `previewError`，Result 在列表中以 `kind:"result"` 显示“已生成，当前无法预览”。
- renderer 成功：`ok:true, kind:"renderer"`，输入必须是一个 Result，返回新的 `viewRef`/`viewId`，
  `params` 保存于 View；已有 View 不被改写。
- 失败返回 `{ ok:false, state:"failed", error:{code,message,hint?} }`：`SERVICE_NOT_FOUND`、
  `SERVICE_VERSION_UNAVAILABLE`、`SERVICE_DISABLED`、`CAPABILITY_MISMATCH`、`PARAMS_INVALID`、
  `INPUT_REF_INVALID`、`RESULT_NOT_FOUND`、`RESULT_NOT_READY`、`INPUT_REVOKED`、`SERVICE_REVOKED`、
  `SERVICE_OUTPUT_INVALID`、`SERVICE_FAILED` 等。

### `acc_publish`

参数（`requestId`、`type`、`title` 必填）：

```json
{ "requestId": "demo-figure-01", "type": "image", "title": "出口屏束斑",
  "artifactRef": "artifact://demo/spot-v1.png", "sourceRefs": ["acc://demo/sources/gpt-output/v1"] }
```

```json
{ "requestId": "demo-group-01", "type": "figure_group", "title": "电子枪出口 · Run 024",
  "layout": { "columns": 2 }, "sourceRefs": [],
  "figures": [
    { "title": "轨迹", "artifactRef": "artifact://demo/traces.png" },
    { "title": "束斑", "artifactRef": "artifact://demo/spot-v1.png" },
    { "title": "水平相空间", "artifactRef": "artifact://demo/phase-x.png" },
    { "title": "能谱", "artifactRef": "artifact://demo/spectrum.png" }
  ] }
```

- 成功：`state:"ok"`，稳定 `publicationRef`（`acc://publications/pub-<n>`）、不可变
  `versionRef`（`…/v<m>`）、`viewRef`（`acc://views/pub-<n>-v<m>`）、标题、`figureCount`、`columns`、
  `sourceRefs`、`warnings`、`version`、`latestVersion`。相同 `requestId` 重试返回原结果并带
  `deduplicated:true`；同号不同内容返回 `REQUEST_CONFLICT`。
- 修订：带**新** `requestId`、`publicationRef`、`expectedVersionRef` 与完整新内容；同类（`image` 只能
  修订 `image`，`figure_group` 只能修订 `figure_group`）；基版不是最新返回 `VERSION_CONFLICT`。
  同名图片用新 `requestId` 会新建 publication，不覆盖。
- 单图只收 `artifactRef`；图组只收非空 `figures`（最多 16）且可带 `layout.columns`（1–4，默认 2）。
  上限：16 MiB/图、单边 8192 px、33,554,432 像素、图组 64 MiB、来源引用 16、标题 200、子图标题 160、
  `requestId` 128。PNG 实际解码（Pillow `verify`+`load`）失败、损坏/超限/空图组/逃逸引用/HTML/URL
  都拒绝；失败图组报告出错子图序号与标题，不提交半组，不新增 blob。
- 无 `sourceRefs` 时条目/警告标“未关联运行”；静态版本无物理读数。原图与缩略图存入受控 blob；
  源文件后续改变不影响已发布版本；blob 丢失时条目 `state:"unavailable"`、`error.code:"ASSET_MISSING"`，
  资产接口返回 410，不降级读同名文件。

`artifactRef` 目前由插件配置的 `artifactRoot` 解析，不是宿主 artifact/file service 引用；调用者/
工作区隔离尚未绑定宿主身份，见 `HOST_SEAM_BLOCKER`。

## HTTP 路由（均按宿主默认鉴权；本插件未设置匿名）

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/acc/api/self` | 实际加载的模块版本、路由、服务、上限与 store 状态 |
| GET | `/acc/api/results?limit=&offset=` | 统一成果列表：`native_view`、`result`、`image`、`figure_group`，含版本、缩略图与原图 URL、`nextOffset` |
| GET | `/acc/api/result/:id` | 原生视图 / 发布版本 / Result 详情 |
| GET | `/acc/api/result/:id/data` | 原生视图或 Result 的渲染 payload（发布版本返回 404 `NOT_A_NATIVE_VIEW`） |
| GET | `/acc/api/services?inputRef=` | 服务目录与可用性（无效 inputRef 为 400） |
| POST | `/acc/api/invoke` | GUI 的展示/后处理参数应用，JSON body 同 `acc_invoke`；是独立 exact handler 路由 |
| GET | `/acc/api/assets/:pubId/v<version>/:index/(original\|thumb)` | 受控原图/缩略图 PNG，`no-store` |
| GET | `/acc/view?id=<id>` | 独立查看页；可为原生 View id（`r-N`）、发布版本 id（`pub-N-vM`）或 Result id（`res-N`） |

## 测试

```sh
node tests/contract.mjs      # 54 项：本地/产品根包 manifest、patch、生成物同步、静态契约与无绝对路径/凭据
node tests/harness.mjs       # 76 项：假 ctx + 真 HTTP，旧预设、拒绝码、页面、无 web 注册、右栏契约
node tests/r6-backend.mjs    # 177 项：服务生命周期、测试提供方、发布/幂等/修订/图组/原子失败/重启/HTTP
node plugin/build-web.mjs --check
.tools/envs/demo/bin/python tests/check_values.py   # 渲染器与原始 plotfile 逐 cell 核对
```

`tests/harness.mjs` 与 `tests/r6-backend.mjs` 需要示例环境 `.tools/envs/demo/bin/python`（VTK、
easygdf、Pillow）；测试只使用合成 PNG/plotfile/GDF。`tests/harness.mjs` 使用独立临时 `stateDir`，
不读取部署的 `runs/acc-state`。本地浏览器冒烟脚本在忽略目录 `runs/scratch/r6-ui-test.mjs`，使用真实
插件路由 + 假 DSH shell（React bundle 由本机 DSH 依赖临时打包），结果为 61 项通过；它不是仓库依赖，
也不证明真实宿主安装。

### 依赖（当前实现实测）

| 组件 | 本机版本 | 用途 |
|---|---|---|
| DSH | 本地构建 `0.3.0-rc.4-9e7a095`（本轮真机）；0.3.0-rc.1 为历史验证版本 | 宿主 |
| Node | 26.15.0（engines `>=22`） | 插件进程，只用内建模块 |
| Python | 示例环境 `.tools/envs/demo/bin/python` | 渲染器、Pillow 图像校验与缩略图 |
| VTK | 9.7.1 | 读 WarpX plotfile |
| easygdf | 2.1.1 | 读 GPT GDF |
| Pillow | 13.0.0 | PNG 实际解码与缩略图 |
| WarpX / GPT | 历史样例生成器；本轮不重跑 | 生成合成样例 |

## 已知限制

- **单用户/单配置范围**：`dataRoot`、`rootAlias`、`artifactRoot`、`stateDir` 来自插件配置；没有多
  工作区、多调用者隔离，也没有宿主管理的成果引用或存储服务。`publisherId` 在无可信上下文时记为
  `owner`，绝不由工具参数决定。
- **提供方注册**：动态注销、拒绝覆盖、停用持久化通过进程内 `registerProvider` 与测试提供方验证；
  跨插件提供方接入尚未接宿主公开 seam。旧视图缓存已生成的 payload，提供方消失仍可查看旧图，但
  不能重新调用。
- **重启边界**：已发布版本、blob、停用配置与计数器持久化；原生视图/Result 是进程内 Map，重启后
  不会复活（旧原生 id 不会指向新结果，新结果使用持久计数器继续编号）。
- **权限撤销**：宿主路由默认鉴权已实测未登录 401；发布后内容已复制入受控 blob，源 artifact 后续
  改变/删除不影响图；但按调用者/工作区逐次撤权与宿主所有权核验尚未在有第二主体的真实环境验证。
- **资产缺失**：已测 `ASSET_MISSING` 与 410；未在真实宿主演练存储损坏后的恢复或迁移。
- **页签宽度/全屏与根因**：右栏停靠宽度归宿主（约 305 px），全屏/独立页用宽布局（≥680 px）；只有
  一个右栏「开始」页入口卡片；模板生成物需构建、生成物改了 `client.js` 只刷新页面即可，`package.json`
  的 `dsh.client` 改动需重启宿主。
- **物理范围**：仍是两条合成样例（WarpX plotfile 切片、GPT GDF screen 点集），不新增物理后处理算法、
  脚本执行器、三维重构、快捷交互或完整分析 DAG；原型占位菜单不进入正式 UI。

## HOST_SEAM_BLOCKER（未证实项）

当前未证实项以 [84 实施记录第 6 节](../docs/design/84-r6-implementation.md) 为准：

1. 调用者/工作区身份与列表、原图、独立页的跨主体隔离（本轮只有单用户配置 + 未登录 401 实测）。
2. 宿主管理的 Agent 成果/PNG 引用与所有权核验（当前为插件配置的 `artifactRoot` + 包含校验）。
3. 跨插件提供方在真实宿主注册/注销/重启绑定与停用持久化（当前为进程内测试）。
4. 宿主存储 seam、多进程并发写边界、原图逐次读取的撤权/丢失演练、卸载与旧版宿主回归。

历史（2026-12-17/18，DSH 0.3.0-rc.1）的页签落点、HiDPI、提示等实施记录已在
[70 交付计划](../docs/design/70-delivery.md)保留；旧版 `runs/`、`.tools/` 不在版本库中。
