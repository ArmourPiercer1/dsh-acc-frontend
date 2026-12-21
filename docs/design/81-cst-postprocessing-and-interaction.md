# 81 · CST Studio Suite 2024 后处理与交互调研（提案）

> 状态：**提案**（调研记录，不证明任何实现）。
> 日期：2026-12-19。依 [AGENTS.md](../../AGENTS.md) / [00 产品](00-product.md) / [30 展示能力](30-workspace-and-ui.md) / [80 UI 升级](80-ui-upgrade.md)。
> 本文只做两件事：把 CST 手册**原文说了什么**记成可核对清单；把其中可借用的交互模式标为**建议**。凡手册没写的，一律进「待核对/补充」，不补脑。
> 后续：求解器×粒子后处理矩阵、教程交互与面板重构见 [82](82-particle-postprocessing-and-panel.md)（2026-12-19）；本文保留为场/粒子后处理总览与早期交互调研。

## 1. 来源与方法

- **手册归属与副本位置**：CST Studio Suite 2024 Online Help（RoboHelp 产出）。副本已在工作区 `reference/cst-studio-suite-2024-online-help/`（工作区相对路径，gitignored；615 MB / 14,000 个文件）。研读在复制前按**同一相对文件树**直接从 WSL 中的 CST 安装目录读取（机器绝对路径不入库、不写入本文件）；下文所有出处均为**相对 Online Help 根目录**的路径，与副本内路径逐字对应，可直接复核。
- **规模与形态**：整目录约 606 MB、5567 个 `.htm*`；其中 3D 主文档 `mergedProjects/3D/` 下 1413 个 `.htm`。页面为 RoboHelp 片段页，无站点地图可依赖，故按目录 + 关键词检索定位。
- **检索方法**：① 用 `find`/`ls` 枚举目录与文件（`mergedProjects/3D/special_postpr`、`common_postpr`、`special_overview`、`common_view`、`common_ribbons` 为主要落点）；② 用 `grep -ril` 在 `.htm` 正文里搜关键词（`particle`/`tracking`/`pic`/`trajectory`/`streamline`/`colorramp`/`plot mode`/`trajectory`/`status bar` 等）；③ 用自写 `python3` 脚本（`html.parser` 子类，`runs/scratch/csthelp_text.py`，仅本地临时产物）把 HTML 转成「标题 / 段落 / 表格行」可读文本，表格按 `| cell | cell |` 还原，`<img>` 记为 `[img:name]`。以下引文均来自该转换后的正文。
- 本次实际依据的文件（相对 Online Help 根目录，均在 `mergedProjects/3D/` 下）：

```
special_postpr/special_postpr_particle_plot_overview.htm
special_postpr/special_postpr_particle_monitor.htm
special_postpr/special_postpr_particle_position_plot.htm
special_postpr/special_postpr_particle_position_monitor.htm
special_postpr/special_postpr_particle_2d_monitor.htm
special_postpr/special_postpr_pic_phase_space_monitor.htm
special_postpr/special_postpr_export_pic_2d_monitor.htm
special_postpr/special_postpr_twothreedresultview.htm
special_postpr/special_postpr_post_processing_views.htm
special_postpr/special_postpr_pp_onedresults.htm
special_postpr/special_postpr_colorramp.htm
special_postpr/special_postpr_colorrampscaling.htm
special_postpr/special_postpr_subvolume.htm
special_postpr/special_postpr_probe_signal_view.htm
special_postpr/special_postpr_pp_colourmap.htm
special_tools/special_tools_export_plot_ascii.htm
special_solvopt/special_solvopt_probe.htm
special_solvopt/special_solvopt_particle_export_interface.htm
special_overview/special_overview_tracking_solver_overview.htm
special_modi/special_modi_postmode.htm
common_postpr/common_postpr_pp_fieldplots.htm
common_postpr/common_postpr_streamline_plot.htm
common_postpr/common_postpr_vplot2d.htm
common_postpr/common_postpr_splot2d.htm
common_postpr/common_postpr_2dscalarspecials.htm
common_postpr/common_postpr_3don2dplane.htm
common_postpr/common_postpr_field_animation.htm
common_postpr/common_postpr_evaluate_field_on_curve.htm
common_struct/common_struct_cutplane.htm
common_overview/common_overview_viewchanging.htm
common_overview/common_overview_picks.htm
common_view/common_view_storeview.htm
common_view/common_view_manage_views.htm
common_view/common_view_viewoptionsspec.htm
common_tools/common_tools_exportbmp.htm
common_ribbons/overview/ribbon_overview.htm
common_ribbons/3d/common_ribbons_2d3dplot.htm
```

> 下文表格「出处」列省略 `mergedProjects/3D/` 前缀，仅写短名；完整路径以本节列表为准。

## 2. CST 后处理能力清单

### 2.1 带电粒子 / Particle Studio / Tracking / PIC 的结果与图型

手册把粒子可视化分成五类，外加求解器自动产生的 1D 结果（`special_postpr_particle_plot_overview.htm`）：

| 能力 | 手册原文/摘录要点 | 出处 |
|---|---|---|
| 轨迹图（Tracking） | “In a trajectory plot the particles' movement is displayed and colored according to the specific type: Normed Momentum / Gamma / Beta / Velocity / Energy”。点击 Trajectory 文件夹同时显示所有源；点单条只显示对应源的飞行路径。“can be animated and the displayed number of particles and time resolution can be changed”。 | `special_postpr_particle_plot_overview.htm` |
| 粒子 2D 监视器图（Tracking） | 监视面为“a number of planes that are aligned to the outer coordinate system axes”，命中粒子被记录并可多种方式后处理。 | 同上；`special_postpr_particle_monitor.htm` |
| 粒子位置图（PIC） | 显示某时刻粒子位置；标记可按 Normed Momentum / Gamma / Beta / Velocity / Energy / Macro Charge 着色；“can be animated and exported to a series of bitmaps”。 | `special_postpr_particle_plot_overview.htm` |
| PIC 相空间图 | 把全部粒子的动力学量对某空间坐标作图，“any plotting combination for abscissa and ordinate can be selected”；每个时刻一张点图；量为 Position / Normed Momentum / Gamma / Beta / Velocity / Energy。纵/横轴量在监视器里定义。 | 同上；`special_postpr_pic_phase_space_monitor.htm` |
| PIC 2D 监视器图 | 2D 平面与全部粒子的交点，落在用户时间窗内的粒子画进同一帧；可按 Normed Momentum / Gamma / Beta / Velocity / Energy / Macro Charge 显示；“can be animated and exported to a series of bitmaps”。 | `special_postpr_particle_plot_overview.htm`；`special_postpr_particle_2d_monitor.htm` |
| 固体/背景上的粒子监视器 | 记录粒子与几何体或背景的碰撞；“Current vs. time / Power vs. time / Energy histogram”；电流与功率图仅在检测到非零信号时存储；二次发射模型另有附加信息。 | `special_postpr_particle_plot_overview.htm` |
| 波-粒功率转移（PIC） | 给出场对粒子的功率 $P_\mathrm{transfer}=\int_V \vec j\cdot\vec E\,dx\,dy\,dz$；解析场与场导入的叠加场不计入。 | 同上 |
| 1D 结果（自动） | 时间相关量（PIC/ES-PIC）与积分量（Tracking）；含 Particle vs time、发射信息、二次电子数、MCC 每种碰撞的事件数、Energy（仅 PIC）、Solver statistics（仅 ES-PIC/Tracking）、Weight Function。 | 同上 |
| 相空间监视器参数 | Abscissa/Ordinate 各自选 Type 与 Component；“For vector quantities, one can select either the component or the magnitude”；可分量者限 Position/Velocity/Beta/Normed Momentum；可设 Start/Step/End Time、按源过滤。 | `special_postpr_pic_phase_space_monitor.htm` |
| 纵向发射度 | 当横纵轴为 position 与 velocity（可互换）且分量相同时，逐帧算纵向发射度，存于 `1D results/PIC Phase Space Monitors/Longitudinal Emittance`；$z'=v_z/\langle v_z\rangle$，$\varepsilon_z=\sqrt{\mathrm{Var}(z)\mathrm{Var}(z')-\mathrm{Cov}(z,z')^2}$。 | 同上 |
| 粒子图显示属性 | `2D/3D Plot: Plot Properties > Properties > Particles`：Display type（Velocity/Beta/Gamma/Normed Momentum/Energy/Macro Charge）、Fixed color、Particle Source 过滤、Point size、Color Ramp…。注明“The Tracking and ES-PIC solver offer additional quantities”。 | `special_postpr_particle_position_plot.htm` |
| 粒子图信息角标 | “Beside the color ramp, additional information is given in the lower right corner”：显示所选 Display type、所选 plot sample、当前时间、粒子数，以及「本样本最大值」与「全部样本最大值」。 | 同上 |
| 2D 监视器图型细分 | ① 3D 可视化（命中点 xy 位置，“presented in absolute coordinates given by the GCS”）；② Plot vs. Plane Position；③ 相空间图（Observable vs. Observable，如穿孔角对位置，“clearly identifies the focusing or defocusing property”）；④ Observable As Histogram（“displays statistical data”，如速度分布）。 | `special_postpr_particle_monitor.htm` |
| 粒子数据导出 | PIC 2D 监视器：`Post-Processing: Exchange > Import/Export > Plot Data (ASCII)`，扩展名默认 `.txt`。粒子位置监视器 ASCII 为“header + data”，共 12 列：`posX,posY,posZ,momX,momY,momZ,mass,charge,macro-charge,time,particleID`；Frame Selection 有 Current / All。 | `special_postpr_export_pic_2d_monitor.htm`；`special_tools_export_plot_ascii.htm` |
| 粒子导出接口 | 用平面 + 横向范围把粒子数据在仿真中自动写到文件；“must be defined before a GUN or tracking simulation is carried out”。 | `special_solvopt_particle_export_interface.htm` |

### 2.2 3D 场可视化（图型 / 色标 / 平面）

| 能力 | 手册原文/摘录要点 | 出处 |
|---|---|---|
| 图型总表 | “Depending on the type of the currently selected result, a number of plot types is available from the plot type list.” 矢量图 = arrow plot 或 fieldline plot；标量图 = contour / carpet / isoline / isosurface。carpet 仅限 2D 结果或剖面；deformation 仅限位移结果。 | `common_postpr_pp_fieldplots.htm` |
| 矢量：箭头/气泡 | 箭头类型 Arrows / Thin Arrows / Light Arrows / Line Arrows / Filled Line Arrows / Cones / Hedgehog；除 Bubbles 外均指向场方向。分布 Grid based / Element based / Surface based；有 Density、Surface Offset。 | `common_postpr_vplot2d.htm` |
| 矢量：流线/场线 | 线型 Tubes 或 Lines，Size 定粗细。播种策略：Field based（“chooses arbitrary high field values, but not necessarily the maximum field values”）、Model based、Interactive plane（“can be moved interactively”）。Plane location 有 Axis / Position / Normal / Scale(u,v)。Seed count “linked to ‘Number of Objects’ slider in the Ribbon”，但 Interactive plane 下不联动。Tracing direction：Forward / Backward / Forward and Backward。 | `common_postpr_streamline_plot.htm` |
| 标量：等值线/等值面 | `Plot Properties > Properties > Contour/Iso`：3D Contour 的 Plot inside/outside field（“unavailable for hex meshes”）；2D Contour 可勾 Show 3D Contour plot、Selected shapes only；Isosurface 用 Iso value 定值；Carpet 用 Scaling 定位移量；Settings… 进 `common_postpr_2dscalarspecials.htm`（plot quality 滑杆、adaptive plot refinement、transparency、show mesh）。 | `common_postpr_splot2d.htm`；`common_postpr_2dscalarspecials.htm` |
| 剖切面（场） | `2D/3D Plot: Sectional View > Fields on Plane`：对 3D 结果生成任意平面切片，“Up to four cross sections can be activated”；法向与位置用 Normal / Position 输入框；激活后“all common 2D plot options are available”。 | `common_postpr_3don2dplane.htm` |
| 剖切面（结构） | `View: Sectional View > Cutting Plane > Properties`：Axis（含 Free）、Position、Normal（“displayed in global coordinate system always”）；Position stepping 有 Automatic / Fixed step / Indexed；剖面上方外观 Hide / Wireframe / Transparent；Show help plane “Available only for field plot mode”；Draw 2D when cutplane is active “Unavailable for field plot mode”。 | `common_struct_cutplane.htm` |
| 子体积限制 | 3D 矢量图可设 `Xmin…Zmax` 子体积；“subvolume has to be inside the bounding box”；Preview 可看采样；Reset 回到包围盒。 | `special_postpr_subvolume.htm` |
| 复值/时域映射 | 频域结果：Instantaneous / Real / Imag. / Maximum / Average / RMS / dB / Phase（并给各量定义表）；时域结果：Instantaneous / Maximum / dB。“only some of the following toolbar icons may be active”。 | `common_postpr_pp_fieldplots.htm` |
| 色标选择 | `View: View Options > Colors > Color Ramp`：Rainbow / Fire / Far Fire / Hot / Phase / Mono；Show color ramp（显示图例）、Invert。注：“if the phase of a field component is plotted, the color mapping switches automatically to the Phase color map. In this case, you cannot select among the described color maps.” | `special_postpr_colorramp.htm` |
| 色标标度 | `Plot Properties > Properties > Color Ramp`：Clamp Range 的 Auto range / Min / Max、Logarithmic、dB；Ticking/Banding 的 Auto tick / Fixed tick count / Fixed step size；Draw contour lines 与 Banding “not available if the ‘Auto tick’ mode is active”；Log 的 Strength、Anchor（可 custom）；dB 的 Unit、Range。 | `special_postpr_colorrampscaling.htm` |
| 默认图型 | 矢量场默认 Arrow plot；标量场默认“Contour plot on the structure's surfaces”；colormap 结果用 2D Colormap plot。 | `special_postpr_twothreedresultview.htm` |
| 2D Colormap 图 | “This visualization mode displays two dimensional matrix like data as color map.” 工具条可用项随结果类型变化：Real Part / Imag. Part / Linear / dB / Phase；外观另在 2D Colormap Plot 对话框中调。 | `special_postpr_pp_colourmap.htm` |
| 动画 | `Plot Properties > Properties > Animation`：Phase/Time、step width（负值为反向）、animation rate、Start/Stop。 | `common_postpr_field_animation.htm` |
| 按曲线取值读数 | `2D/3D Plot: Tools > Evaluate Field on Curve`：可存 1D/3D 结果，或“online by moving a special marker along the curve. The correspondent information is then displayed in the upper left corner of the main plot window”；另给 Integral (Real/Imag) 与 (Mag/Phase)。 | `common_postpr_evaluate_field_on_curve.htm` |
| 探针（时域监视） | `Simulation: Monitors > Field Probe`：在指定位置记录某一场分量，用于瞬态 wakefield 分析；可域内或域外（时域远场探针）。结果进 1D Probe Signal View。 | `special_solvopt_probe.htm`；`special_postpr_probe_signal_view.htm` |

### 2.3 视图 / 相机 / 导出

| 能力 | 手册原文/摘录要点 | 出处 |
|---|---|---|
| 鼠标模式 | `View: Mouse Control > Zoom/Pan/Rotate/Dynamic Zoom/Rotate in Plane`，逐个定义了橡皮筋放大、平移、绕两屏幕轴旋转、上下移动改变缩放（滚轮亦可，“By default the origin for this operation is located in the center of the screen. Optionally, pressing the CTRL key while using the mouse wheel performs a zoom operation around the current mouse pointer location”）、面内旋转。 | `common_overview_viewchanging.htm` |
| 修饰键 | CTRL+拖 = Rotate；SHIFT+拖 = Rotate in Plane；CTRL+SHIFT = Pan；另有 CATIA 兼容中键导航（可在 Preferences 关闭）。 | 同上 |
| 复位 | `Reset View`（或 SPACE）“reset the zoom factor and the view center”；选中部分结构后 `Reset View to Selection`（SHIFT+SPACE）“will zoom to the selected objects”。 | 同上 |
| 标准视角与存视图 | `Select View > Nearest Axis/Front/Back/Left/Right/Top/Bottom`；`Select View > Store View` 存当前视图，之后从下拉恢复。切视图时“transitions ... will be animated”，可用 `View Options > Specials > Animate view` 关闭。 | 同上；`common_view_storeview.htm` |
| 正交投影 / 轴缩放 | `Orthographic View`：用轴测投影代替透视，“objects do not change in size if they are closer to or away from the viewer”；`Axes Scaling` 改 viewing matrix，模型本身不变。 | `common_overview_viewchanging.htm` |
| 视图管理 | `Manage Views...`：Show（多选时“displayed in an animated sequence”）、Rename、Delete、Delete All、Copy、Paste（重名自动加后缀）。 | `common_view_manage_views.htm` |
| 打开项目时的视图 | Preferences 里的 “Restore last user defined view in project” 勾选后，打开含存视图的项目会启用最后存的那个视图。 | `common_view_storeview.htm` |
| 视图选项（性能/默认） | Specials 页：Fast rotation（“During rotation, panning and zooming there will only be a small subset of elements being drawn”）、Frames threshold、Animate view、Vector result default plot（Arrows/Contour）、Hide repetitions（并注明会让域外场求值与 Plot Data (ASCII) 导出返回零值）。 | `common_view_viewoptionsspec.htm` |
| 导出图像 | `View: Exchange > Export Image`：BMP/JPG/PNG；可自定义分辨率（“we do not recommend to use a resolution bigger then 4096px in each dimension”）；Save settings 的宽度也会用于 “Copy View”。 | `common_tools_exportbmp.htm` |
| 导出数据 | `Post-Processing: Exchange > Import/Export > Export > Plot Data (ASCII)`：1D 按曲线分块；2D/3D 可 ASCII 或 HDF5；关键句“The resolution of the data in the exported file corresponds to the resolution specified for the visualization or can be defined in the 2D/3D Plot Data Export dialog after”。HDF5 里每个数据项带 `unit` 属性。 | `special_tools_export_plot_ascii.htm` |

## 3. 交互逻辑（手册明确写了的部分）

1. **模式切换靠 Ribbon 页签 + 上下文页签**。“Switch between the core ribbon tabs: Home, Modeling, Simulation, Post-Processing and View”（`common_ribbons/overview/ribbon_overview.htm`）。2D/3D 图专用页签是**随选择出现**的：“The 2D/3D Plot ribbon tab appears when you click on a 2D or 3D result in the Navigation Tree”（`common_ribbons_2d3dplot.htm`）。后处理总览把结果分成 1D / 2D-3D / Farfield 三类视图（`special_postpr_post_processing_views.htm`、`special_modi_postmode.htm`）。
2. **图型是下拉列表（combobox）而非互斥模式按钮**。“a number of plot types is available from the plot type list”，且**可用项随选中结果类型变化**（`common_postpr_pp_fieldplots.htm`、`special_postpr_twothreedresultview.htm`）。
3. **每种图型有自己独立的属性对话框，靠 Apply 生效**。流线是 `Plot Properties > Properties > Streamlines`、箭头是 `… > Arrows/Bubbles`、标量是 `… > Contour/Iso`、粒子是 `… > Particles`；这些页面写的是 “Apply: Applies any changes to the visualization. Only active if changes have been made.”（各 Plot Properties 页）。手册**没有**写切换图型时相机的行为。
4. **参数是「每个结果类型独立」的**。Clamp Range：“The auto range option can be selected or deselected for each result type (e.g. e-field, h-field, ...) independently”；Plot Unit 同理（`common_postpr_pp_fieldplots.htm`）。
5. **自动/手动标度的显式互斥**：Auto range 打开则“range for the color ramp is automatically scaled to fit the minimum and maximum data values”，关闭后用 Min/Max（`special_postpr_colorrampscaling.htm`）；Smart Scaling 会**主动关掉**自动范围并可能打开对数（`common_postpr_pp_fieldplots.htm`）。这是手册里最接近「no auto scale」的表述。
6. **视图与缩放状态的记忆**：1D 图里写得最直白——“The zoom state of a tree item is remembered until the view is reset. Selecting a different item in the Navigation Tree will not destroy the zoom state of the currently selected tree item.”（`special_postpr_pp_onedresults.htm`）。3D 侧对应的是 Store View / Manage Views 的显式命名保存，以及“Restore last user defined view in project”。
7. **临时接管再恢复**：加曲线标记时“the plot mode (zoom or pan) will be temporarily disabled”，设好标记后“the previous plot mode will be switched on again”（同上）。这是手册里唯一明确的“工具临时夺取鼠标语义”的描述。
8. **读数（probe/readout）有三条不同路径**，不能混为一谈：① 时域探针 = 监视器，产出 1D 曲线（`special_solvopt_probe.htm`）；② 图内在线读数 = 沿曲线移动 marker，信息显示在主绘图窗**左上角**（`common_postpr_evaluate_field_on_curve.htm`）；③ 粒子图信息块在**右下角**，列出 display type / sample / 时间 / 粒子数 / 样本与全局最大值（`special_postpr_particle_position_plot.htm`）。1D 图另有 Measure Point / Curve Marker / Axis Marker 三种光标读数工具（`special_postpr_pp_onedresults.htm`）。
9. **导出**：图像走 `View: Exchange > Export Image`，数据走 `Post-Processing: Exchange > Import/Export > Export > Plot Data (ASCII)`，且导出分辨率默认等于可视化分辨率（见 §2.3）。
10. **选择/高亮的文档化部分**集中在建模拾取（Pick 工具高亮可拾取元素、hover 高亮、Tab 循环、Unpick、矩形拾取只取完全在内者等，`common_overview_picks.htm`）与 View Options 的 Hover selection / Dotted picked faces（`common_view_viewoptionsspec.htm`）。后处理图内的「选中某条曲线/某个粒子」行为，手册只在 1D 侧提到双击曲线或图例可高亮（`special_postpr_pp_onedresults.htm`）。

## 4. 待后期核对/补充（手册未覆盖或只给了半句）

| # | 未说清的问题 | 手册里最可能回答它的章节 |
|---|---|---|
| Q1 | 切换 plot type（如 contour → streamline）时，相机方位/缩放是否保持？ | 各 `Plot Properties > Properties > …` 页均未写；需查 `View: Change View` 与 3D 图工具条的未收录页，或实测 |
| Q2 | 轨迹图“displayed number of particles and time resolution can be changed”——在哪个对话框改？ | `special_postpr_particle_plot_overview.htm` 只给结论；未找到对应 Trajectory Plot 属性页（`special_postpr/` 下无该页） |
| Q3 | 是否有「Fit to view / 适配窗口」命令？ | 只有 `Reset View` / `Reset View to Selection`；「Fit to view」在 `common_view/`、`common_ribbons/3d/` 中无匹配，**推断**其语义等价于 Reset View（标注：推断） |
| Q4 | 视图/相机能否锁定（防止误转）？ | `common_view/`、`common_postpr/`、`special_postpr/` 全库无 “lock view/camera” 匹配 → 手册未记录 |
| Q5 | 3D 图里能否点选某点直接读出该点场值？ | 未见该页；现有文档化路径只有 Evaluate Field on Curve（marker）与 Field Probe（监视器）。**推断**：无「点选读值」 |
| Q6 | 粒子图信息块的具体字段顺序与单位？ | `special_postpr_particle_position_plot.htm` 只列字段名，未给版式 |
| Q7 | 多结果并排（多绘图窗）在 3D 侧是否支持？ | 1D 侧明确支持 `1D Plot: New Plot Window`（`special_postpr_pp_onedresults.htm`）；2D/3D 侧未记录 |
| Q8 | 2D/3D 图导出图像时的坐标轴/色标/来源水印是否有开关？ | `common_tools_exportbmp.htm` 只讲分辨率与格式 |

## 5. 映射到 mock 的现状（2026-12-19 升级后）

对象：`mock/ui-v2/index-v6.html`（评审 mock，合成数据）。原为调研后的建议清单，升级已落地一部分，按现状逐条标注：

| # | CST 模式 | mock 现状（2026-12-19） |
|---|---|---|
| 1 | 图型是随结果变化的列表/下拉 | **已落地**：r-3 有 `#vol-mode` 下拉（切片+矢量 / 电场线 / 等势线 / 等高线）；其余结果仍各自固定图型（V04/V03/V05/V06/V01） |
| 2 | 每图型独立属性，切图型不清相机 | **已落地**（行内化）：`vol-params` 随模式切换；切图型/切参数/旋转均不改相机与缩放；「复位」只归零相机与 zoom |
| 3 | 相机/缩放按结果记忆 | **已落地**：`viewStates` per-result；复位按钮仅对 slice/volume/traj 显示 |
| 4 | 自动 vs 手动标度显式互斥 | **部分**：三维用包围球定标的固定比例（旋转不自动缩放，仅滚轮/复位改变比例）；尚无 auto-range/Min/Max/log/dB/固定刻度数控件 |
| 5 | 粒子图信息块 5 字段 | **部分**：轨迹读数有汇总（着色/能量范围/偏转统计/顺序）与悬停（粒子/采样/E/xyz）；未按 CST 的"显示量/当前时刻/粒子数/本帧最大/全局最大"五行排，mock 无时间帧 |
| 6 | 图像/数据两类导出 | **待做**（与 80 的导出 seam 同项，`HOST_SEAM_BLOCKER`） |
| 7 | 标准视角 + 复位 | **已落地**：等轴/XZ/XY/YZ + 复位 + 双击 + `R`；无"缩放到选择" |
| 8 | 剖切面参数（平面+位置） | **部分**：等势线/等高线用 平面(XZ/YZ/XY) + 位置 滑块；切片模式无剖切面参数；未做「最多 4 个剖面」上限 |
| 9 | 箭头 zoom-adaptive | **未做**：矢量箭头为世界空间固定长度（与缩放同比例变化） |
| 10 | 临时接管鼠标再恢复 | **部分**：悬停读数不占拖拽；未实现"放种子点/点选探针"的临时接管 |

仍待评审采纳：3D 色标自动/手动标度控件、图像/数据导出、缩放到选择、zoom-adaptive 箭头、点选探针、粒子图五行信息块；以及「切换图型时相机行为」的 CST 实测核对（Q1）。

## 6. 后期补充清单

- [ ] **补读 Q1/Q2/Q4/Q5**：Trajectory Plot 属性页是否真的不存在（可能位于 `resource/` 或 `mergedProjects/3D/special_solvopt/` 的其他命名下）；建议按 `whxdata`/`whgdata` 索引文件反查 TOC，避免只靠文件名猜。
- [ ] **把本文所有引文做一次逐页复核**（本次为 `grep` 定位 + HTML→text 抽样，未逐页通读 1413 个 3D 页）。
- [ ] 待 `reference/cst-studio-suite-2024-online-help/` 副本就位后，用同一相对路径重跑一次提取脚本，确认无版本差异（手册内页脚统一写 `CST Studio Suite 2024`）。
- [ ] 补「Farfield View 的 Plot Mode」一节：本次只 grep 到 “plot mode” 出现在 `special_postpr_farfieldview.htm` 等 farfield 系列页（未逐页读），未取到可引用条款；2D Colormap 已补入 §2.2，但其对话框细节（`special_postpr_pp_colourmap_dialog.htm`）尚未取条款。
- [ ] 核对「粒子轨迹」是否需要在 demo 中用 **粒子 ID + epoch 连段**（80 §4 V01 的要求），与 CST 轨迹图「按源过滤 + 可调显示粒子数」的语义差异要写进 V01 规范。
- [ ] 本文的 10 条映射建议需在评审中逐条裁决「采纳 / 不采纳 / 待定」，裁决结果记入 [decisions](decisions.md)，不在本文直接改实现。
