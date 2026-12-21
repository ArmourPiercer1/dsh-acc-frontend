# acc-frontend · 加速器与电子光学结果视图

面向 DSH 的「结果展示与服务」插件（0.2.0 / R6）。Agent 在仿真后交付专业视图；研究者从 DSH
右侧栏「加速器」页签或独立页审查原生场图/屏斑、已发布 PNG 单图、有序图组与历史版本。

## 工具

- `acc_show`：保留 `warpx_field_slice` 与 `gpt_screen_xy` 兼容预设，输出原生视图（网格/点集），
  保留原有字段、状态与拒绝码。
- `acc_services` / `acc_invoke`：统一展示（renderer）与后处理（processor）服务目录，精确
  `id@version`，声明式参数 schema，按输入能力说明可用或不可用原因；服务 handler 只在可信进程内
  绑定，不通过工具或网络下发。
- `acc_publish`：发布已授权环境生成的 PNG 单图或 1–16 张有序图组；真实解码并生成缩略图，固定
  内容版本，按 `requestId` 幂等去重、按 `publicationRef`/`expectedVersionRef` 修订，图组原子提交；
  失败不发布半组。静态图片不产生物理读数。

## 界面

- **共享工作区**：`web/workspace.js` + `web/workspace.css` 实现 v6 风格三栏骨架，右栏 React 外壳
  与独立页外壳只负责挂载。工作区使用 Shadow DOM 隔离宿主样式，自带深/浅主题，并保留宿主
  `--dsw-alias-label-primary` 的 token 映射。宽视口（≥ 900 px）显示左侧「来源→结果」数据树、
  中央画布子栏与右侧读数/属性/来源检视器；窄栏折叠为当前结果下拉 + 下方检视器。
- **数据与子栏**：树按已发布成果与逻辑来源分组，版本按 publication 聚合；当前结果始终保留。最多
  打开 4 个子栏，行尾数字标明该结果所在的子栏；添加、关闭与切换当前子栏均在页内完成。
- **展示与后处理**：子栏标题行提供「展示 ▾」与「后处理…」。菜单/弹窗只从
  `/acc/api/services?inputRef=…` 读取已安装服务；不可用项显示 `CAPABILITY_MISMATCH` 等原因，
  未安装/仅规划项不出现。展示参数应用与后处理运行都经 `POST /acc/api/invoke` 生成带「派生」
  徽标的新 View/Result 并自动选中，原结果不修改。
- **图组与版本**：图组按声明列数展示，不足一行留空；点击子图进入单图查看，返回保留子图位置与
  缩放。版本切换保留当前子图与缩放，旧版有明确徽标；新版本到达只更新列表，不替换当前画面。
- **静态图**：只提供图片查看（缩放/平移/适应窗口/原始像素/图组切换），不显示物理读数、数值处理
  或后处理；原生视图保留读数、探针、来源与显示参数。
- **独立页** `/acc/view?id=…`：按结果 id 打开，使用同一工作区；切换当前结果会更新 `?id=`，旧版
  可直接用 URL 重开。
- **资源**：独立页自包含 CSS，无外部字体/脚本/框架；`plugin/web/*` 是源，`node build-web.mjs`
  生成 `client.js` 与 `viewer/index.html`。

## 安装

```sh
dsh plugin --profile web add github:ArmourPiercer1/dsh-acc-frontend
```

根产品包 `dsh-acc-frontend` 已含预构建客户端与独立页，无需 `prepare` 或 `allowBuilds`。安装包自带
合成 GPT/GDF 示例源；真实来源、可写 `stateDir` 与 Python 解释器（渲染/PNG 解码需要 VTK、easygdf、
Pillow）在 profile 的 `cordis.patch.yml` 中按 `id: acc-frontend` 覆盖。开发环境仍可
`dsh plugin --profile web add link:<repo>/plugin` 链接本地 `plugin/` 包。

## 边界

只接受配置授权的逻辑来源与 `artifact://` 图片引用，拒绝任意路径、URL、脚本或 HTML；错误信息脱敏。
持久化在插件自有 `stateDir`（`state.json`、`catalog.json`、`blobs/`），已发布版本重启可回看；原生
视图为进程内状态。单用户/单配置范围；调用者与工作区隔离、宿主成果引用、跨插件提供方生命周期与
卸载/升级演练仍为 `HOST_SEAM_BLOCKER`，详情见
[84 实施记录](../../docs/design/84-r6-implementation.md)。

安装、配置、工具参数、HTTP 路由与测试命令见 [README](../README.md)。
