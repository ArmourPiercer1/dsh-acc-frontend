# 82 · Particle Studio 后处理能力地图与面板交互重构

> 提案 · 2026-12-19（v6 2026-12-21）· 关联 [80 UI 升级](80-ui-upgrade.md) / [81 CST 后处理调研](81-cst-postprocessing-and-interaction.md) / [00 产品](00-product.md) / [30 展示能力](30-workspace-and-ui.md) / [70 交付](70-delivery.md)。
> 范围：只读 `reference/cst-studio-suite-2024-online-help/`（本地副本，gitignored，615 MB）整理 **CST Particle Studio 的求解器/模块 × 粒子后处理**，并据此**不 1:1 复刻**地重构我们的面板交互（只改 mock）。文中的手册短路径：`special_*/`、`common_*/`、`ribbons/` 相对 `mergedProjects/3D/`；`EXP_PD/` 相对 `mergedProjects/`；带 `mergedProjects/` 前缀的完整路径相对 Online Help 根目录（Online Help 根下 `ribbons/3d/` 有同名截图副本）。三份研究底稿（正文 + 引用校验）在 `runs/scratch/cst-research/`（gitignored）。
> 证据口径：手册引用 = 文档证据；mock 自检 = 本仓库合成数据的界面自检；两者都不证明 CST 运行时行为或本插件的宿主集成。

## 1. 结论摘要

1. **相关求解器共 7 个，但只有 3 个真的在算粒子**：Tracking（含 gun-iteration）、PIC（全波）、Es-PIC（静电）。Wakefield 用刚性 `Particle Beam` 源、**不跟踪粒子、没有粒子监视器**；E-static、B-static、Eigenmode 只提供场后处理，粒子只在下游 Tracking / Es-PIC 里"借用"这些场。手册 `special_overview/special_overview_whichsolver.htm` 仍写 "six"（漏 Es-PIC），以 7 个为准（`推断`，见底稿 §5-1）。
2. **粒子后处理分两套命名，不能混用**：Tracking 用 `Trajectory` + `Particle 2D Monitor`（无时间设置）+ 模板 `Particles / Evaluate TRK 2D Monitor`；PIC/Es-PIC 用 `PIC Position Monitor` / `PIC 2D Monitor` / `PIC Phase Space Monitor`（PIC 2D 按时间分 bin；Es-PIC 的 Particle 2D Monitor 必须填时间），外加碰撞监视器（仅文档化挂在 PIC 体系下）与 1D 自动结果。
3. **能力可归成 6 个用户任务族**（每项只有一个归属）：粒子轨迹与动画 / 粒子位置·截面·包络 / 相空间·直方图·发射度 / 能量与能谱 / 粒子相关 1D 监视器信号 / 数据导出与外部访问。速度、β、γ、动量、能量、宏粒子电荷是**共享着色量**，不是独立图种，不单独占菜单项。
4. **可借用的 CST 交互逻辑**（手册明写的）：导航树=视图切换器且"选中即出图"；命令名是路径串（`选项卡: 组 > 组 > 命令`），二级分类由"对象类型 × 求解器"派生；可用性用部分激活/灰化而非重排；绘图参数是同级 Properties 对话框族；任务级模板把多步折叠为一条命令；监视器图有翻帧（←/→）与动画按钮；粒子图右下图例块给"显示量 / sample / 时间 / 粒子数 / 本样本与全局最大值"。
5. **我们的面板（不照搬）**：**「展示形式」与「后处理」拆成两件独立的事**——「展示 ▾」（`D`）只管当前结果怎么画（图型 + 显示选项，轻量浮层）；「后处理…」（`P`）是独立模态弹窗，分页为分析 / 监视器与信号 / 导出，扁平列表，已实现项生成带 provenance 的派生结果，未实现项标 `TBD`（v6，2026-12-21）。检视器「属性」只放当前图型参数；左栏为「来源 → 结果」文件树，中央可开 1–4 个对比子栏，索引栏与信息栏可折叠、可调宽（v5）。旧的单一「后处理」菜单、模式下拉、散点/密度按钮、快捷分析下拉全部移除。

## 2. 求解器 × 粒子后处理矩阵（据手册）

| 求解器 | 定位 | 手册声明的粒子后处理 | 代表出处（相对 Help 根） |
|---|---|---|---|
| **Particle Tracking**（含 Gun solver / gun-iteration） | 在已算好的静电/静磁/本征模场上跟踪带电粒子（积分量；gun-iteration 与 E-static 迭代自洽） | ● `Trajectory` 轨迹图（Normed Momentum/Gamma/Beta/Velocity/Energy 着色，可动画，可改显示粒子数与时间分辨率）；● `Particle 2D Monitor`（无时间设置，跑完自动出 3D 可视化）；○ 相空间/直方图/包络/发射度等经模板 `Evaluate TRK 2D Monitor`；● 1D 积分量（Particle vs time、发射信息、二次电子数、MCC 事件数、Solver statistics、Weight Function）；● Gun Code Accuracy | `special_postpr/special_postpr_particle_plot_overview.htm`；`special_solvopt/special_solvopt_particle_monitor.htm`；`common_preloadedmacro/common_preloadedmacro_particles_evaluate_particle_monitors_trk.htm` |
| **PIC**（全波电磁） | 自洽 Maxwell + 粒子时间推进 | ● `PIC Position Monitor`（`2D/3D Results/PIC Position Monitors`）；● `PIC 2D Monitor`；● `PIC Phase Space Monitor`（横纵轴任选 Position/Normed Momentum/Gamma/Beta/Velocity/Energy；可算 Longitudinal Emittance → `1D Results/PIC Phase Space Monitors`）；● `Monitors > PIC Position Monitor > Particle Monitor on Solid…`（Current vs time、Power vs time、Energy histogram）；● 1D 时域信号（Particle vs time、发射信息、二次电子数、MCC、Energy（仅 PIC）、Weight Function、Solver statistics 标注 ES-PIC/Tracking） | `special_postpr/special_postpr_particle_plot_overview.htm`；`special_postpr/special_postpr_pic_phase_space_monitor.htm`；`special_solvopt/special_solvopt_particle_monitor_on_solid.htm` |
| **Es-PIC**（静电 PIC） | 粒子动力学由电荷主导；每步只解静电场 | ● `PIC Position Monitor` / 同族监测页（`2D/3D Results > Particles`，结果名常写 `PIC Position Monitors`）；● 与 Tracking 同名的 `Particle 2D Monitor` 但**必须填时间设置**（分 bin 行为同 PIC 2D）；● Overview 列 PIC 2D / phase-space monitors；纵向量是否适用未写明；● 1D 时域信号 + Solver statistics；发射模型与 PIC 共用一套 | `special_overview/es-pic_solver_overview.htm`；`special_postpr/special_postpr_particle_monitor.htm`；`special_postpr/special_postpr_particle_position_plot.htm` |
| **Wakefield** | 刚性束团（Particle Beam）穿结构，算尾势/尾阻抗 | — 无粒子监视器、无粒子轨迹；输出 `1D Results/Particle Beams/<beam>` 下 Current / Charge distribution / Wake Potential / Wake Loss / Kick Factor / Wake Impedance（可再跑 Wakefield Post-Processing 重算阻抗） | `special_overview/special_overview_wakefield_solver_settings.htm`；`special_overview/special_beams_wakefield_solver_overview.htm` |
| **Electrostatic（E-static）** | 静电场 E/D、电容矩阵 | — 无粒子类后处理（Monitors 仅 `Monitor on Volume`）；为 gun-iteration / Es-PIC / Tracking 提供静态 E | `special_overview/electrostatic_solver_settings.htm`；`special_overview/special_overview_electrostatic_solver_overview.htm` |
| **Magnetostatic（B-static）** | 静磁场 H/B、电感矩阵 | — 无粒子类后处理（Monitors 仅 `Monitor on Volume`）；为 Tracking/Es-PIC/PIC 提供静态 B | `special_overview/magnetostatic_solver_settings.htm` |
| **Eigenmode** | 本征模与场型（JDM/四面体） | — 页面无粒子监视器（结构缺口）；本征模作为 Tracking 的"高频场"背景（Consider fields 带 Freq/Phase）；Es-PIC 只吃静态/外部/解析场，不含本征模 | `special_overview/special_overview_eigenmodesolverover.htm`；`special_solvopt/special_solvopt_tracking_solver_dialog.htm`；`special_solvopt/special_solvopt_espic_solver_dialog.htm` |

补充（底稿已核对）：`special_postpr/special_postpr_particle_plot_overview.htm` 明写 1D 自动结果的求解器差异（时域信号=PIC/ES-PIC，积分量=Tracking；`Energy (PIC only)`）；MCC 覆盖 Tracking/PIC/Es-PIC；二次电子模型为 Furman / Vaughan / Import（**手册没有 "Fermi"**）；粒子界面导入导出（Particle Interface）是模块功能非求解器；`special_postpr/special_postpr_particle_2d_monitor.htm` 与 `special_solvopt/special_solvopt_particle_monitor_on_solid.htm` 里的 "Apply" 说明与其他页矛盾（笔误，见底稿 §6）。

## 3. 粒子后处理能力目录（按 6 个任务族，每项仅一个归属）

| 任务族 | 手册条目（代表） | 关键细节 / 出处 |
|---|---|---|
| **F1 粒子轨迹与动画** | Trajectory Plot；Save Video 宏；位图序列导出（待核对）；动画参数 | 轨迹按 Normed Momentum/Gamma/Beta/Velocity/Energy 着色；可动画、可改显示粒子数与时间分辨率；Save Video 支持轨迹与相空间云（`special_postpr/special_postpr_particle_plot_overview.htm`、`common_preloadedmacro/common_preloadedmacro_graphics_save_video.htm`、`common_postpr/common_postpr_field_animation.htm`） |
| **F2 位置、截面与包络** | PIC Position Plot；Particle 2D Monitor 3D 视图；Observable vs Plane Position；Envelope；RMS Emittance；Brightness；Velocity Spread / Beam Divergence / gyrotron Pitch Ratio；Space-charge 与 Current-density 场监视器 | 位置图右下角注给显示量/sample/时间/粒子数/最大值；2D 监视器是粒子与轴对齐/沿曲线监视面的交点（GCS 坐标）；后几项由模板 `Evaluate TRK 2D Monitor` 算（`special_postpr/special_postpr_particle_position_plot.htm`、`special_postpr/special_postpr_particle_monitor.htm`、`special_solvopt/special_solvopt_monitor.htm`、`common_preloadedmacro/common_preloadedmacro_particles_evaluate_particle_monitors_trk.htm`） |
| **F3 相空间、直方图与发射度** | PIC Phase Space Plot；Phase space monitor（Abscissa/Ordinate）；Longitudinal Emittance；Observable vs Observable；Observable as Histogram | PIC 相空间纵/横轴 Type+Component；纵向发射度仅当 position×同分量 velocity 时算（`special_postpr/special_postpr_pic_phase_space_monitor.htm`）；TRK 模板里相空间/直方图是同一对话框的模式切换（`common_preloadedmacro/common_preloadedmacro_particles_evaluate_particle_monitors_trk.htm`） |
| **F4 能量与能谱** | Energy histogram（Particle Monitor on Solid/Background）；1D `Energy`（PIC only）；能量着色（着色量，不单列） | Energy histogram 可设 bin size / min / max、对总时间积分、零碰撞时出全零曲线；**手册没有独立 "Energy spectrum" 图种**（`special_solvopt/special_solvopt_particle_monitor_on_solid.htm`、`special_postpr/special_postpr_particle_plot_overview.htm`） |
| **F5 粒子相关 1D 监视器信号** | Particle vs time；Emission information；二次电子数；MCC 事件数；Solver statistics；Weight Function；Current/Power vs time；Wave-particle power transfer；Particle Source Current；Gun Code Accuracy；Wakefield 四项 | 时域 vs 积分量按求解器分；Current/Power 仅在检测到非零信号时存图；尾场输出见 Wakefield 行（`special_postpr/special_postpr_particle_plot_overview.htm`、`special_solvopt/special_solvopt_particle_monitor_on_solid.htm`、`special_postpr/special_postpr_onedresultview.htm`、`special_overview/special_beams_wakefield_solver_overview.htm`） |
| **F6 导出与外部访问** | Plot Data (ASCII)；PIC 位置/2D 监视器 ASCII 导出；轨迹 ASCII（整份、一段一行）；Particle Export-Import Interface；Particle Reader Objects；Export Image（PNG 等，上限建议 4096 px） | 位置监视器 ASCII 12 列：posXYZ/momXYZ/mass/charge/macro-charge/time/particleID/sourceID；Frame Selection=Current/All；`special_tools/special_tools_export_plot_ascii.htm`、`special_postpr/special_postpr_export_pic_2d_monitor.htm`、`special_solvopt/special_solvopt_particle_export_interface.htm`、`mergedProjects/VBA_3D/special_vbamonitors/particle_reader_objects.htm`、`common_tools/common_tools_exportbmp.htm` |

共享着色量（Display type）：Velocity、Beta、Gamma、Normed Momentum、Energy、Macro Charge（=单粒子电荷×weighting factor，[C]）；Tracking 与 ES-PIC 另有附加量（手册未列全）。出处 `special_postpr/special_postpr_particle_position_plot.htm`。

## 4. CST 面板交互逻辑（手册/教程中的事实，供借鉴而非照搬）

1. **导航树=视图切换器，选中即出图**："The Navigation Tree allows you to switch between different views… the main plot window will show the corresponding plot"；每项有专属右键菜单，树外观随 `Problem Type` 变化，只有已定义的条目才出现（`special_modi/special_modi_treeview.htm`、`common_general/common_general_contextmenu.htm`）。粒子节点命名多套并存：`Trajectories`、`Particle 2D Monitors`、`PIC Position Monitors`、`Particles`（教程与各处页面）。
2. **命令名即分类路径** `选项卡: 组 > 组 > 命令`（如 `Simulation: Monitors > PIC Position Monitor > PIC 2D Monitor`、`Post-Processing: Tools > Result Templates`）。一级是作用域（Simulation/Post-Processing/View/Home），二级随"对象类型 × 求解器"变化：PIC 的 Simulation 只有 PIC Position Monitor，TRK 只有 Particle 2D Monitor（`special_postpr/special_postpr_particle_2d_monitor.htm`、`common_ribbons/3d/simulation_pic_pic.png` vs `common_ribbons/3d/simulation_trk_trk.png`、`common_ribbons/3d/common_ribbons_postprocessing_hf.htm`）。
3. **可用性用"部分激活/灰化"表达**："Depending on the result type, only some of the following … may be active" / "a number of plot types is available from the plot type list"（`special_postpr/special_postpr_pp_onedresults.htm`、`common_postpr/common_postpr_pp_fieldplots.htm`）。
4. **Plot Properties 是一串同级对话框**（`Properties > Particles / Animation / Streamlines / Contour-Iso / Arrows-Bubbles`），各字段按"标识 → 时间 → 空间/物理量 → 过滤 → 执行"排列；`Apply` 取参数保持打开、`Preview` 预览（`special_postpr/special_postpr_particle_position_plot.htm`、`common_postpr/common_postpr_field_animation.htm`、`special_postpr/special_postpr_particle_2d_monitor.htm`）。
5. **教程里的操作**：翻帧用 ←/→ 方向键或动画按钮（`EXP_PD/examplesoverview/pic_solver/transformer_gap_filter.htm`）；`SHIFT+P` 打开模板后处理，`Particles` 组只有一条模板 `Particles / Evaluate TRK 2D Monitor`，一个对话框里折叠"观察量 vs 平面位置 / 观察量 vs 观察量（含直方图）/ 归约与 outlier 裁剪"（`common_preloadedmacro/common_preloadedmacro_particles_evaluate_particle_monitors_trk.htm`、`common_overview/common_overview_template_based_pp_overview.htm`）；结果落 `2D/3D Results`、`1D Results`、`Tables\1D Results`，各求解器示例给出具体节点（`EXP_PD/examplesoverview/tracking_solver/electron_gun.htm`、`EXP_PD/examplesoverview/tracking_solver/field_emitter_tip.htm`、`EXP_PD/examplesoverview/pic_solver/magnetron.htm` 等）。
6. **手册未写清**（不改写为事实）：粒子后处理 Ribbon 真实布局（`common_ribbons/3d/postprocessing_pic.png` 与 `common_ribbons/3d/postprocessing_trk.png` 字节相同、无粒子命令）；Getting Started "Charged Particle Simulation" 分册 PDF 不在副本内；导出/Store View 命令路径与 `Apply` 语义有互相矛盾的页面；完整右键菜单枚举与多选比较行为未找到。

## 5. 我们的面板设计（不 1:1 复刻，2026-12-21 mock v6）

**结构（v6）**：顶栏（打开数据、主题、帮助、停靠↔全屏）· 左栏「文件索引」（来源 → 结果折叠树，停靠态隐藏，用结果下拉）· 中央舞台（顶部「画布 n 个视图 · 对比模式」+「＋ 添加视图」；下面 1–4 个子栏卡片）· 右侧「信息」检视器（读数 → **属性** → 来源与版本 → 警告与说明）。每个子栏有标题/副标题（标题随当前图型变化，如 `三维场 · 电场线`、`出口屏束斑 · 密度 · 5000 粒子`）、自己的 **「展示 ▾」**、**「后处理…」**、标准视角预设、底栏提示与复位、关闭按钮，互相独立。**展示形式**（当前结果怎么画）与**后处理**（对当前结果算什么 / 导出什么）不混在同一个入口里。

**文件树、对比子栏与可调面板（v5 保留）**：

- **来源为父、结果为子**：来源节点显示名称/meta/结果数与折叠箭头；结果节点显示 id、视图、派生徽标；树顶「全部折叠/全部展开」。点箭头只折叠/展开，点来源名选其首个结果并展开，点结果在当前子栏打开并高亮。**当前子栏的结果行高亮，并自动展开所属来源**；每条结果行带子栏编号标签（1…4，当前子栏的标签用强调色）。
- **对比子栏（1–4）**：默认单栏；「＋ 添加视图」按来源分组列出结果（已显示的标「已在子栏显示」），选中后新增子栏并成为当前，达 4 个禁用并提示。两个起用两列网格（停靠态纵向堆叠、每栏 300px 高），每栏可单独关闭；关闭当前栏时当前切到相邻栏。派生/选择结果只作用于当前子栏；视图状态（相机/缩放/图型）按结果记忆（同一结果出现在两栏时共享）。悬停探针各自保留，但读数/属性/溯源/警告只显示当前子栏。
- **当前子栏的联动**：点击子栏（画布或标题行）→ 顶部 2px 强调线 + 标题底色变化、左树对应结果高亮并展开来源、右侧切到该结果；「展示 ▾」锚定在被点子栏的按钮（`aria-expanded` 只标记当前子栏的按钮）；「后处理…」打开弹窗，针对当前子栏结果。`1–9`、`[`/`]`、`R`、`D`、`P` 都只作用于当前子栏。
- **索引栏与信息栏可折叠、可调宽**：各自标题栏的折叠按钮把栏收到 30px 竖条并保留展开按钮；全屏模拟下拖动分隔条调宽（索引栏 180–420px、信息栏 240–480px），双击/Home 复位默认宽度，聚焦分隔条后 ←/→ 每次 16px；窗口过窄时自动收窄以保留画布。画布经 ResizeObserver 重排，数据不变。宽度与折叠状态记在浏览器本地；320 停靠态索引栏隐藏改用结果下拉，信息栏仍保留可折叠条（无宽度拖拽）。

**展示形式（v6 拆分；`D` 或子栏「展示 ▾」）**：轻量浮层，只有「图型」与「显示选项」两组；只改当前视图，不新建结果、不改相机/缩放；TBD 项点击只提示。跨结果跳转（r-4↔r-5 等）不再塞进展示菜单，由文件树 / 添加视图承担。

| 数据类别 | 图型：已实现（当前项 ✓） | 图型：TBD | 显示选项：TBD（示例） |
|---|---|---|---|
| 三维场（r-3 / V02） | 切片+矢量、电场线、等势线、等高线 | 三维等值面（等值阈值） | 多剖切面（≤4）、子体积范围、矢量箭头类型、色标自动/手动·对数·dB |
| 平面场（r-1 / V04）、沿程场（r-2 / V03） | 平面场热力图 / 沿曲线场函数（当前） | 任意剖切面（法向+位置） | 等势线叠加、色标范围 / 切向投影分量、多曲线叠加 |
| 粒子分布（屏 r-4 / V05、相空间 r-5 / V06） | 散点、密度 | 切换相空间轴（x–x′ / y–y′ / z–z′，相空间） | 宏粒子权重/电荷着色、点大小/透明度、色标范围 |
| 粒子轨迹（r-6 / V01） | 能量着色轨迹（当前） | — | 动量/速度/β/γ 着色、粒子传输动画（按采样回放）、按源/粒子 ID 筛选、显示粒子数与时间分辨率 |
| 本机表格（CSV） | 列映射曲线（当前） | 散点 ↔ 折线、多列叠加 | 选择 x/y 列、颜色/线宽 |
| 派生图（r-N） | 当前直方图/线剖 | — | 色标范围（自动/手动）、网格/图例显示 |

共享着色量（能量、动量、速度、β、γ、宏粒子电荷）作为**显示属性**，不单独占图型。注意：**粒子包络**不是显示选项，已移到后处理弹窗的「分析」页；**粒子传输动画**留在展示的「显示选项」。

**后处理弹窗（v6 拆分；`P` 或子栏「后处理…」）**：独立模态弹窗（`role=dialog`、`aria-modal`，宽 `min(720px, 100%)`），不挤在下拉菜单；三个页签，每页是**扁平列表**（不再嵌套多级组），条目显示名称、说明、状态（已实现「生成 →」/ TBD 徽标 +「规划中」）。

- **分析页**：已实现派生分析 + TBD 分析，按当前数据类别过滤。已实现：场 → 直方图 / 线剖；屏/相空间 → x、y、r、x′ 直方图（以及尚无相空间结果时的相空间散点）；轨迹 → 能量 E 直方图；CSV → 每列直方图。TBD：场 → 沿任意路径线剖、通量/环量积分、峰值/宽度自动测量；屏/相空间 → 纵向发射度（z–z′）、发射度演化/时间帧、径向剖面、亮度/束发散角、电流/总电荷、动量分布；轨迹 → **粒子包络（Envelope）**、最大偏转角分布、发射度/Twiss 估计、动量/速度分布、按源的能量谱；CSV → 拟合/峰值、统计摘要、积分/微分。
- **监视器与信号页**：1D 监视器信号（全部 TBD）：场 → 场探针/电压电流/能量功率时程；屏 → 电流功率时程/探针/碰撞事件计数与能损谱；轨迹 → 粒子数 vs 时间/发射体与二次电子/碰撞计数（MCC）/求解器统计；本机表格 → 空态「不提供监视器信号」。
- **导出页**：导出图像（PNG，含来源/单位/色标）、导出绘图数据（ASCII / HDF5）、保存当前视图（Store View），全部 TBD。
- **交互**：点已实现条目 → 关闭弹窗 → 在当前子栏生成带 provenance 的派生结果并选中；点 TBD 条目 → 只 toast「规划中（To be implemented）：…」，弹窗保持打开；派生结果禁用「后处理…」且 `P` 只 toast 说明（分析 DAG 不在本轮范围），属性区给「回到输入 r-N」；弹窗内 Tab 焦点陷阱、Esc / 遮罩 / 关闭按钮关闭、关闭后焦点回到触发按钮；页签可点击或 ←/→ 切换；弹窗打开时其它快捷键被屏蔽；320px 停靠态弹窗宽 295px、无横向溢出。**「展示」浮层与「后处理」弹窗互斥**，不会同时打开。
- **交互规则**：(R1) 展示只改当前视图状态，不新建结果；图型/显示选项不改相机与缩放；(R2) 后处理弹窗只针对当前子栏结果；数据类别过滤条目，不适用的类别不出现（或空态）；(R3) 已实现分析追加 `r-N` 并写 `← 输入 · 方法` provenance；TBD 项不产生任何状态变化；(R4) 派生结果不可再后处理，属性区可回到输入；(R5) 弹窗为模态，键盘操作限制在弹窗内；关闭后恢复焦点；(R6) 无任何 TBD 项在底层有半成品或伪数据。
- **与 CST 的对应（有意差异）**：CST 的 `2D/3D Plot: Plot Type` + `Plot Properties` 对应我们的「展示」；CST `Post-Processing: Tools > Result Templates` 对应「后处理…」的「分析」页；CST `Post-Processing: Exchange` 对应「导出」页。CST 用灰化表达部分不可用、用 OK/Cancel/Apply 模态对话框；我们按数据类别过滤条目、TBD 只提示、点已实现行即执行并关闭、行内「属性」即改即显——这是 320px 侧栏页签下的取舍。CST 模板层（`Evaluate TRK 2D Monitor`）的问题中心思路，落为「分析」页的包络/发射度/直方图等条目（其中 TBD 仍是占位）。
- **求解器映射留白**：mock 只有合成「场 / 屏 / 轨迹 / CSV」四类数据，**不为 PIC/Es-PIC/Wakefield/E-static/B-static/Eigenmode 伪造专属入口**；未来出现「PIC 粒子」等类别时，可在同一「分析」页复用发射度/直方图条目、在「监视器与信号」页复用碰撞/粒子数信号（目前均 TBD）。

## 6. 验证（mock 自检，不是 CST/宿主证据）

**v6 当前形态（2026-12-21）：展示形式与后处理分离；后处理改为分页模态弹窗**。脚本 `runs/scratch/ui-v6-final.mjs`（日志 `ui-v6-final.log`；`ui-v6-probe.mjs` 为早期探针），Chromium headless，1440×900，dsf=2：38 项检查全部通过、`pageerror` 0。

- 结构：每子栏有独立的「展示 ▾」与「后处理…」按钮；旧 `#postmenu` / `.post-btn` / `#view-canvas` 均不存在；文件树、对比子栏、面板折叠/调宽回归通过。
- 展示：r-3 菜单只有「图型」「显示选项」两组（图型 5 项：4 个已实现模式 + 等值面 TBD；显示选项 4 项 TBD），不含直方图/线剖/监视器/导出/包络；点「电场线」→ 标题 `三维场 · 电场线`，`S=14.29` 前后不变，拖拽旋转后 `S=14.29` 仍不变；点 TBD「三维等值面」只 toast、图型不变。r-4 菜单无跨结果跳转项、无分析项；切「密度」标题更新。r-6 菜单为「能量着色轨迹 + 显示选项（动量/速度/β/γ 着色、粒子传输动画、按源/ID 筛选、显示粒子数与时间分辨率）」，**不含粒子包络/直方图/导出**；点 TBD「粒子传输动画」只 toast。
- 后处理弹窗：r-6 打开后是模态弹窗，标题 `后处理`、副标题 `粒子轨迹 · r-6 · 合成轨迹 · 类 GPT 轨迹`，三页 `分析 / 监视器与信号 / 导出`；分析页为「能量 E 直方图 · 全部有效采样（生成 →）」+ 5 个 TBD（粒子包络、最大偏转角、发射度/Twiss、动量/速度分布、按源能量谱），不含传输动画/着色等展示项；点 TBD「粒子包络」→ toast 且弹窗保持打开；监视器页 4 项 TBD、导出页 3 项 TBD；←/→ 切换页；弹窗打开时 `D` 被屏蔽；Esc 关闭并回焦「后处理…」按钮；`P` 打开；点遮罩关闭；点已实现分析 → 关闭弹窗并派生 r-7（仅子栏 2，子栏 1 仍为 r-3，树共 7 结果），派生结果「后处理…」禁用、「展示」仍可用（直方图 + 显示选项），`P` 只 toast 说明。
- r-3 弹窗：分析页 2 个已实现 + 2 个 TBD；连续 Tab 10 次焦点仍在弹窗内；导出页 TBD 点击 toast 且弹窗保持打开；页脚/头部关闭按钮均可关闭。亮色弹窗截图；面板回归（索引栏 30px、拖宽 308px、信息栏 30px）通过；停靠 320px 时 2 个子栏仍为 `293×300`，弹窗 `295×472` 位于窗口内且无横向溢出。
- 截图：`ui-v6-01-display-dark.png`、`ui-v6-02-two-panes-dark.png`、`ui-v6-03-post-analysis-dark.png`、`ui-v6-04-post-monitors-dark.png`、`ui-v6-05-post-light.png`、`ui-v6-06-docked-post-light.png`（均在 `runs/scratch/`）。
- **v6 未验证/边界**：派生结果二次分析（DAG）仍不支持；弹窗条目全部为当前四类合成数据，PIC/Es-PIC/Wakefield 等专属条目未实现；弹窗不记忆上次页签（每次打开回到「分析」）；多子栏布局不持久化、面板宽度仅全屏可拖等 v5 边界不变。

**v5 形态（2026-12-20，文件树 + 对比子栏 + 可折叠/可调宽面板；其单一「后处理」入口已被 v6 拆分，以下为历史自检）**。脚本 `runs/scratch/ui-v5-final.mjs`（日志 `ui-v5-final.log`；`ui-v5-probe.mjs` 为早期探针），Chromium headless，1440×900，dsf=2：37 项检查全部通过、`pageerror` 0。

- 文件树：初始 3 个来源节点、共 6 个结果子树、r-1 选中；来源折叠只隐藏子节点、展开恢复；「全部折叠/全部展开」标签与状态一致；点来源名选首个结果并展开。
- 对比（v5 历史形态，按钮/入口以 v6 为准）：添加视图菜单按 3 个来源分组列出 6 个结果（宽 380px）；添加 r-6 后两子栏画布均为 `418×732 css`，树中 r-3/r-6 带标签 1/2，当前结果 r-6 高亮；折叠场源后点击子栏 1，自动展开来源、高亮 r-3，读数由轨迹切到场（`24.3 GV/m |E| 最大`）；子栏 1 的 XZ 预设与拖拽后 `S=8.82` 不变；子栏 2 悬停命中 `p05 · 采样 142/166`；从子栏 2 派生能量直方图 r-7，子栏 1 仍为 r-3，树高亮 r-7，属性区「派生自 r-6」「回到 r-6」。
- 面板：索引栏折叠到 30px（折叠条与展开按钮可见）再展开回 248px；拖左分隔条 248→312px、双击回 248px；右分隔条方向键 300→332→300px；信息栏折叠为 30px 再展开为 300px；两栏时继续添加到 4 栏后「＋ 添加视图」禁用，关闭两栏回到 2 栏且当前为子栏 2。
- 停靠/回归：320px 停靠态 2 个子栏纵向堆叠（画布 `293×300 css`）、分隔条隐藏、索引栏不显示；信息栏折叠后仍保留可展开条；本机 CSV 追加为第 4 个来源子树（`r-8`）；拖动索引栏到 288px 并折叠信息栏后刷新，两个状态保留；旧单画布与单节点（`#view-canvas`、`#canvas-wrap`、单一 `#btn-post`、来源/结果列表）已移除；`#postmenu` 保留，但改由每个子栏的 `.post-btn` 锚定。
- 截图：`ui-v5-01-single-dark.png`、`ui-v5-02-addmenu-dark.png`、`ui-v5-03-two-panes-dark.png`、`ui-v5-04-two-panes-derived-dark.png`、`ui-v5-05-rail-collapsed-dark.png`、`ui-v5-06-insp-collapsed-dark.png`、`ui-v5-07-two-panes-light.png`、`ui-v5-08-docked-two-panes-light.png`（均在 `runs/scratch/`）。
- **v5 未验证**：多子栏组合不持久化（刷新回到单子栏）；没有子栏拖拽排序、拖放结果到子栏或并排布局模板；两类面板宽度只在全屏模拟可拖；mock 仍不含真实数据/服务；CST 对照见 §7。

**v4 历史形态（2026-12-19）：单画布 + 后处理菜单 + 属性区**。脚本 `runs/scratch/ui-v4-final.mjs`（日志 `ui-v4-final.log`；另有 `ui-v4-probe.mjs/.log`）：

- 结构：旧 `#vol-mode` / `#analysis-select` / `#analysis-sec` 均不存在（`false`）；`#btn-post` 存在；r-1 检视器可见区=读数/来源与版本/警告与说明（属性对该图型隐藏）；画布 `880×759 css → 1760×1518 px`。
- r-3：菜单 4 组（绘制场与势/分析与派生/监视器与信号/图表与导出），139 px 内浮层 `392×763` 不越界；点「电场线」→ 标题 `三维场 · 电场线`、属性区 `种子 7×7 / 线长 80 步`；旋转拖拽 `S=15.08 → 15.08`（不自动缩放）；滑块改 9×9 / 110 步后读数与 provenance 参数行同步；点 TBD「三维等值面」→ toast「规划中（To be implemented）：三维等值面（等值阈值）」，标题仍 `三维场 · 等势线`。
- r-4：菜单 4 组；切「屏束斑 · 密度」→ 标题 `出口屏束斑 · 密度 · 5000 粒子`、参数行 `x–y 密度（44×44）`；点「出口屏相空间」跳 r-5；「x 直方图」派生 r-7（属性区"派生自 r-4 · histogram:v1"、`派生: ← r-4 · histogram:v1`，派生菜单含"回到输入结果 r-4"）。
- r-6（亮色）：菜单「绘制粒子轨迹」组含能量着色轨迹（✓）/动量速度βγ着色/粒子包络/传输动画/按源筛选/显示粒子数与时间分辨率；点「粒子包络」toast `规划中（To be implemented）：粒子包络（Envelope）`，标题不变；悬停 `5.88 MeV · p05 · 采样 160/166`；「能量 E 直方图」派生 r-8；`P` 键开菜单。
- 停靠 320 px：菜单 `304×717`、`right=1433 < window right=1440`，文档/布局无水平溢出，画布 `295×300 → 590×600`；点「等高线」→ `三维场 · 等高线`。本机 CSV（隐藏 input 路径）r-9 菜单含 3 个直方图命令。`pageerror` 0。
- 截图：`ui-v4-01-r3-menu-dark.png`、`ui-v4-02-fieldline-props-dark.png`、`ui-v4-03-r4-menu-dark.png`、`ui-v4-04-derived-dark.png`、`ui-v4-05-r6-menu-light.png`、`ui-v4-06-traj-hover-light.png`、`ui-v4-07-docked-menu-light.png`、`ui-v4-08-csv-menu-light.png`（均在 `runs/scratch/`）。
- **未验证**：CST GUI 实际行为（只读了静态帮助）；`TBD` 功能均未实现；宿主集成、导出、分析服务、真实粒子 reader 仍未实现；FSA 系统选择器在 headless 不可自动化（本机 CSV 用兼容 `<input type=file>` 验证）。

## 7. 研究底稿与引用清单

- `runs/scratch/cst-research/solvers-matrix.md`（78 行）：7 求解器 + 分类、表 B 支持矩阵、手册不一致与 10 条缺口、检索方法；32 个引用路径已存在性校验。
- `runs/scratch/cst-research/postproc-catalog.md`（130 行）：6 任务族目录、共享着色量表、F1–F6 逐项、去重分组建议、未找到项；25 个引用路径校验。
- `runs/scratch/cst-research/ui-interaction.md`（119 行）：教程/示例页清单、导航树与入口、Ribbon/对话框/参数分组、粒子后处理流程、命令分类逻辑、8 条文档缺陷/未证实项。
- 手册副本：`reference/cst-studio-suite-2024-online-help/`（615 MB，14,000 文件；gitignored；本地版权资料不入库）。
- 仍待核对：CST 实际 GUI（尤其粒子 Ribbon/轨迹动画入口）、PIC 相空间横轴能否选动能类型（对话框页 vs VBA 页冲突）、纵向发射度是否适用于 Es-PIC、`Apply`/导出路径的两处互相矛盾页面、Getting Started "Charged Particle Simulation" 分册（PDF 不在副本）。
