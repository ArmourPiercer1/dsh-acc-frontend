# 60 安全、权限、数据面与性能

> v0.1 专题参考。授权与原始数据保护继续适用。任务架构、传输选型和性能数值待验证。首轮范围见[产品设计](00-product.md)和[交付计划](70-delivery.md)。

## 1. Authority / authorization

宿主负责认证和 per-member-instance/per-tool-call 的调用治理；插件负责对数据引用、实际读取范围和领域副作用实施授权。普通 Agent 与 Team Member 身份不能仅靠 name/label 或由模型填写的 actor。通过公开 seams 核对真实调用上下文；如果没有可验证身份，Agent 的数据访问 fail closed。UI 的 RPC 也按真实 human principal 授权，不能通过浏览器直接访问 worker 来绕过。Team 权限若拒绝，插件不得借分析工具/脚本/后台 job 间接访问。任何会扩大访问范围的动作需要重新授权。工具接收 authorized source ref 而不是无约束绝对路径；读、分析、展示、修改、执行、导出各为不同能力。

| 能力 | 允许范围 | 默认政策建议 |
|---|---|---|
| Read | 已授权 dataset/selection/result | 允许，逐调用确认范围 |
| Analyze | 已授权 input + budget | 允许注册算法；重任务按策略审批 |
| Present/Create | 自己创建的 view/selection/result | 允许，追加且可回退 |
| Modify | 共享/其他 actor 的状态 | 独立权限 + revision CAS |
| Execute | 任意代码、子进程、外部仿真器 | 不由标准分析工具提供；使用宿主独立治理 |
| Export | 指定目的地的数据导出 | per destination、per call，继承 file policy |

内部 reader 和 worker 使用经过 scope 校验的最小能力句柄；避免路径 traversal、symlink/TOCTOU、外部 HDF5 link、压缩炸弹、pickle、CSV 公式注入及原始 HTML/脚本注入。检查所有引用与派生输入的权限，缓存/日志/错误消息不泄露其他工作区数据。共享引用不等于共享权限；导出文件名、URI、目标范围须授权。长任务在执行前检查权限；撤销/失效时停止或隔离结果，并在发布和下载时再次检查。worker 不获得全局读盘/网络权限（具体 OS sandbox 属真实验收，不在设计阶段宣称实现）。

## 2. Job 状态与计算边界

`QUEUED -> RUNNING -> SUCCEEDED | FAILED | CANCELLED`；另可有 `CANCELLING`，最终不可逆。任务记录 requestId、actor identity、input versions、operation version、budget、result staging handle。接受请求非任务完成；结果提交之前校验权限、版本、完整性及 job fence。重复提交幂等；取消/重启导致未完整发布的 staging 清理或隔离；不可报告未提交的成功。P0 单 worker/限并发，可用同步短操作但长操作统一 job handle。P1 加入并行和恢复，P2 再考虑远程 worker。资源上限包括 CPU/time/RAM/磁盘/输出尺寸、粒子数量/网格尺寸，触发时明确 BUDGET_EXCEEDED；不可默默缩小科学计算样本。

## 3. 数据面

浏览器请求字段/区域/分辨率和明确版本，服务端只提供授权分块；Arrow 或 typed binary、场砖块/纹理为候选，先验证实际 host 支持的二进制传输，P0 可采用有严格大小上限的方式。缓存 key 包含 version、operation、参数、权限范围及精度；新版本不复用旧统计。ID lookup 使用 per dataset 的索引（可懒构建），禁止向模型/浏览器传全量 ID 列表来实现普通筛选。数据传输限速、分页、abort、backpressure；客户端视图切换取消旧请求并丢弃旧 revision 回应。跨 workspace 的去重不得引入授权旁路。

## 4. 性能预算（待基准确认，不是已实现指标）

建议基准机器：8 logical CPU、32 GB RAM、支持 WebGL2 的浏览器，分别记录 worker 与浏览器峰值 RSS；磁盘和网络条件固定并记录。合成 fixture：10^5/10^6 粒子 × 10 站，Cartesian field 128³/256³，固定 10^4 display trajectories 或按预算自适应；数据读写时间单独计量。

| 指标 | 初始目标（P0/P1 参考，需实测） |
|---|---|
| warm view navigation | p95 < 200 ms（已有本地 LOD） |
| interaction frame rate | ≥30 FPS（指定 display budget） |
| command acknowledgment | p95 < 500 ms（不含计算） |
| 10^5 粒子基本统计 | <2 s（warm local worker，明确 I/O 是否包含） |
| tool summary | 默认 ≤ 32 KiB 序列化体积，按宿主实际限额收紧 |
| memory | 不随多时间步无界增长；可取消、分块、释放缓存 |

基准应记录 cold/warm、数据集大小、精度、抽样策略、浏览器/主机配置与 p50/p95；超过目标标记为性能问题，不允许牺牲科学正确性。百万级与 3D 多场不在 P0 的 release claim 中。
