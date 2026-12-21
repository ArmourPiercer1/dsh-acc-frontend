# dsh-acc-frontend

面向 DSH 的加速器与电子光学仿真结果展示区，当前插件版本 `0.2.0`。实现位于 [`plugin/`](plugin/README.md)：

- `acc_show`：保留两条兼容预设 `warpx_field_slice`（WarpX plotfile 场切片）与 `gpt_screen_xy`（GPT GDF 屏斑）。
- `acc_services` / `acc_invoke`：展示与后处理共用的运行时服务目录，按精确 `id@version` 查询、按 schema 参数调用；旧预设映射到同一目录。
- `acc_publish`：接收已授权环境生成的 PNG 单图与有序图组，真实解码、生成缩略图、不可变存储、幂等重试与版本修订。
- 看图仍主用 **DSH 右侧栏「加速器」页签**（读者点开，按会话记忆），另有独立页 `/acc/view?id=…`。右栏与独立页共用 v6 风格三栏工作区：数据树、最多 4 个画布子栏、读数/属性/来源检视器；支持展示/后处理服务菜单、图组、缩略图、版本切换与原始像素查看，窄栏折叠为结果下拉。

**R6 已实现**，本地自动化与真实 DSH Web（本地构建 `0.3.0-rc.4-9e7a095`，web profile）验收记录见[服务与成果实施记录](docs/design/84-r6-implementation.md)与[交付计划](docs/design/70-delivery.md)。仍有多项 `HOST_SEAM_BLOCKER`（跨调用者/工作区隔离、宿主管理的成果引用、跨插件提供方、卸载演练等）未证实，见实施记录第 6 节。本仓库只使用合成材料。

## 安装（GitHub 直装）

仓库根目录是可直接安装的 DSH bundle `dsh-acc-frontend`，包含预构建的 `client.js`、独立查看页和
合成 GPT/GDF 示例源，没有 `prepare` 或构建脚本，因此不需要配置 pnpm `allowBuilds`：

```sh
dsh plugin --profile web add github:ArmourPiercer1/dsh-acc-frontend
```

`dsh plugin` 自动把该 bundle 加入 profile 并写入依赖；重启 DSH（或让宿主重载 profile patch 层）
后，在新会话工具表应看到 `acc_show`、`acc_services`、`acc_invoke`、`acc_publish`。要求 Node
`>=22` 与 DSH `^0.3.0-rc.1`。真实数据来源、可写 `stateDir` 与 Python 解释器（需要 VTK、
easygdf、Pillow；默认回退 `python3`）在 profile 的 `cordis.patch.yml` 中按 `id: acc-frontend`
覆盖；字段说明见 [plugin/README.md](plugin/README.md#配置)。

开发时仍可直接链接本地 `plugin/` 包：`dsh plugin --profile web add link:<repo>/plugin`（包名
`@local/acc-frontend`）。产品根包与本地包共享同一后端和 v6 工作区实现。

## 开发端从这里开始

先读[开发顺序与验收脚本](docs/design/70-delivery.md)，再看[服务注册与图片发布契约](docs/design/83-services-and-figures.md)与[实施记录](docs/design/84-r6-implementation.md)。

- 修改前端源 `plugin/web/*` 后运行 `node plugin/build-web.mjs`；`node plugin/build-web.mjs --check` 验证 `client.js` 和 `viewer/index.html` 与源同步。
- 本地验证：`node tests/contract.mjs`、`node tests/harness.mjs`、`node tests/r6-backend.mjs`（后二者需要示例 Python 环境的 VTK/easygdf/Pillow）。当前通过项数分别为 54、76、177。
- 真实宿主验证步骤、版本与限制见实施记录第 5-6 节；不要把本地 harness/截图当作多工作区或宿主隔离证据。

本次只把已评审的 v6 风格工作区接入正式入口；不新增物理后处理算法、脚本执行器或三维重构。下方为较长期的产品方向。

## 快捷视觉预览

只看看 R6 界面、不启动 DSH/后端时，可打开 [`mock/r6/index.html`](mock/r6/index.html)（同一份也放在 [`mock/ui-v2/index.html`](mock/ui-v2/index.html)，右侧栏若仍指向该路径可直接看到新预览）：单文件、内联合成数据、无外部资源，沿用 v6 评审原型的三栏骨架——左侧「来源 → 结果」数据树、中央画布子栏、右侧读数/属性/来源与版本检视器；窄栏/停靠模式自动折叠为结果下拉 + 下方检视器。它支持结果选择、子栏「展示 ▾」菜单（已安装 renderer 与能力不匹配原因）、「后处理…」弹窗（参数校验、生成带「派生」徽标的新 Result 并保留原结果）、2×2 图组与版本切换（保留子图与缩放），以及静态图只读说明。`Synthetic table` 用于演示没有默认 renderer 的 Result 如何先选展示或运行重命名列后处理。正式右栏/独立页现已采用同一套三栏骨架，预览只用于快速评审和截图，不证明宿主集成；R6 之前的 v6 评审原型保留在 [`mock/ui-v2/index-v6.html`](mock/ui-v2/index-v6.html)。

## 产品方向

Agent 在仿真后调用工具交付专业视图。研究者在常驻三维场景中审查轨迹和电磁场，按需打开沿曲线的场函数、平面场热力图、截面粒子分布及相空间图。默认绘图无需 Agent 编写脚本。

规划来源为 GPT/GDF、openPMD、WarpX 原生输出和 CST Studio Suite 导出。具体子集在开发时查证。几何限于已有文件和仿真输入中明确描述的对象。首轮不提供独立建模、仿真执行或手工建图向导。

## 设计文档

| 文档 | 关注点 |
|---|---|
| [00 产品设计](docs/design/00-product.md) | 产品边界、职责与四条审查旅程 |
| [30 展示能力与前端专题](docs/design/30-workspace-and-ui.md) | 六类视图、束线绘图、操作要求、布局比较与调研任务 |
| [70 交付计划](docs/design/70-delivery.md) | R6 任务、验收与历史记录 |
| [83 服务与成果](docs/design/83-services-and-figures.md) | 注册接口、兼容映射、Agent 发布契约、图组及版本体验 |
| [84 实施记录](docs/design/84-r6-implementation.md) | R6 模块、上限、测试、真实 DSH 证据与未证实项 |
| [80 UI 原型](docs/design/80-ui-upgrade.md) | 评审参考，未纳入 R6 的菜单及交互留待以后 |
| [决策记录](docs/design/decisions.md) | 首轮范围变更与原因 |

## 长期设计参考

v0.1 的[产品愿景](docs/design/vision-v0.1/00-product.md)、[共享工作区](docs/design/vision-v0.1/30-workspace-and-ui.md)和[交付路线](docs/design/vision-v0.1/70-delivery.md)保留供后续调整。旧 P0 范围不作为本轮验收清单。

按需参考[架构](docs/design/10-architecture.md)、[物理语义与数据模型](docs/design/20-data-model.md)、[工具与技能](docs/design/40-tools-and-skills.md)、[物理诊断](docs/design/50-diagnostics.md)及[授权与性能](docs/design/60-security-and-performance.md)。[协议草案](contracts/)、[合成示例](examples/)和[领域技能](skills/)属于长期方案，尚未接入宿主。

## 参考与证据边界

- [DSH Agent Team host seams](https://github.com/ArmourPiercer1/dsh-agent-team/blob/c25b947799b4a4ac9c66e409280c98a16d69a05e/docs/design/30-host-seams.md)、[manifest](https://github.com/ArmourPiercer1/dsh-agent-team/blob/c25b947799b4a4ac9c66e409280c98a16d69a05e/package.json)、[design index](https://github.com/ArmourPiercer1/dsh-agent-team/blob/c25b947799b4a4ac9c66e409280c98a16d69a05e/docs/design/README.md)：本设计参考的具体仓库快照，不能替代当前宿主公开 API 的编译与运行验证。
- [openPMD standard](https://github.com/openPMD/openPMD-standard)、[openPMD-api](https://github.com/openPMD/openPMD-api)、[openPMD-viewer](https://github.com/openPMD/openPMD-viewer)、[openPMD-beamphysics](https://github.com/ChristopherMayes/openPMD-beamphysics)：格式与物理数据模型参考。
- [ParaView](https://www.paraview.org/) 是原型阶段的选型参考。实际交付采用 VTK / EasyGDF 取数与 Canvas 展示。

仓库可见性、许可证、发布方式及确切宿主兼容矩阵未决定。勿把未完成的实现标记为已支持。
