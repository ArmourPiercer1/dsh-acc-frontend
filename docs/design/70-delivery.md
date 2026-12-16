# 70 开发交接 · ParaView 最小演示

2026-12-16 · [决策 R5](decisions.md) · **状态为实施计划，三项均未运行。**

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
- 优先挂到 DSH 公开 Web 入口。若不支持内嵌，使用 DSH 公开结果入口打开同一受授权的本地交互页，并明确记录“独立页，未内嵌”。仅返回 PNG、仅在 ParaView 手动打开文件或只跑通独立脚本，都不能通过端到端验收。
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
| DSH-01 | 真实安装与卸载、Agent 调用、交互查看、越权拒绝、无残留 | NOT_RUN |
| WARPX-01 | 真实 WarpX 输出可视，已注明格式，方向和场值核对通过 | NOT_RUN |
| GPT-01 | GPT 产出的 GDF 通过适配器展示，采样语义、数量及坐标核对通过，首图可返回 | NOT_RUN |

状态使用 `PASS`、`FAIL`、`NOT_RUN`、`ENV_BLOCK`。目前没有已验证的宿主版本或可运行插件。三个任务完成后先演示，再决定[更多视图和前端设计](30-workspace-and-ui.md)。CST、完整轨迹、几何、动画、持久化和分析工具均不阻塞本次交付。
