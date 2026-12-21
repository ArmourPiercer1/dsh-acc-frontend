# 40 Tools、Skills 与代码扩展

> v0.1 专题参考。当前只实现了 `acc_show`。下一版以 [R6 契约](83-services-and-figures.md)为准，`acc_publish` 首先接收 PNG 单图和图组。下文的通用派生表发布、诊断及 Skill 留待后续。

## 1. 领域工具注册表

前缀统一使用 `acc_`（避免 eo/acc 两套命名）。工具族按权限与计算语义分离；不要用一个接受任意字符串的万能工具。`acc_analyze` 的 operation 是可发现的有限枚举及各自 schema，不能隐含 arbitrary code execution。P0 可暴露子集并返回 capability list。

| Tool | 请求要点 | 结果 | 权限与效果 |
|---|---|---|---|
| acc_inspect | workspace/dataset/view/selection/result ref, fields | typed descriptor, capabilities, warnings | READ |
| acc_import | authorized source refs, adapter, mapping, requestId | dataset refs/version, validation report | READ source + REGISTER |
| acc_show | view spec, dataset refs, workspace, requestId | view ref | PRESENT（追加） |
| acc_update_view | view ref, patch, expectedRevision | new view revision | MODIFY（跨 actor 需明确权限） |
| acc_select | datasetVersion, sampling, typed predicate/IDs | selectionRef, count, weight stats | READ + CREATE |
| acc_track | selectionRef, stations, fields | trajectory resultRef, coverage | ANALYZE |
| acc_transform | dataset ref, finite transform enum, parameters | derived dataset ref | ANALYZE |
| acc_analyze | operation enum, inputs, typed parameters | job or resultRef, summary | ANALYZE |
| acc_compare | exact dataset/result refs, alignment, metric | resultRef | ANALYZE |
| acc_jobs | get/list/cancel own or authorized jobs | job state/result | READ/CANCEL |
| acc_snapshot | save/inspect/restore snapshot | snapshotRef/new workspace revision | READ/CREATE/MODIFY |
| acc_export | result/view ref, approved destination, format | file ref, digest | EXPORT + destination auth |
| acc_publish | authorized derived file/table, schema, provenance | derived ref | REGISTER; not execute |

P0 不要求每个工具都独立注册：必须验证 inspect/import/show/select/track/analyze/snapshot 最小路径，其他功能按验收递增。纯前端手势不进入 Agent tools。工具不会直接自动唤醒其他 Agent，也不会将数据送第三方服务。模型调用和 GUI 操作均通过相同内部 command gateway，但宿主认证/审批来源不同，不能共享一个伪造的“超级用户”凭证。

## 2. 工具返回协议

成功：`status=ok` + `resultRef` 或 `jobRef` + small typed summary + warnings + `provenanceRef`。已接受但未完成任务使用 `status=accepted`，不叫成功完成。失败：`status=error` + typed code + message + safe next action（不得包含未授权路径或秘密）。所有输出有明确上界；大型结果只返回授权 ref、抽样摘要及必要图表，不传数百万粒子。Tool 输入/返回由 schema 验证；插件内部 domain validator 验证物理条件，不依赖 schema 本身证明物理正确。

重要失败码：`SOURCE_NOT_AUTHORIZED`, `DATASET_STALE`, `AMBIGUOUS_MAPPING`, `UNIT_UNKNOWN`, `FRAME_MISMATCH`, `MOMENTUM_CONVENTION_UNKNOWN`, `PARTICLE_ID_MISSING`, `STATION_ALIGNMENT_REQUIRED`, `EMPTY_SELECTION`, `INSUFFICIENT_SAMPLES`, `BUDGET_EXCEEDED`, `REVISION_CONFLICT`, `HOST_SEAM_BLOCKER`, `CANCELLED`。错误与 warnings 分开；不可计算不能以 NaN 或 0 当作正常结果。

示例 `examples/analyze-request.json` 对应 `contracts/analyze-request.schema.json`（设计草案）；真实 tool envelope 与 DSH SDK 验证后映射，不声称当前已可调用。

## 3. 算法 registry

每个 operation 提供 ID/version、input schema、参数 schema、output schema、units、preconditions、deterministic flag、resource estimator、numerical tolerance、scientific references、golden fixtures 和推荐视图 spec。`acc_inspect` 可按数据能力发现 operation，返回不可用原因。常用 GUI 按钮直接构造已注册的 operation 参数。新增算法只有通过物理与安全 conformance 后才能进入默认工具集合。

## 4. Skills：方法而非权限

| Skill | 工具组合与关键判断 | 阶段 |
|---|---|---|
| beam-diagnostics | inspect -> weighted stats/emittance -> phase space / envelope -> warnings | P0 |
| particle-origin-analysis | inspect ID capability -> track -> compare subset/complement -> highlight | P0 |
| emittance-growth-analysis | distinguish projected/coupled/canonical -> compare at stations -> losses + field context -> hypotheses | P1 |
| beam-loss-analysis | survival/charge accounting -> identify last known station -> compare initial populations | P1 |
| longitudinal-beam-analysis | arrival-time vs z, reference energy -> chirp/current/spectrum | P1 |
| microbunching-analysis | longitudinal coordinate + sampling -> complex bunching -> frequency/along-line -> noise floor | P1 |
| electromagnetic-field-analysis | units/grid/frame -> on-axis/component/integral -> symmetry/multipoles | P1 |
| electron-optical-aberration | coordinate convention, fit/order/conditioning -> residual -> held-out validation | P2 |
| parameter-scan-analysis | verify run alignment -> quality filters -> trade-offs -> uncertainty | P2 |
| simulation-validation | convergence vs physics model, compare solver conventions, conservation where valid | P2 |

每个 Skill 写明问题定义、适用条件、工具选择、流程、失败分支、物理解释、证据要求。不得通过 Skill 绕过权限，也不提供“无论何种数据都要给出原因”的指令。分析结论区分 observed/derived/hypothesis；因果论证通常需要控制变量仿真，不由单次相关性直接得出。

## 5. 任意代码

P0 不增加新的脚本执行 tool。已有 DSH 经授权的 Python/终端执行用于开放式研究；仅可读允许的输入，并将结构化文件登记为派生对象。P2 视需求提供受治理 worker 环境（独立执行权限、沙箱、资源上限、网络默认关闭）；任意代码不得进入标准分析 API，结果须标明 custom/unverified algorithm、代码哈希、环境、输入引用与参数。即使图表 schema 合法，也不能证明算法科学有效。
