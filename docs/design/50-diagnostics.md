# 50 标准物理诊断与科学正确性

> v0.1 专题参考。涉及计算时沿用科学正确性要求。下文算法清单不作为本轮必做项。首轮范围见[产品设计](00-product.md)和[交付计划](70-delivery.md)。

## 1. 通用约定

计算默认用固定版本的完整授权数据与明确 Selection；传输给前端的 LOD 无权改变统计样本。权重必须非负且有定义；带符号电荷另行处理。记 W=Σw_i，μ(a)=Σw_i a_i/W，Cov(a,b)=Σw_i(a_i−μ(a))(b_i−μ(b))/W（默认总体矩，不擅自使用无偏修正）。报告粒子数、权重总和、有效样本数 Neff=W²/Σw²（适用非负权重）、丢失与无效数据处理、单位及误差警告。W=0 返回 EMPTY_SELECTION 或相应错误。采用稳定中心矩计算与 float64 accumulation；并行分块结果在明确容差内一致。

## 2. 首批标准算法

| Operation | 物理定义/必要条件 | 输出/推荐视图 | 验收 |
|---|---|---|---|
| weighted_stats | mean、RMS size = sqrt(Cov(x,x))、quantiles（声明插值定义）；保留维度 | summary、沿程 line | 常数/平移/权重缩放不变量 |
| histogram | 按指定边界 bin，count/weight/density 模式独立；明确边界/溢出 | bins + edges + units | 权重守恒、最后 bin 边界 |
| energy_spectrum | K=(sqrt(1+|p|²/(mc)²)−1)mc²（机械动量；低能稳定实现）或已明确 K 字段 | energy hist、mean/RMS | 静止与已知 gamma、单位等价 |
| geometric_emittance | εx=sqrt(det Cov(x,x′))；x′=px/p_s 仅在适用的局部基底/斜率语义下，p_s=0 处理 | m·rad，phase-space + along s | 已知协方差、线性变换、退化分布 |
| normalized_emittance | εn,x=sqrt(det Cov(x,p_x/(mc)))，机械/正则定义明确且标签区分；不对任意分布直接乘参考 βγ | m·rad、along s | 单位转换、动量约定、非单能测试 |
| twiss | β=Cov(x,x)/ε；α=−Cov(x,x′)/ε；γ=Cov(x′,x′)/ε；仅 ε>0 且采样约定有效 | along s | βγ−α²=1，退化拒绝 |
| track | frozen particle IDs + station order，gap/loss/coverage 明确 | paths/along-line | 顺序改变不影响 ID 连接；无 ID 拒绝 |
| field_slice | grid type/axis/component/frame/stagger 明确，声明插值方法与域外规则 | color map | 常数/线性解析场、轴方向、单位 |
| beam_loss | 粒子状态或跨站稳定 ID、source population；缺记录不等于已证明损失 | loss location/charge/survival | missing 与 lost 区分；不误判注入或重采样 |

P0 强制完成 weighted_stats、histogram/energy_spectrum（至少一种明确输入表示）、normalized_emittance、track、field_slice；其余 P1。单位中 rad 是斜率习惯量纲；图表注明是否为 mechanical projected RMS。存在耦合/螺线管磁场时，projected emittance 不能直接等同本征发射度或不可逆增长；eigenemittance 等需更高阶专门算法及 canonical coordinate 约定。

## 3. 纵向诊断

`slice_stats`：基于明确 z 或 arrival time 的边界；每片报告粒子数量、权重、样本数不足 mask；分别计算 slice emittance、energy spread。`current_profile`：时间 bin 电荷/Δt；空间 bin 只直接得到线电荷密度，转换成电流需要速度及定义，不能默认 c。`energy_chirp`：声明回归模型、坐标、范围、权重；输出 slope、单位、残差，而不是把相关性解释为某一物理元件造成。

`bunching`：空间采样 B(k)=Σw_j exp(i k z_j)/W，b=|B|，频率换算需声明速度或参考坐标；到达时间使用 B(f)=Σw_j exp(i 2π f t_j)/W。保存复振幅实虚部、幅值、频率/波数、坐标和窗函数。比较分群贡献使用复振幅加权求和（不是直接相加各组幅值）；随机均匀相位 shot-noise RMS 约 sqrt(Σw²)/W，适用于独立相位、非负权重条件，非统一显著性阈值。频率网格、窗口、单位、参考相位写入参数；不得把固定时间与固定截面频谱混为一谈。合成均匀相位、单一调制、平移相位、分群复数重组验收。

## 4. 场分析与像差（后续）

`field_integral`: 指定标量分量/路径切向、积分路径、单位、网格插值及域外处理。积分不能未经条件直接当作粒子 kick。`multipole_fit`: 横截面位置、参考半径、坐标系、展开 convention、拟合阶数与残差、条件数。`transport_map_fit`: 明确初/终坐标、参考粒子、数据配对、归一化、阶数、正则化与 held-out residual；高阶拟合不保证保辛，若声称保辛需单独检查。`aberration`: 明确对象/像面与光轴、拟合模型及系数单位，区分球差/色差、耦合和数值误差。

## 5. 诊断记录

结果带 operation+version、exact inputs、选择、物理约定、参数、单位、软件环境、计算精度、数据缺失及 warnings、随机种子（适用）、时间和 actor。原始数据哈希未知时标记 reproducibility unverified；结果图不能作为唯一产物。算法升级产生新 result，不篡改历史结果。对比已公开程序前先做定义对齐，不以数字接近掩盖权重/坐标差异。
