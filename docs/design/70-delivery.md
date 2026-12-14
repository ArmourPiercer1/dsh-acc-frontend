# 70 交付路线、验收矩阵与待决事项

## 1. 开发顺序：纵向切片先于功能扩张

| 里程碑 | 交付 | 出口条件 |
|---|---|---|
| M0 / Host probe | 固定 DSH pin；真实插件发现、host apply/dispose、client mount、tool register、skills、授权身份与存储 seam 实证；设计冻结 | 不 patch 宿主；无法接入的 seam 显式阻塞；普通 Agent 可调用最小工具 |
| M1 / P0 vertical | CSV/openPMD 有限子集、粒子/场 view、phase space、Selection、weighted stats/energy/emittance、track、explicit context、Agent result、snapshot | 完成 J1–J5 的最小路径、重启恢复、缺失 ID/单位拒绝、GUI 与 Tool 共用服务、真人/真实 Agent 联调 |
| M2 / P1 standard diagnostics | GDF/ASTRA/SDDS 按需求，更多 3D/field/beamline view、切片、纵向诊断、bunching、loss、联动、多 run、Skills | 每项算法 golden test 与实际 solver fixture；Team 权限与跨成员共享/隔离真实验收 |
| M3 / P2 extensibility | 自定义数据与图表、受治理脚本、参数扫描、几何/高级场/像差、性能优化 | 版本可迁移、可复现、可扩展、安全审计与大数据 benchmark |

先做 M0 公开接缝探针，避免过早绑定未证实前端框架和 host API。M1 必须有人机闭环，不能仅证明页面渲染。M2 后再考虑抽取可复用 scientific workbench core；第一版不强制独立 NPM 发布。

## 2. 最小端到端测试矩阵

| ID | 测试 | 必须证明 |
|---|---|---|
| H01 | 干净 DSH profile 安装 / 卸载 | host/client 正常加载；宿主 tree 不变；资源与注册清理 |
| H02 | 真实模型触发 tool + skill | 结构化调用及 tool result 可见；不使用假调用代替 |
| H03 | Team member A/B 相同工具不同授权 | per member instance、per call 拒绝真实生效；不借后台 job 绕过 |
| D01 | 两种输入表达同一合成束流 | 单位转换后统计/图表一致（明确容差） |
| D02 | 缺单位、无 ID、重复 ID、未知 frame、源变更 | 阻止依赖语义的操作，给出 typed error/STALE |
| P01 | 解析/合成协方差、直线轨迹及解析场 | 数值定义正确；分块与完整计算一致 |
| P02 | 不同渲染抽样预算 | 全数据统计不变；样本选择有标记 |
| U01 | 人框选粒子，提交 context，切换站后 Agent 使用旧引用 | 选中对象精确冻结，不受当前焦点干扰 |
| U02 | Agent 生成图表，人保持当前操作 | 不覆盖视图；可 accept/open；高亮联动一致 |
| U03 | 同时更新 view，刷新/断线 | 冲突显式拒绝；cursor 续接或重新快照；无重复命令 |
| R01 | snapshot + host restart | 引用、选择、结果、视图、provenance 恢复 |
| R02 | 计算期间崩溃/取消 | 无半发布结果，无假成功，暂存可恢复/清理 |
| S01 | 跨 workspace ref、越界路径、未授权 export、恶意输入 | fail closed；无数据泄露，无脚本/链接副作用 |
| S02 | 权限撤销、job 阶段、下载 | 最终发布及读取重新检查授权 |
| B01 | 合成 benchmark | 记录环境和原始结果；如未达预算记录而非降精度 |

M0 只需 H01/H02 中的接缝子集；M1 覆盖 H01/H02、D01–02、P01–02、U01–03、R01–02、S01；H03/S02 在实际 Team 支持声明之前必须通过（不能把普通 Agent 结果扩张为 Team PASS）。所有安全和科学正确性适用条目是硬门；性能是有预算、有测量的门。测试记录标记 PASS/FAIL/NOT_RUN/ENV_BLOCK，不把 mock 或设计评审标作 live PASS。

## 3. 首批工程任务（建议 Issue 内容）

1. HOST-01：公开 seams inventory + clean-profile probe + evidence；输出最小真实可安装 plugin 的宿主版本/入口/限制。
2. DATA-01：DatasetVersion/ParticleId/Frame/units 契约，CSV mapping adapter、openPMD 限定子集与 conformance fixtures。
3. STATE-01：workspace authority、revisioned commands、snapshot、event cursor、身份及隔离。
4. VIEW-01：phase-space/trajectory/field slice 原生 view，render budget、Inspector、完整数据 selection。
5. TOOL-01：inspect/select/track/analyze/show gateway + shared command service + typed context attachment 或 copy-ref 降级方案。
6. PHYS-01：weighted stats、energy spectrum、normalized RMS emittance，golden fixtures、缺失物理语义处理。
7. VERTICAL-01：真实 host + Agent 全链条，restart、negative controls、U01/U02；再决定 M2 范围。

## 4. Decision register（待 owner 审核）

| ID | 当前建议 | 状态 / 待验证 |
|---|---|---|
| D01 | 独立插件、不修改 DSH，不依赖 Team 私有 API | PROPOSED；M0 验证 |
| D02 | 元数据 host 权威、二进制独立数据面、Python worker | PROPOSED；存储、传输、worker 部署待 M0 |
| D03 | TypeScript + 宿主允许框架，vtk.js/WebGL/一个统计图引擎 | OPEN；不要先锁 React 或多套渲染库 |
| D04 | openPMD 有限子集 + 显式 CSV 为首批格式 | PROPOSED；用实际数据验证优先级 |
| D05 | 用户焦点本地化、Selection/ContextRef 冻结、结果默认追加 | PROPOSED；UI attachment seam 未确认 |
| D06 | 标准工具有限枚举与领域 schema，脚本独立治理 | PROPOSED |
| D07 | 先纵向 M0/M1，后扩展，避免过早独立通用 core | PROPOSED |
| D08 | 单一明确 host pin 后扩展兼容矩阵 | OPEN；需用户实际宿主版本 |
| D09 | 仓库可见性、许可证、发行方式 | OPEN；不擅自开源或发布 |
| D10 | P0 性能预算与可用资源 | PROPOSED，须基准测量 |

本轮交付是设计文件及示例协议，不是代码实现、真实测试或远程发布。用户审核后，首个 PR 应只解决 HOST-01，不并行启动多条未验证集成线。
