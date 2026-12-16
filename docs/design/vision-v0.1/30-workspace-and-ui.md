# 30 Shared Workspace 与交互设计

## 1. 布局与默认行为

```
┌─ Import ─ Trajectories ─ Fields ─ Phase Space ─ Diagnostics ─ Compare ─ Save ─┐
│ Data Explorer      │ View A: particle + geometry  │ Inspector / Properties │
│ Runs / datasets    │──────────────────────────────│ Selection / actions    │
│ Selections         │ View B: phase space          │ Units / provenance     │
│ Analysis DAG       │ View C: spectrum             │ Diagnostics / warnings │
├────────────────────┴──────────────────────────────┴────────────────────────┤
│ Station/time/pass slider, playback, render budget, progress, linked groups │
├───────────────────────────────────────────────────────────────────────────┤
│ DSH existing chat surface: attach typed context, open results, review edits │
└───────────────────────────────────────────────────────────────────────────┘
```

不另造聊天协议。优先复用宿主的消息附加/工具结果显示能力；如果当前无公开 attachment seam，P0 可以在 Inspector 中生成可复制的 scoped context ref，由用户粘贴到已有聊天入口，并用 `acc_inspect` 解析。不能假定可写入 SessionEvents；不得用后端隐式“当前选择”替代显式引用。

## 2. 标准 View 类型与最小能力

| View | P0 | P1+ |
|---|---|---|
| trajectory | XZ/YZ 投影、按 ID 着色、站标记、断点 | 3D、几何与场叠加、能量/时间着色、播放 |
| field | Cartesian 分量与幅值、2D 正交切片、单位色标 | 矢量、任意切面、等值面、场线、网格与几何叠加 |
| phase_space | x–px / y–py / z–pz、散点/密度、刷选 | 自由字段、分片、关联矩阵、边缘分布 |
| beamline | station 列表、s 或 pass 序列与 marker | 元件 glyph、曲线与元件联动、参考轨道 |
| diagnostic | histogram、line、scatter、指标卡片 | 多轴、切片统计、相关性、误差/置信区间 |
| comparison | 独立 panel 和统一指标；不强制对齐 | 多 run 对齐、差值/比值、扫描热图、Pareto |

轴必须标物理量、单位、frame/采样语义（在 Inspector 可查）；图层有可用性检查。默认线性色标，适用时提供 log/symlog 与单位提示；带符号场不能直接 log。色标范围跨时间是否固定应可见。粒子稀疏 scatter 使用稳定抽样，密度使用全数据 binning；明确显示 `N_rendered / N_total`。粒子权重与显示点数不混淆。

## 3. 快捷按钮与上下文操作

常驻按钮只保留导入、六类 View、保存/恢复。针对当前数据能力自动禁用不可用的操作并解释原因。`Ctrl/Cmd+Z` 回退当前工作台可撤销操作（不撤销物理计算本身）；不覆盖宿主键位。

右键/Inspector 操作随对象类型变化：

- Particle selection：Track upstream/downstream；Compare to complement；Compute emittance/spectrum；Attach to Agent。
- Field ROI：Sample field；Plot on-axis；Integrate along path（明确路径及量）；Attach to Agent。
- Station/element：Show phase space；Compare before/after；Show field overlap。
- Diagnostic anomaly：定位元件、标记区间；创建假设调查任务，而非自动宣称原因。

Agent 生成结果默认进入 Agent Results 区或独立 tab；用户显式 Accept/Open 后切换焦点。允许选择“跟随 Agent”，但为每个客户端的可关闭选项。

## 4. 三种状态，不混为一谈

- Durable shared domain：datasets、selections、views、analysis DAG、snapshots、jobs；host 持有权威，按 workspace revision 提交。
- Client-local ephemeral state：焦点、camera、hover、drag、scroll、临时时间游标；不同浏览器标签独立，默认不向所有成员广播。可由用户显式保存 camera/bookmark。
- Context attachment：把某次用户明确提交的 ViewRef、SelectionRef、DatasetVersionRef、station、revision 等冻结为不可变 `ContextRef`，随消息/复制引用使用；不随之后的拖动变化。

建议 `LinkGroup` 对象包含 linked views、同步维度（station/time/selection/axis domain）、alignment rule。Selection linkage 与 camera linkage 分开。多 run 的同一 s 位置不自动等价；需指定显式 alignment（station mapping / s transform / turn mapping）。图表收到 event 后不得把其反向当作本地用户命令，避免循环更新。

## 5. 命令与并发协议

所有共享写命令由 host 认证、校验、CAS、持久化，然后发送事件。命令具 `requestId`、`workspaceRef`、`expectedRevision`、`op`、typed args；真实 actor 由宿主绑定，不接受自报身份。响应包含 `newRevision`、变更对象、warnings。重试同 requestId+相同请求摘要返回既有结果；同 ID 不同请求为冲突。revision mismatch 返回 `REVISION_CONFLICT` 和最新引用，不盲目覆盖。读取引用固定到版本，不依赖默认“当前工作台”。读操作不需要写 CAS，但需授权和源版本检查。

事件序列：`DatasetRegistered`, `SelectionCreated`, `ViewCreated`, `ViewUpdated`, `JobChanged`, `ResultPublished`, `SnapshotSaved` 等；event 带单调 cursor 与 workspace revision。客户端先获取 snapshot+cursor，再从 cursor 订阅；检测 gap 重取 snapshot，重放幂等。任务进度可走独立带 jobId 的非持久化节流流，最终状态落库。view 创建默认追加且支持版本检查，不能未经用户授权改变已有人的视图。私有选择的可见性按 actor/workspace ACL 处理；附加 context 不扩大底层权限。

## 6. 示例：异常粒子调查

1. 用户在出口相空间的 density plot 选择一个真实坐标区域；host 对完整数据执行 predicate，创建 Selection S、报告 120/100000 宏粒子以及权重占比；若仅选中渲染样本，显示 sampled 警告。
2. 用户把 S 附到问题中，随后缩放/切换站不改变 S。
3. Agent inspect S 与 dataset capabilities；有 ID 才追踪，否则报告不可追踪并请求数据。追踪时报告 missing IDs、lost 状态和存活分母，不能静默丢粒子。
4. Agent 分析 S 和补集的能谱、发射度，创建只读结果及联动 view；引用 exact dataset version。UI 显示结果来源、定义、缺失数据。
5. 用户选择应用新视图、保存 snapshot。关闭浏览器/重启 host 后可恢复状态与统计；若 raw bytes 变化，旧结果仅以 cached + stale 标识查看，必须重新导入才能复算。
