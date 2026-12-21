# 10 系统架构与 DSH 接入

> v0.1 专题参考。以 [R6 服务与成果契约](83-services-and-figures.md)和[交付计划](70-delivery.md)为准。下文的包划分、前端框架与持久化建议仅供参考。

## 1. 逻辑模块（先用一个仓库，不预设包数量）

```mermaid
flowchart TD
  UI[DSH Web Client: Workbench] --> G[Host command gateway]
  A[DSH Agent: Tools and Skills] --> G
  G --> AUTH[Identity / authorization / validation]
  AUTH --> W[Workspace service]
  W --> D[(Workspace authority / journal)]
  AUTH --> J[Job manager]
  J --> P[Python analysis worker]
  P --> R[Adapter registry / dataset service]
  R --> RAW[(Read-only sources)]
  P --> B[(Derived artifact store)]
  UI --> T[Authorized data plane]
  T --> R
  T --> B
  W --> E[Revisioned event projection]
  E --> UI
```

控制面（命令、引用、权限、工作台、任务状态）走宿主认证服务；数据面（粒子分块、场切片、纹理、LOD）走经过相同授权的独立二进制传输；不使用工具返回巨量数组，不让浏览器直接读取任意文件路径。事件流是权威状态的投影，不是第二套数据库。Python worker 不决定权限，不直接对外暴露网络。

建议目录（创建实际代码前按纵向切片调整）：

```
packages/contracts/     TypeScript DTO / schemas / units / versioning
packages/domain/        Pure operations, invariants, validators
packages/host/          Cordis host, commands, tools, storage, worker orchestration
packages/client/        DSH Web plugin, views, interaction, data client
python/acc_analysis/    adapters, algorithms, job protocol
skills/                 domain playbooks (not authority)
contracts/              versioned wire schema
examples/               synthetic contracts / examples
tests/                 unit, adapter conformance, security, real host, UX
```

运行时代码组织可以先合并为少量包；contracts/domain 不依赖 UI、Cordis、Python 或数据库。只允许 host 接触宿主 API，client 使用公开 Web 插件协议。通过接口隔离 worker/算法版本，避免前端依赖某个 Python 进程实例。

## 2. 可核对的 DSH 参考点

读取的 `dsh-agent-team` 快照 c25b947799b4a4ac9c66e409280c98a16d69a05e（[host seams](https://github.com/ArmourPiercer1/dsh-agent-team/blob/c25b947799b4a4ac9c66e409280c98a16d69a05e/docs/design/30-host-seams.md)、[manifest](https://github.com/ArmourPiercer1/dsh-agent-team/blob/c25b947799b4a4ac9c66e409280c98a16d69a05e/package.json)）描述：

| 需求 | 已观察到的候选接缝 | P0 必须实证 |
|---|---|---|
| 安装与发现 | `dsh.bundle.patch`, `dsh.client.platform=web`, `./host` 与 `./client` export | 在干净 profile 发现并卸载插件，宿主目录无改动 |
| 宿主生命周期 | Cordis `name/inject/apply`, `ctx.effect`, `agent/created`、`agent/disposed` | dispose 清除 listeners、tool 注册及 worker，失败不半挂载 |
| 工具 | `agentCtx.tools.register(def)`、公开 guard/pre-execute 接缝 | 普通 Agent/Team 下权限执行路径与取消语义真实验证 |
| 持久化 | `storageDomain`、`workspaceRegistry` | 独立命名空间、事务/恢复、隔离、工作区标识 |
| Skills | `skills.registerProvider(fn)` | 按工作区/Agent 暴露合适技能，卸载后清除 |
| RPC/客户端 | `connection.rpc.handle`、Web client module discovery | 鉴权、身份传递、刷新、事件重放、合法 UI 挂载点 |

根 manifest 声明的宿主范围是 0.2.0-rc.2 或 0.2.2-rc.5；这不是新插件已支持版本。建议先在实际用户环境选择一个版本（优先核对 0.2.2-rc.5），锁定依赖、验证真实 SDK 声明/源码与 smoke，再扩兼容矩阵。未知接缝记 `HOST_SEAM_BLOCKER`；不得从 Team 仓复制私有胶水或依赖其内部状态。若宿主缺少可插入的工作台 surface，使用正式公开入口或独立页面；若均无，明确阻塞，不能偷偷 patch 宿主。

## 3. 持久化与恢复

`WorkspaceAuthority` 以 host 的授权工作区为边界；建议使用可事务更新的 metadata store（先验证公开 StorageDomain 的能力；否则插件自己的 sidecar 存储但仍由宿主管理生命周期）。数据库记录 dataset version、selection、view、analysis node、snapshot、job 与 mutation journal。二进制产物按内容摘要管理，临时文件 staging → 校验 → 原子发布；metadata/文件非同一事务时用 intent journal/outbox 及恢复扫描，未发布结果不可见。源引用记录身份、路径范围、大小、mtime、内容摘要或明确的未验证状态，不能只靠路径判断数据不变。快照引用版本固定的对象和计算记录，不复制全部 raw bytes；源文件缺失时可查看缓存但标为无法复算。删除与垃圾回收须检查快照和派生依赖。

## 4. 前端实现候选

TypeScript + 宿主允许的 UI 框架（先查实际 client seam；不强制 React）；vtk.js 做网格/三维数据；WebGL 做大量轨迹与散点；Plotly.js 或 Vega-Lite 做统计图。避免同时上三套图表引擎：先验证一套标准图表的选择、单位、联动、导出、可访问性，再决定第二套。Python 候选：NumPy/SciPy、openPMD-api、h5py、openPMD-beamphysics（先做定义对齐）。大型结果的远程渲染属于 P2，不作为 P0 依赖。

## 5. 安装交付

发布时锁定公开 SDK 版本、包管理器及 worker 环境，提供跨机器可复现安装面。参考 Team 的 `dsh.bundle` 及 `dsh.client` 形式；是否提交预构建产物与 Python 分发方式在宿主验证后定。安装过程不执行隐藏下载/环境重写、不要求放行未知 postinstall；明确 worker 缺依赖时报错。提供最小宿主适配 smoke，不能把一个 mock 页面当集成验收。
