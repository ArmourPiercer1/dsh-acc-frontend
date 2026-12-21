# dsh-acc-frontend

面向 DSH 的加速器与电子光学仿真结果展示区。插件在 [`plugin/`](plugin/README.md)：一个工具
`acc_show`，两个预设 `warpx_field_slice`（WarpX plotfile 的场切片）与 `gpt_screen_xy`
（GPT GDF 的 screen 束斑）。已在真实 DSH 0.3.0-rc.1（web profile）里安装，并由真 Agent 调通
两条预设（结果 `ok`）。

看图的地方是 **DSH 右侧栏的「加速器」页签**：读者在右栏「开始」页点卡片才打开，不自动打开、
不影响别的会话，布局按会话记忆；页签体是完整交互视口（滚轮缩放 / 拖拽平移 / 双击复位 /
悬停读数 / 结果切换 / 全屏）。独立页 `/acc/view?id=…` 是次入口。实施记录与未证实项见
[交付计划](docs/design/70-delivery.md)的 12-16 / 12-18 两节。

## 开发端从这里开始

**[ParaView 最小演示实施单](docs/design/70-delivery.md)** 包含工具参数、样例要求、参考接口和验收步骤。本次只做三件事。

1. 制作可安装的 DSH Adapter，真实 Agent 能调用 `acc_show` 打开交互视图。
2. 用一份 WarpX 仿真结果展示场切片，优先 AMReX 原生输出。
3. 开发 GPT Data Adapter，用 General Particle Tracer 产出的 GDF 展示粒子分布。

复用 ParaView。先交付这两张可交互的图，再决定完整前端。下面的产品范围供后续迭代参考。

## 产品方向

Agent 在仿真后调用工具交付专业视图。研究者在常驻三维场景中审查轨迹和电磁场，按需打开沿曲线的场函数、平面场热力图、截面粒子分布及相空间图。默认绘图无需 Agent 编写脚本。

规划来源为 GPT/GDF、openPMD、WarpX 原生输出和 CST Studio Suite 导出。具体子集在开发时查证。几何限于已有文件和仿真输入中明确描述的对象。首轮不提供独立建模、仿真执行或手工建图向导。

## 设计文档

| 文档 | 关注点 |
|---|---|
| [00 产品设计](docs/design/00-product.md) | 产品边界、职责与四条审查旅程 |
| [30 展示能力与前端专题](docs/design/30-workspace-and-ui.md) | 六类视图、束线绘图、操作要求、布局比较与调研任务 |
| [70 交付计划](docs/design/70-delivery.md) | 当前开发范围、依赖、两次展示与验收 |
| [决策记录](docs/design/decisions.md) | 首轮范围变更与原因 |

## 长期设计参考

v0.1 的[产品愿景](docs/design/vision-v0.1/00-product.md)、[共享工作区](docs/design/vision-v0.1/30-workspace-and-ui.md)和[交付路线](docs/design/vision-v0.1/70-delivery.md)保留供后续调整。旧 P0 范围不作为本轮验收清单。

按需参考[架构](docs/design/10-architecture.md)、[物理语义与数据模型](docs/design/20-data-model.md)、[工具与技能](docs/design/40-tools-and-skills.md)、[物理诊断](docs/design/50-diagnostics.md)及[授权与性能](docs/design/60-security-and-performance.md)。[协议草案](contracts/)、[合成示例](examples/)和[领域技能](skills/)属于长期方案，尚未接入宿主。

## 参考与证据边界

- [DSH Agent Team host seams](https://github.com/ArmourPiercer1/dsh-agent-team/blob/c25b947799b4a4ac9c66e409280c98a16d69a05e/docs/design/30-host-seams.md)、[manifest](https://github.com/ArmourPiercer1/dsh-agent-team/blob/c25b947799b4a4ac9c66e409280c98a16d69a05e/package.json)、[design index](https://github.com/ArmourPiercer1/dsh-agent-team/blob/c25b947799b4a4ac9c66e409280c98a16d69a05e/docs/design/README.md)：本设计参考的具体仓库快照，不能替代当前宿主公开 API 的编译与运行验证。
- [openPMD standard](https://github.com/openPMD/openPMD-standard)、[openPMD-api](https://github.com/openPMD/openPMD-api)、[openPMD-viewer](https://github.com/openPMD/openPMD-viewer)、[openPMD-beamphysics](https://github.com/ChristopherMayes/openPMD-beamphysics)：格式与物理数据模型参考。
- [ParaView](https://www.paraview.org/) 是默认可视化基础。具体版本、Web 组件与宿主挂载方式需通过真实演示验证。

仓库可见性、许可证、发布方式及确切宿主兼容矩阵未决定。勿把未完成的实现标记为已支持。
