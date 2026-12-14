# dsh-acc-frontend

面向 DSH 的电子光学与加速器仿真结果分析工作台（Agent-native Accelerator Analysis Workbench）。

**状态：设计提案 0.1，2026-12-14。尚未实现或安装验证；不是可运行插件。**

目标是使人与 Agent 在同一工作台中导入、查看、选择、分析并复现粒子、轨迹、电磁场和束线数据，而不是让 Agent 反复生成独立图片。

## 阅读顺序

| 文件 | 职责 |
|---|---|
| [00-product.md](docs/design/00-product.md) | 产品边界、交互原则、验收旅程 |
| [10-architecture.md](docs/design/10-architecture.md) | 模块、DSH 集成、存储、部署 |
| [20-data-model.md](docs/design/20-data-model.md) | 对象模型、物理语义、格式适配 |
| [30-workspace-and-ui.md](docs/design/30-workspace-and-ui.md) | GUI、共享状态、选择、联动、并发 |
| [40-tools-and-skills.md](docs/design/40-tools-and-skills.md) | 原生工具、技能、脚本的边界与接口 |
| [50-diagnostics.md](docs/design/50-diagnostics.md) | 标准后处理算法、定义、验收 |
| [60-security-and-performance.md](docs/design/60-security-and-performance.md) | 权限、数据面、异步任务、性能 |
| [70-delivery.md](docs/design/70-delivery.md) | 实现顺序、里程碑、验收矩阵、待决事项 |
| [contracts](contracts/) | 草案 JSON Schema，不能代替领域验证 |
| [examples](examples/) | 合成协议示例，不代表真实仿真 |
| [skills](skills/) | 示例领域 Skill，待正式接入 DSH provider |

## 六项原则

Solver-agnostic · Physics-aware · Human–Agent shared state · Selection as a first-class object · GUI–Tool functional parity（同一领域能力而非所有鼠标手势） · Reproducible by design。

## 第一条纵向链

导入 openPMD 或显式映射的 CSV → 展示出口相空间 → 人选中异常粒子 → Agent 通过结构化 Selection 引用追踪至上游 → 对比能谱/发射度 → 创建独立联动视图 → 保存可复现分析记录 → 重启后恢复。

只实现一条完整真实链，先证明宿主、权限、数据、分析及 GUI 契约；不要先堆叠大量图表。

## 参考与证据边界

- [DSH Agent Team host seams](https://github.com/ArmourPiercer1/dsh-agent-team/blob/c25b947799b4a4ac9c66e409280c98a16d69a05e/docs/design/30-host-seams.md)、[manifest](https://github.com/ArmourPiercer1/dsh-agent-team/blob/c25b947799b4a4ac9c66e409280c98a16d69a05e/package.json)、[design index](https://github.com/ArmourPiercer1/dsh-agent-team/blob/c25b947799b4a4ac9c66e409280c98a16d69a05e/docs/design/README.md)：本设计参考的具体仓库快照，不能替代当前宿主公开 API 的编译与运行验证。
- [openPMD standard](https://github.com/openPMD/openPMD-standard)、[openPMD-api](https://github.com/openPMD/openPMD-api)、[openPMD-viewer](https://github.com/openPMD/openPMD-viewer)、[openPMD-beamphysics](https://github.com/ChristopherMayes/openPMD-beamphysics)：格式与物理数据模型参考。
- [ParaView](https://www.paraview.org/)、[Sirepo](https://github.com/radiasoft/sirepo)、[SIMION](https://simion.com/)、[napari](https://napari.org/)、[Vega-Lite](https://vega.github.io/vega-lite/)、[vtk.js](https://kitware.github.io/vtk-js/)：交互设计与技术选型参考；不表示依赖已选定。

当前所有规范是待 owner 审核的 v0.1 设计提案。仓库可见性、许可证、发布方式及确切宿主兼容矩阵未决定。勿把未完成的实现标记为已支持。
