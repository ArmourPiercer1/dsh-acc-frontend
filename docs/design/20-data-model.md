# 20 科学数据模型与格式适配

> v0.1 专题参考。沿用物理语义与身份约束。格式优先级和 Selection 计划仅供长期参考。首轮范围见[产品设计](00-product.md)和[交付计划](70-delivery.md)。

## 1. 对象与引用

| 对象 | 语义与不可变性 |
|---|---|
| SimulationRun | 一次求解及输入参数、程序版本、数据集引用；可包含多个诊断站 |
| DatasetVersion | 只读源、schema、能力、字段物理描述、版本；内容变化产生新版本 |
| ParticleDistribution | 某采样条件下的宏粒子集合；粒子记录与权重、状态 |
| ParticleTrajectory | 具有显式粒子身份和时间/站顺序的观察序列；缺失段不连线 |
| FieldMesh | 结构/非结构网格、分量、采样位置、步次、坐标变换 |
| Geometry | 表面网格、部件标识、单位、变换；不是场求解器 |
| Beamline | 元件实例及参考轨道/局部坐标，支持多圈和非直线坐标 |
| DiagnosticSeries | 独立轴、有单位的统计量/不确定性/有效性掩码 |
| Selection | 冻结版本的实体集合或谓词；可明确 materialize 成 ID 集合 |
| AnalysisResult | 不可变结果及 provenance，含算法版本、输入版本、参数、单位、warnings |
| View | 可修改展示规格；引用固定版本数据与分析结果 |
| Snapshot | 完整分析状态的不可变版本指针；可恢复，不等同源数据备份 |

ID 是 opaque scoped ref，不能包含原始文件路径或作为授权凭据。跨 workspace 引用默认拒绝；跨版本匹配需要显式映射。ParticleId 必须在 `(run, species, particle_id)` 的定义域内有效；如 solver 重用 ID，还需 epoch。若粒子跨站重采样或无可验证 ID，不能把各站行号视作同一粒子。站标识与 `s` 分开：循环加速器的同一物理位置可能有多次 passage。`turn/pass`、`stationId`、顺序索引分开存储。

## 2. 字段描述与物理约定

每个字段独立记录名称、数据类型、维度、单位原文、SI 转换（已确认才写数值）、物理语义、shape/axis order、frameId、有效掩码、来源。Dataset 给出 `sampling.kind = fixed_time | fixed_station | trajectory | unknown`，时间/位置坐标、reference particle/energy 与 species（质量、电荷）。动量需区分 mechanical/canonical、SI/`mc`/`p0`/slope；delta 与 reference energy 定义明确。转换需要具备相关元数据：由正则动量转换机械动量需要矢势及约定；不做默认等同。相对参考时间、局部 z 与实验室 z 独立。FieldMesh 保留 stagger、grid spacing/axis order、offset、分量坐标基与时间；圆柱模式等不受支持时拒绝而非按直角网格展示。场、几何、粒子叠加要求 frame graph 中经验证的变换及采样匹配规则。

原始字段值不改写；adapter 记录每一步转换和假设。规范内单位 SI 用于计算，显示单位根据量级与用户偏好设定。`unknown` 是可表达状态，不能映射成 SI=1；可以提供 raw preview 但相关科学操作标为 blocked。显示与统计分别记录精度、抽样、NaN/Inf/丢失处理。粒子权重语义分宏粒子数权重、电荷权重及其他；不能把带符号电荷直接当概率权重。

## 3. Adapter 协议（概念契约）

```
probe(source) -> confidence, candidates, requiredMapping, warnings
inspect(source, mapping) -> manifest, capabilities, validationReport
open(authorizedSource, datasetVersion) -> readerHandle
readParticles(handle, station, species, fields, filter, page) -> columnBatch
readField(handle, iteration, components, region, resolution) -> fieldTile
lookupIds(handle, particleKeys, station) -> records, missing
close(handle)
```

`probe` 只读、限额、不得执行输入代码；多解释均合理时要求用户确认。读者只处理本格式且不得打开未授权路径。新增格式必须通过公共 conformance suite（单位、权重、ID、维度、越界、错误数据、分块一致性）。能力由内容和版本决定，而不是后缀推断：`particle.distribution`, `particle.track`, `field.slice`, `field.overlay`, `beamline.stations`, `geometry.mesh`, `diagnostic.weighted_stats` 等。

| 阶段 | 格式与限定范围 |
|---|---|
| P0 | CSV/TXT 显式字段映射（含站、ID、单位）；openPMD 粒子记录与 Cartesian rectilinear fields 的可验证子集；合成场/几何样例 |
| P1 | HDF5 mapping profile、NumPy（不加载 pickle）、GPT GDF、ASTRA、SDDS；按真实数据优先级逐项完成，不承诺自动读所有 HDF5 |
| P2 | VTK/VTU/VTI、STL/OBJ、TFS、COMSOL/CST 导出等；几何/场复杂拓扑和多求解器对比 |

CSV/HDF5 mapping profile 可独立版本化，配置字段→语义/单位/站/坐标映射，保存后可重复导入同类文件。文件读取能力（流式、随机访问、ID 索引）作为 backend feature 暴露；缺少随机访问时工具仍可明确限制成本。

## 4. 选择语义

粒子 Selection 区分 predicate（在某固定版本与站计算）、materialized IDs（可跨站追踪）与 sample display selection（只能选中已展示的点，不能声称代表全体）。空间 ROI 具有 frameId、边界、field iteration；沿程区段具有 element/pass/station，而不是屏幕像素。用于 Agent 的 Selection 要冻结数据版本、精确谓词/ID 集合和计数；跨站保持身份集合，不在每站重新按阈值选择，除非用户明确需要后者。选择集合交/并/差产生新的对象，旧引用保留。
