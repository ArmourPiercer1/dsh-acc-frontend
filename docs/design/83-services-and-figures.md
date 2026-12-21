# 83 展示与后处理服务、图片及图组

2026-12-21 · R6 契约 · **已实施**（模块、上限、测试与证据见 [84 实施记录](84-r6-implementation.md)） · [开发顺序](70-delivery.md) · [决策](decisions.md)

**目标场景**　研究者正在查看 GPT 束斑。Agent 在已授权的绘图环境中生成四张 PNG，一次发布成 2 × 2 图组。研究者在右栏看缩略图，展开核对原图。Agent 调整字体后交付第二版。研究者仍能回到第一版，原先的束斑也保留在当前会话中。

下面的名称和 JSON 用于约定插件内部行为。示例引用均为合成值，不代表 DSH 已提供相应 API。

## 1. 两条路径，共用一个结果列表

```text
已授权数据 → 适配器 → processor → 带单位的结果 → renderer → 原生视图 ─┐
                                                                    ├→ 结果列表
已授权绘图环境 → 已完成的 PNG → acc_publish → 单图 / 图组 → 图片查看器 ─┘
```

服务描述如何产生结果，成果记录某次交付的内容，视图状态记录用户当前怎么看。服务卸载不删除成果，缩放一张图也不创建新版本。

| 对象 | 最小约定 |
|---|---|
| Result | 不可变的输入或派生数据引用，含类型、内容版本、来源、物理约定、警告及生成服务版本。可以作为后续服务输入。 |
| View | 指向某个结果版本，记录展示服务版本与显示参数。缩放、平移、当前子图归客户端。 |
| Figure | 带标题的 PNG 成果，记录原图、缩略图、尺寸、摘要与来源。单图可直接发布。 |
| FigureGroup | 具名、有序、不可变的 Figure 版本列表与列数。子图按行排列，顺序与发布顺序一致。 |

沿用现有 `acc_show` 的 `viewRef`。列表区分原生视图、图片、图组和版本，展示可读标题与来源。发布成果跨重启保存。原生网格和点的跨重启缓存不在本次范围内，过期的原生引用不得指向另一张图。

## 2. 共用注册和调用契约

宿主侧维护唯一的服务目录。GUI 菜单、参数面板与 Agent 能力查询读取同一份描述。适配器处理文件读取，展示组件只关心结果类型和物理字段。

| 项 | 约定 |
|---|---|
| 身份 | `id`、`version`、`providerId`，精确版本唯一。描述只含可序列化数据。 |
| 发现 | `kind: processor / renderer`、标题、分类、输入类型、必要字段和单位约定、参数 schema、输出类型。处理服务可声明默认展示服务。 |
| 生命周期 | `register(descriptor, handler) → dispose`、`list(inputRef)`、`invoke(id, version, inputRef, params)`。handler 只由宿主侧可信提供方绑定。 |
| 执行 | 按实际授权和输入版本重新检查能力、参数及输出类型。processor 产生新 Result，renderer 返回 View。再次分析只检查输入能力，不按“是否派生”一律禁用。 |
| 界面 | renderer 进入「展示」，processor 进入「后处理」。两者按 schema 生成基础控件。已安装但缺输入的项目说明原因，未安装或仅规划的项目不占菜单。 |

**迁移示例**　下面的服务名为建议值。复用原有 Python 读取与投影实现，无需为拆分接口重复读取或复制全量数组。

| 兼容入口 | 输入能力 | processor | Result | renderer |
|---|---|---|---|---|
| `warpx_field_slice` | 可定位的场网格与分量 | `field.slice` | `grid` | `plot.heatmap` |
| `gpt_screen_xy` | 带坐标单位的穿屏记录 | `screen.xy` | `points` | `plot.scatter` |

旧预设作为兼容映射，保留现有参数、返回字段和失败语义。保留源格式检查，去掉“每类来源只能对应一个预设”的推断。展示用的已舍入坐标、显示抽样和静态图片都不能代替原始计算输入。

**动态服务对 Agent 可见**　建议增加固定入口 `acc_services(inputRef)` 和 `acc_invoke(serviceId, version, inputRef, params)`，映射到上表的 list 与 invoke。返回可用项、参数定义和不可用原因。新服务不要求热改宿主工具表。处理成功但缺少可用 renderer 时保留结果，明确标注“已生成，当前无法预览”。首版扩展可复用已有渲染类型，不下载执行前端代码。

例如对已授权的 `points` 结果查询展示能力，可返回如下描述。界面据此生成点径控件，工具调用也按同一范围校验。注册和注销只对可信提供方开放，Agent 只查询与调用。

```json
{
  "id": "plot.scatter",
  "version": "1.0.0",
  "providerId": "acc.builtin",
  "kind": "renderer",
  "title": "散点图",
  "category": "二维展示",
  "accepts": ["points"],
  "parameters": {
    "type": "object",
    "properties": {
      "pointSize": { "type": "number", "title": "点径 (px)", "minimum": 1, "maximum": 12, "default": 2 }
    },
    "additionalProperties": false
  },
  "output": "view"
}
```

**运行时注册与重启**

1. 内置服务在插件启动时注册。允许已安装且经批准的提供方在运行时注册或注销。目录变化后刷新菜单和查询结果。相同标识与版本冲突时拒绝覆盖。旧视图固定到原版本。
2. 持久保存启用范围、提供方标识、精确版本和声明式配置。重启时核对可用提供方与授权，再绑定实现。只保存配置和引用，不保存可执行函数、启动命令或常驻进程。
3. 注销后拒绝新调用，已开始的调用固定原版本并在发布前复核授权。缺失、撤权或版本不符时标为不可用，禁止自动换用最新版。显式停用的服务重启后仍停用。插件释放时清理挂载，不清空启用配置。
4. 测试用一个仅重命名合成表列的 processor 和一个复用已有绘图组件的 renderer 验证扩展性。它们仅用于测试，不作为新物理功能交付。

## 3. Agent 发布契约

Agent 自行在 DSH 允许的环境中编写和运行绘图脚本。插件只接收用户有权发布的已有成果。首版要求 PNG 单图和多图，后续再评估矢量图、PDF、视频与混合图组。

**单图**

```json
{
  "requestId": "demo-figure-01",
  "type": "image",
  "title": "出口屏束斑",
  "artifactRef": "artifact://demo/spot-v1.png",
  "sourceRefs": ["acc://demo/sources/gpt-output/v1"]
}
```

**图组**

```json
{
  "requestId": "demo-group-01",
  "type": "figure_group",
  "title": "电子枪出口 · Run 024",
  "layout": { "columns": 2 },
  "figures": [
    { "title": "轨迹", "artifactRef": "artifact://demo/traces.png" },
    { "title": "束斑", "artifactRef": "artifact://demo/spot-v1.png" },
    { "title": "水平相空间", "artifactRef": "artifact://demo/phase-x.png" },
    { "title": "能谱", "artifactRef": "artifact://demo/spectrum.png" }
  ]
}
```

**返回及修订**　首次成功返回 `state: ok`、稳定的 `publicationRef`、不可变 `versionRef`、可打开该版本的 `viewRef`、标题、子图数及警告。修订时带新 `requestId`、原 `publicationRef`、`expectedVersionRef` 和完整的新内容。只允许经授权的同类修订。基版不匹配返回 `VERSION_CONFLICT`。同名新图默认另建，不按标题覆盖。

单图必须有 `artifactRef`，图组必须有非空 `figures`，两者互斥。子图必须有标题和图片引用。建议列数为 1–4 的整数，省略时默认两列。组内同一图片可被复用，子图身份按版本内位置区分。来源引用可选，缺省时仍由宿主记录发布者、时间及图片内容摘要。

**发布过程**

1. 从宿主取得真实调用主体和工作区。校验发布权限、每份原图与可选来源的读取权限。拒绝自报身份、任意路径、外部网址、脚本和 HTML。成果引用的实际取得方式由宿主验证确定。没有可验证来源时标记“来源未核实”，不得编造运行或算法。
2. 设定并记录单图字节、解码尺寸、图组数量与总量上限。核验 PNG 内容并实际解码，拒绝损坏、超限或空图组。生成缩略图。保留原图并固定其内容版本，脚本再次写入同名文件不得改变旧图。
3. 按工作区、调用主体和请求号去重。相同请求重试返回原结果，同号不同内容返回冲突。图组所有成员就绪且授权仍有效后一次提交清单、来源和版本。任一失败均不发布半组，报告出错子图及原因，清理暂存，旧版仍可用。
4. 持久化清单和受控原图或等效的不可变宿主引用。结果列表、缩略图、原图和独立页逐次检查访问权限。重启后恢复历史版本。原图丢失或权限被撤销时给出相应状态，不降级读取同名其他文件。

## 4. 审图体验

- **右侧栏**。沿用宿主已有入口。窄栏以一张大图为主，标题显示来源、版本和组内位置，下方是按顺序排列的缩略图。首张可用结果可自动选中，此后只提示新结果。列表支持翻页，正在查看的旧图脱离最近八条后仍能保留。
- **全屏与独立页**。按声明列数展示图组，保持原图宽高比；不足一行时留空。单图可放大、平移、适应窗口、以原始像素查看，返回图组保留位置。两种入口共享呈现逻辑与版本引用。缩略图用于导航，放大时加载原图。
- **修订与来源**。以成果名聚合版本。用户查看 v1 时收到 v2，保持 v1、子图与缩放状态。允许手动切换历史版本。来源和警告按版本查看，缺少运行关联的图进入“未关联运行”。
- **按能力呈现**。原生图保留物理读数和适用参数。静态图只提供图片查看能力，字体、数据轴与曲线样式通过修改上游脚本重新发布。禁用无数据依据的读数和数值处理。切图时标题、版本和画面一起更新，禁止新标题配旧像素。

本轮不做快捷操作、跨图刷选、自动唤醒 Agent、完整分析 DAG、交互式图表脚本或新增物理诊断。原型中的占位菜单不进入正式界面。


## 5. 实现落点（2026-12-21）

- 目录与工具：`acc_services(inputRef?)`、`acc_invoke(serviceId, version, inputRef, params)`、`acc_publish(...)`；旧预设 `acc_show` 映射为 `field.slice@1.0.0 + plot.heatmap@1.0.0` 与 `screen.xy@1.0.0 + plot.scatter@1.0.0`。内置 renderer 的 `plot.scatter` 按上面的 JSON 示例提供 `pointSize`（1–12，默认 2）。
- 目录 handler 只在进程内由可信提供方绑定；`registerProvider` 需要配置批准。注销在调用结束前复核并阻止发布。显式停用按 `id@version` 持久化。
- 单图/图组发布使用 `artifact://<alias>/<relative png path>`，授权根为配置的 `artifactRoot`；`publicationRef`、`versionRef` 与 `viewRef` 的具体地址格式见 84 第 3 节。`artifactRef` 目前不是宿主管理的 file/artifact service 引用，调用者/工作区身份也未绑定到宿主公开接口，列为 `HOST_SEAM_BLOCKER`。
- 输入引用接受 `acc://<root>/sources/<id>/v<version>`（来源）与 `acc://results/res-<n>`（结果）；能力由来源 kind 或结果类型映射。没有可用 renderer 的 Result 以 `kind: result` 留在列表并标注预览不可用。
- HTTP：GET `/acc/api/results`（`limit`/`offset`）、`/acc/api/result/:id`（原生视图、发布版本与 Result）、`/acc/api/result/:id/data`（原生/Result 数据）、`/acc/api/services?inputRef=`、`/acc/api/assets/<pub>/v<ver>/<index>/{original|thumb}`；POST `/acc/api/invoke` 是单独的 handler 路由（宿主 resource 路由只答 GET/HEAD）；`/acc/view?id=` 可打开原生视图、发布版本和 Result 占位页。
- 共享呈现核心为 `plugin/web/core.js`，生成进 `client.js` 与 `viewer/index.html`；浏览器参数菜单、版本切换、图组列数/占位、缩略图导航、旧项固定与独立页重开均已落地。界面不显示未安装或仅规划的服务，也不把原型占位菜单带入正式界面。
- 上限数值、PNG 实际解码与缩略图（Pillow）、原子提交/清理、测试清单和真实 DSH 证据全部记录在 [84](84-r6-implementation.md)。未证实的宿主条件仍按第 1 节 `HOST_SEAM_BLOCKER` 处理，未以自报身份或任意路径替代。
