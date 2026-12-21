/* Shared browser workspace for the right-rail tab and the standalone viewer.
 * Built after core.js; expects ACC_WORKSPACE_CSS to be injected by build-web.mjs.
 * All data, services and images come from the same-origin /acc/api routes.
 */
const AccWorkspace = (() => {
  'use strict'

  const WIDE_BREAKPOINT = 900
  const POLL_MS = 4000

  const texts = {
    zh: {
      'tab.title': '加速器',
      'guide.title': '加速器结果视图',
      'guide.description': '交互查看 WarpX 场切片、GPT 屏斑、版本化图组与发布图片',
      'brand.title': '加速器结果',
      'brand.sub': 'ACC · Result Viewer',
      'action.refresh': '刷新',
      'action.theme': '切换明暗主题',
      'action.help': '使用说明',
      'action.close': '关闭',
      'action.show': '展示',
      'action.postprocess': '后处理…',
      'action.apply': '应用',
      'action.applyView': '应用为新视图',
      'action.working': '运行中…',
      'action.reset': '复位视图',
      'action.fit': '适应窗口',
      'action.original': '原始像素',
      'action.zoomIn': '放大',
      'action.zoomOut': '缩小',
      'action.backToGroup': '返回图组',
      'action.loadMore': '加载更早成果',
      'action.loadingMore': '加载中…',
      'action.openStandalone': '在独立页打开 ↗',
      'tree.title': '数据索引',
      'tree.hint': '点结果行打开 · 行尾数字=子栏',
      'tree.note': '点结果行在当前子栏打开；行尾数字表示已在哪些子栏显示。',
      'tree.allExpand': '全部展开',
      'tree.allCollapse': '全部折叠',
      'tree.countPrefix': '',
      'tree.countMiddle': ' 来源 · ',
      'tree.countSuffix': ' 结果',
      'tree.publications': '已发布成果 · PNG',
      'tree.publicationsMeta': '宿主受控存储 · 版本化图片',
      'tree.unlinked': '未关联运行',
      'tree.loading': '正在读取数据索引…',
      'tree.empty': '还没有结果。让 Agent 调用 acc_show、acc_invoke 或 acc_publish，结果会出现在这里。',
      'tree.offline': '结果服务没有响应（/acc/api/results）。当前画面保留，恢复后会自动刷新。',
      'tree.more': '加载更早成果',
      'tree.current': '当前结果',
      'stage.title': '画布',
      'stage.countPrefix': '',
      'stage.countSuffix': ' 个子栏 · 上限 4',
      'stage.tip': '点结果行或画布切换当前视图；右侧检视器跟随当前视图',
      'stage.add': '＋ 添加视图',
      'stage.addTitle': '添加对比子栏（最多 4 个）',
      'stage.newPrefix': '有新结果 ',
      'stage.newSuffix': ' 条 · 当前视图未切换',
      'pane.title': '加速器结果',
      'pane.loading': '读取中…',
      'pane.close': '关闭子栏',
      'pane.noDisplay': '已生成，尚未选择展示方式',
      'pane.noDisplayHint': '先点「展示 ▾」选择可用的展示服务，或直接点「后处理…」运行可用 processor。',
      'pane.chooseDisplay': '选择展示方式',
      'pane.pending': '渲染中，完成后会在这里出现。',
      'pane.failed': '渲染失败',
      'pane.unavailable': '当前不可用',
      'pane.empty': '还没有结果。',
      'pane.offline': '结果服务没有响应；当前画面暂时保留。',
      'pane.loadingData': '读取原生视图数据…',
      'pane.dataUnavailable': '原生视图的数据读取失败。',
      'pane.imageUnavailable': '图片无法加载。',
      'pane.assetMissing': '原图或缩略图缺失，该版本暂不可预览。',
      'pane.figures': '图',
      'pane.columns': '列',
      'pane.resultHint': '未选择展示方式；可先选展示，或运行后处理',
      'pane.nativeHint': '滚轮缩放 · 拖拽平移 · 双击复位 · 悬停读数',
      'pane.figureHint': '静态图：仅图片查看；不提供物理读数或数值处理',
      'pane.gridHint': '按列展示 · 不足一行留空 · 点击子图放大，返回图组保留选中位置与缩放',
      'state.ok': '就绪',
      'state.accepted': '渲染中',
      'state.failed': '失败',
      'state.unavailable': '不可用',
      'state.loading': '读取中',
      'kind.native_view': '原生视图',
      'kind.image': '图片',
      'kind.figure_group': '图组',
      'kind.result': '结果',
      'badge.derived': '派生',
      'badge.noPreview': '未预览',
      'badge.old': '旧版',
      'badge.latest': '最新',
      'badge.mismatch': '输入不匹配',
      'inspector.title': '检视',
      'readings.title': '读数',
      'readings.sub': '悬停 / 采样',
      'readings.staticNote': '静态图片只提供图片查看；不提供物理读数、数值处理或后处理。可在画布中切换子图与版本。',
      'readings.range': '场范围',
      'readings.grid': '网格',
      'readings.space': '空间范围',
      'readings.time': '时间',
      'readings.cursor': '光标',
      'readings.fieldPeak': '峰值',
      'readings.hover': '悬停读数',
      'readings.valid': '有效记录',
      'readings.points': '点',
      'readings.total': '共',
      'readings.excluded': '排除记录',
      'readings.screen': '屏位置',
      'readings.xRange': 'x 范围',
      'readings.yRange': 'y 范围',
      'readings.nearest': '最近采样点',
      'readings.rows': '行数',
      'readings.columns': '列',
      'readings.dataSource': '数据来源',
      'readings.table': '表格',
      'readings.resultNote': '这个 Result 尚未选择展示方式；读数会在展示后出现。',
      'readings.noData': '没有可显示的读数。',
      'readings.loading': '读取中…',
      'props.title': '属性',
      'props.sub': '展示 / 视图',
      'props.display': '展示服务',
      'props.provider': '提供方',
      'props.noParams': '此展示服务没有可调参数（schema 为空）。',
      'props.applyNote': '展示服务只改变当前视图的呈现；应用参数会创建新视图，不改动物理结果。',
      'props.applyHint': '修改参数后点「应用为新视图」；不会修改原视图。',
      'props.resultNoDisplay': '尚未选择展示服务。可应用：',
      'props.staticNote': '静态图只提供图片查看：不应用 renderer 服务，不提供物理读数、数值处理或后处理。',
      'props.loading': '读取服务目录…',
      'props.serviceMissing': '当前展示服务不在服务目录中，或目录尚未加载。',
      'props.type': '类型',
      'props.version': '版本',
      'props.layout': '布局',
      'props.currentFigure': '当前子图',
      'props.size': '尺寸',
      'props.publication': '发布引用',
      'props.figureGroup': '图组（静态图片）',
      'props.image': '图片（静态图片）',
      'props.rendererUnavailable': '当前展示服务已停用或不可用。',
      'props.applyError': '应用失败',
      'provenance.title': '来源与版本',
      'provenance.sub': 'provenance',
      'provenance.result': '结果',
      'provenance.source': '来源',
      'provenance.version': '版本',
      'provenance.data': '数据',
      'provenance.display': '展示',
      'provenance.derived': '派生',
      'provenance.publication': '发布引用',
      'provenance.unlinked': '未关联运行',
      'provenance.none': '未选择展示方式',
      'provenance.openStandalone': '在独立页打开 ↗',
      'warnings.title': '警告与说明',
      'warnings.none': '无警告。',
      'display.title': '展示',
      'display.current': '当前',
      'display.available': '可应用的展示服务',
      'display.unavailable': '已安装，但缺少匹配输入',
      'display.noAvailable': '没有可应用到此输入类型的 renderer。',
      'display.footer': '只列出已安装服务。选择展示会创建新视图；参数在右侧「属性」区调整。',
      'display.staticCurrent': '当前展示',
      'display.staticTitle': '图片查看',
      'display.staticSub': '静态图片只读展示；不提供物理读数、数值处理或 renderer 服务。',
      'display.staticFooter': '静态图片只提供图片查看；无数据依据的读数、数值处理和后处理保持禁用。',
      'display.loading': '读取服务目录…',
      'display.error': '服务目录读取失败',
      'post.title': '后处理',
      'post.sub': '当前结果与关联来源',
      'post.intro': '选择一个 processor 并填写参数；运行会生成带来源的新结果，并在当前子栏打开；原结果不修改。只列已安装服务。',
      'post.available': '可运行',
      'post.unavailable': '已安装，但当前不适用',
      'post.noAvailable': '当前输入没有可运行的后处理服务。',
      'post.run': '运行并生成结果',
      'post.working': '运行中…',
      'post.footer': '运行成功后自动打开新结果；原结果保留。仅显示已安装服务。',
      'post.loading': '读取服务目录…',
      'post.staticTitle': '静态图片只提供图片查看。',
      'post.staticNote': '不提供物理读数、数值处理或派生结果，因此「后处理…」下没有可运行的服务；也不会显示未安装或规划中的菜单项。请选择原生视图或 Result 体验后处理。',
      'post.staticFooter': '静态图片禁用数值后处理。',
      'post.inputResult': '作用于当前结果',
      'post.inputSource': '作用于关联来源',
      'post.error': '运行失败',
      'serviceUnavailable': '需要不同的输入',
      'post.currentResult': '当前结果',
      'post.relatedSource': '关联来源',
      'menu.addTitle': '添加视图',
      'menu.addKindPrefix': ' / 4 个子栏',
      'menu.addEmpty': '没有可用结果。',
      'menu.addFooter': '点击结果加入对比；已在子栏中的结果会切换焦点。最多同时 4 个子栏。',
      'menu.added': '已添加子栏',
      'menu.inPane': '已在子栏',
      'menu.loading': '读取中…',
      'menu.noServices': '没有可用服务。',
      'empty.description': '还没有结果。让 Agent 调用 acc_show、acc_invoke 或 acc_publish，结果会出现在这里。',
      'offline.text': '结果服务没有响应（/acc/api/results）。当前画面保留，恢复后会自动刷新。',
      'offline.retry': '重试',
      'toast.displayApplied': '展示方式已应用',
      'toast.derived': '已生成结果',
      'toast.derivedTitle': '已生成新结果：',
      'toast.appliedTitle': '展示参数已应用',
      'toast.maxPanes': '最多同时 4 个子栏',
      'toast.loadFailed': '读取更早成果失败',
      'help.title': '三步使用',
      'help.stepData': '选数据',
      'help.stepDataHint': '左树点结果行 / 窄栏用结果下拉',
      'help.stepDisplay': '选展示方式',
      'help.stepDisplayHint': '子栏「展示 ▾」',
      'help.stepPost': '快捷后处理',
      'help.stepPostHint': '子栏「后处理…」',
      'help.flow': '「展示」只选择 renderer 和调整绘制参数，不修改结果数据；应用参数会创建一个新视图。「后处理」运行 processor，生成带来源的新结果，并自动在当前子栏打开；原结果保留。',
      'help.servicesTitle': '服务目录怎么读',
      'help.servicesNote': '菜单只列已安装服务。可用项可直接应用；已安装但缺少匹配输入的项会标出 CAPABILITY_MISMATCH 及原因。没有未安装或规划中的项目。静态图片只提供图片查看，不提供物理读数或数值处理。',
      'help.keysTitle': '快捷键',
      'help.keyData': '按左树顺序选结果',
      'help.keyDisplay': '展示',
      'help.keyPost': '后处理',
      'help.keyReset': '复位视图',
      'help.keyTheme': '主题',
      'help.keyClose': '关闭浮层',
      'help.footer': '正式页签与独立页共用同一套服务目录和后端接口；所有数据与图片都来自本机受控 API。',
      'help.close': '关闭',
      'standalone.opened': '已打开独立页',
    },
    en: {
      'tab.title': 'Accelerator',
      'guide.title': 'Accelerator result view',
      'guide.description': 'Inspect WarpX slices, GPT screen spots, versioned figure groups and published images',
      'brand.title': 'Accelerator results',
      'brand.sub': 'ACC · Result Viewer',
      'action.refresh': 'Refresh',
      'action.theme': 'Toggle theme',
      'action.help': 'Help',
      'action.close': 'Close',
      'action.show': 'Display',
      'action.postprocess': 'Post-process…',
      'action.apply': 'Apply',
      'action.applyView': 'Apply as new view',
      'action.working': 'Running…',
      'action.reset': 'Reset view',
      'action.fit': 'Fit',
      'action.original': '100%',
      'action.zoomIn': 'Zoom in',
      'action.zoomOut': 'Zoom out',
      'action.backToGroup': 'Back to group',
      'action.loadMore': 'Earlier results',
      'action.loadingMore': 'Loading…',
      'action.openStandalone': 'Open standalone ↗',
      'tree.title': 'Data index',
      'tree.hint': 'Click a result · numbers = panes',
      'tree.note': 'Click a result row to open it in the current pane; trailing numbers show which panes already display it.',
      'tree.allExpand': 'Expand all',
      'tree.allCollapse': 'Collapse all',
      'tree.countPrefix': '',
      'tree.countMiddle': ' sources · ',
      'tree.countSuffix': ' results',
      'tree.publications': 'Published figures · PNG',
      'tree.publicationsMeta': 'host-controlled storage · versioned images',
      'tree.unlinked': 'Not linked to a run',
      'tree.loading': 'Reading data index…',
      'tree.empty': 'No result yet. Ask the Agent to call acc_show, acc_invoke or acc_publish.',
      'tree.offline': 'The results service does not answer (/acc/api/results). The current view is kept until it recovers.',
      'tree.more': 'Earlier results',
      'tree.current': 'Current result',
      'stage.title': 'Canvas',
      'stage.countPrefix': '',
      'stage.countSuffix': ' panes · up to 4',
      'stage.tip': 'Click a result or pane to switch the current view; the inspector follows it',
      'stage.add': '＋ Add view',
      'stage.addTitle': 'Add a comparison pane (up to 4)',
      'stage.newPrefix': 'New results: ',
      'stage.newSuffix': ' · current view kept',
      'pane.title': 'Accelerator results',
      'pane.loading': 'Reading…',
      'pane.close': 'Close pane',
      'pane.noDisplay': 'Generated, but no display is selected',
      'pane.noDisplayHint': 'Use “Display ▾” to choose an available renderer, or “Post-process…” to run an available processor.',
      'pane.chooseDisplay': 'Choose display',
      'pane.pending': 'Rendering; it will appear here when ready.',
      'pane.failed': 'Render failed',
      'pane.unavailable': 'Unavailable',
      'pane.empty': 'No result yet.',
      'pane.offline': 'The results service does not answer; the current view is kept.',
      'pane.loadingData': 'Reading native view data…',
      'pane.dataUnavailable': 'Reading the native view data failed.',
      'pane.imageUnavailable': 'The image could not be loaded.',
      'pane.assetMissing': 'The original image or thumbnail is missing; this version cannot be previewed.',
      'pane.figures': 'figures',
      'pane.columns': 'columns',
      'pane.resultHint': 'No display selected; choose a display or run post-processing',
      'pane.nativeHint': 'wheel to zoom · drag to pan · double-click to reset · hover to read',
      'pane.figureHint': 'Static figure: image view only; no physical readings or numeric processing',
      'pane.gridHint': 'Shown by columns · empty cells stay blank · click a figure to enlarge; returning keeps the active cell and zoom',
      'state.ok': 'ready',
      'state.accepted': 'rendering',
      'state.failed': 'failed',
      'state.unavailable': 'unavailable',
      'state.loading': 'loading',
      'kind.native_view': 'Native view',
      'kind.image': 'Image',
      'kind.figure_group': 'Figure group',
      'kind.result': 'Result',
      'badge.derived': 'derived',
      'badge.noPreview': 'no preview',
      'badge.old': 'older',
      'badge.latest': 'latest',
      'badge.mismatch': 'input mismatch',
      'inspector.title': 'Inspector',
      'readings.title': 'Readings',
      'readings.sub': 'hover / sampled',
      'readings.staticNote': 'Static figures provide image viewing only: no physical readings, numeric processing or post-processing. Switch sub-figures and versions on the canvas.',
      'readings.range': 'Field range',
      'readings.grid': 'Grid',
      'readings.space': 'Spatial range',
      'readings.time': 'Time',
      'readings.cursor': 'Cursor',
      'readings.fieldPeak': 'peak',
      'readings.hover': 'hover reading',
      'readings.valid': 'Valid records',
      'readings.points': 'points',
      'readings.total': 'total',
      'readings.excluded': 'Excluded records',
      'readings.screen': 'Screen position',
      'readings.xRange': 'x range',
      'readings.yRange': 'y range',
      'readings.nearest': 'nearest sample',
      'readings.rows': 'Rows',
      'readings.columns': 'Columns',
      'readings.dataSource': 'Data source',
      'readings.table': 'Table',
      'readings.resultNote': 'This Result has no display selected yet; readings appear after a display is chosen.',
      'readings.noData': 'No readings to show.',
      'readings.loading': 'Reading…',
      'props.title': 'Properties',
      'props.sub': 'display / view',
      'props.display': 'Display service',
      'props.provider': 'Provider',
      'props.noParams': 'This display service has no adjustable parameters (empty schema).',
      'props.applyNote': 'The display service changes only the current view. Applying parameters creates a new view; it does not change physical results.',
      'props.applyHint': 'Change parameters, then “Apply as new view”; the original view is preserved.',
      'props.resultNoDisplay': 'No display service selected. Available:',
      'props.staticNote': 'Static figures provide image viewing only: no renderer service, physical readings, numeric processing or post-processing.',
      'props.loading': 'Reading service catalog…',
      'props.serviceMissing': 'The current display service is not in the catalog yet.',
      'props.type': 'Type',
      'props.version': 'Version',
      'props.layout': 'Layout',
      'props.currentFigure': 'Current figure',
      'props.size': 'Size',
      'props.publication': 'Publication',
      'props.figureGroup': 'Figure group (static image)',
      'props.image': 'Image (static image)',
      'props.rendererUnavailable': 'The current display service is disabled or unavailable.',
      'props.applyError': 'Apply failed',
      'provenance.title': 'Source & version',
      'provenance.sub': 'provenance',
      'provenance.result': 'Result',
      'provenance.source': 'Source',
      'provenance.version': 'Version',
      'provenance.data': 'Data',
      'provenance.display': 'Display',
      'provenance.derived': 'Derived',
      'provenance.publication': 'Publication',
      'provenance.unlinked': 'Not linked to a run',
      'provenance.none': 'No display selected',
      'provenance.openStandalone': 'Open standalone ↗',
      'warnings.title': 'Warnings & notes',
      'warnings.none': 'No warnings.',
      'display.title': 'Display',
      'display.current': 'current',
      'display.available': 'Applicable display services',
      'display.unavailable': 'Installed, but needs a different input',
      'display.noAvailable': 'No renderer applies to this input type.',
      'display.footer': 'Installed services only. Choosing a display creates a new view; adjust its parameters in the inspector.',
      'display.staticCurrent': 'Current display',
      'display.staticTitle': 'Image view',
      'display.staticSub': 'Static image read-only; no physical readings, numeric processing or renderer service.',
      'display.staticFooter': 'Static figures provide image viewing only; numeric processing and post-processing stay disabled.',
      'display.loading': 'Reading service catalog…',
      'display.error': 'Service catalog failed',
      'post.title': 'Post-process',
      'post.sub': 'current result and linked source',
      'post.intro': 'Choose a processor and its parameters; running creates a new result with provenance and opens it in the current pane. The original result is preserved. Installed services only.',
      'post.available': 'Runnable',
      'post.unavailable': 'Installed, but not applicable here',
      'post.noAvailable': 'No post-processing service applies to the current input.',
      'post.run': 'Run and create result',
      'post.working': 'Running…',
      'post.footer': 'The new result opens automatically; the original is preserved. Installed services only.',
      'post.loading': 'Reading service catalog…',
      'post.staticTitle': 'Static figures provide image viewing only.',
      'post.staticNote': 'No physical readings, numeric processing or derived results are available, so no post-processing service is listed. Choose a native view or a Result to use post-processing.',
      'post.staticFooter': 'Numeric post-processing is disabled for static figures.',
      'post.inputResult': 'Current result',
      'post.inputSource': 'Linked source',
      'post.error': 'Run failed',
      'serviceUnavailable': 'needs a different input',
      'post.currentResult': 'Current result',
      'post.relatedSource': 'Linked source',
      'menu.addTitle': 'Add view',
      'menu.addKindPrefix': ' / 4 panes',
      'menu.addEmpty': 'No available result.',
      'menu.addFooter': 'Click a result to compare; a result already in a pane switches focus to it. At most 4 panes.',
      'menu.added': 'Pane added',
      'menu.inPane': 'in pane',
      'menu.loading': 'Loading…',
      'menu.noServices': 'No available service.',
      'empty.description': 'No result yet. Ask the Agent to call acc_show, acc_invoke or acc_publish.',
      'offline.text': 'The results service does not answer (/acc/api/results). The current view is kept until it recovers.',
      'offline.retry': 'Retry',
      'toast.displayApplied': 'Display applied',
      'toast.derived': 'Result created',
      'toast.derivedTitle': 'New result: ',
      'toast.appliedTitle': 'Display parameters applied',
      'toast.maxPanes': 'At most 4 panes',
      'toast.loadFailed': 'Reading earlier results failed',
      'help.title': 'Three steps',
      'help.stepData': 'Select data',
      'help.stepDataHint': 'click a result in the tree / use the result dropdown in a narrow rail',
      'help.stepDisplay': 'Choose a display',
      'help.stepDisplayHint': '“Display ▾” on a pane',
      'help.stepPost': 'Quick post-processing',
      'help.stepPostHint': '“Post-process…” on a pane',
      'help.flow': '“Display” selects a renderer and its drawing parameters without changing result data; applying parameters creates a new view. “Post-process” runs a processor, creates a new result with provenance and opens it in the current pane; the original is preserved.',
      'help.servicesTitle': 'Reading the service catalog',
      'help.servicesNote': 'Menus list installed services only. Available items can be applied; installed items with missing inputs show CAPABILITY_MISMATCH and the reason. No uninstalled or planned entries are shown. Static figures are image-view only.',
      'help.keysTitle': 'Keyboard shortcuts',
      'help.keyData': 'select results in tree order',
      'help.keyDisplay': 'display',
      'help.keyPost': 'post-process',
      'help.keyReset': 'reset view',
      'help.keyTheme': 'theme',
      'help.keyClose': 'close overlays',
      'help.footer': 'The right-rail tab and standalone page share the same service catalog and API. All data and images come from the local controlled API.',
      'help.close': 'Close',
      'standalone.opened': 'Standalone page opened',
    },
  }

  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
  const isFigure = (item) => item && (item.kind === 'image' || item.kind === 'figure_group')
  const isNative = (item) => item && item.kind === 'native_view'
  const isResult = (item) => item && item.kind === 'result'
  const shortHash = (hash) => {
    const s = String(hash ?? '').replace(/^sha256:/, '')
    return s ? `sha256:${s.slice(0, 10)}…` : '—'
  }
  const fmt = (v) => AccCore.fmt(v)
  const fmtShort = (v) => AccCore.fmtShort(v)
  const fmtUnit = (value, unit) => {
    if (!Number.isFinite(value)) return { v: '—', u: unit || '' }
    const a = Math.abs(value)
    if (a !== 0 && a >= 1e9) return { v: AccCore.fmt(value / 1e9), u: `G${unit || ''}` }
    if (a !== 0 && a >= 1e6) return { v: AccCore.fmt(value / 1e6), u: `M${unit || ''}` }
    if (a !== 0 && a >= 1e3) return { v: AccCore.fmt(value / 1e3), u: `k${unit || ''}` }
    return { v: AccCore.fmt(value), u: unit || '' }
  }
  const cloneVisual = (v) => ({ subIndex: v.subIndex, view: { ...v.view }, singleMode: !!v.singleMode })
  const defaultVisual = () => ({ subIndex: 0, view: { mode: 'fit', scale: 1, panX: 0, panY: 0 }, singleMode: false })
  const safeAsset = (url) => (typeof url === 'string' && url.startsWith('/acc/api/assets/') ? url : '')
  const icon = {
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4.5V11h-6.5"/></svg>',
    theme: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 0 0 17z" fill="currentColor" stroke="none"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M9.4 9.4a2.6 2.6 0 1 1 3.8 2.3c-.9.5-1.2 1-1.2 1.9"/><circle cx="12" cy="16.6" r=".8" fill="currentColor" stroke="none"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 3.5 19h17z"/><path d="M12 9.5v4.2"/><circle cx="12" cy="16.4" r=".7" fill="currentColor" stroke="none"/></svg>',
  }

  function mount(config) {
    const root = config && config.root
    if (!root) throw new Error('AccWorkspace.mount requires a root element')
    const tRaw = typeof config.t === 'function' ? config.t : (key) => texts.zh[key] ?? key
    const t = (key) => {
      const value = tRaw(key)
      return value === key ? (texts.zh[key] ?? key) : value
    }
    const standalone = !!config.standalone
    const initialId = typeof config.initialId === 'string' ? config.initialId : ''
    const notifySelect = typeof config.onSelect === 'function' ? config.onSelect : null
    const openStandalone = typeof config.openStandalone === 'function'
      ? config.openStandalone
      : (id) => { try { window.open(`/acc/view?id=${encodeURIComponent(id)}`, '_blank', 'noopener') } catch { /* optional */ } }

    /* Inject the workspace stylesheet into the enclosing shadow root (or head). */
    const rootNode = root.getRootNode()
    if (typeof ACC_WORKSPACE_CSS === 'string' && ACC_WORKSPACE_CSS) {
      const existing = typeof rootNode.querySelector === 'function' ? rootNode.querySelector('style[data-acc-workspace]') : null
      if (!existing) {
        const style = document.createElement('style')
        style.setAttribute('data-acc-workspace', '')
        style.textContent = ACC_WORKSPACE_CSS
        if (rootNode instanceof ShadowRoot) rootNode.appendChild(style)
        else document.head.appendChild(style)
      }
    }
    root.classList.add('acc-ws')
    root.setAttribute('data-acc-pane', '')
    root.style.height = '100%'
    root.style.minHeight = '0'
    root.tabIndex = -1

    const themeKey = 'acc-workspace-theme'
    let theme = 'dark'
    try { const stored = window.localStorage.getItem(themeKey); if (stored === 'light' || stored === 'dark') theme = stored } catch { /* optional */ }
    let alive = true
    let pollTimer = null
    let listRefreshing = null
    let lastListSig = ''
    let paneRefreshScheduled = false
    let inspectorScheduled = false
    let refreshPending = false

    const rootMarkup = `
      <div class="shell">
        <div class="window" id="window">
          <header class="topbar">
            <div class="brand">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M2.5 12h19"/><path d="M12 3.5c3.1 2.4 3.1 14.1 0 17"/><path d="M12 3.5c-3.1 2.4-3.1 14.1 0 17"/></svg>
              <span class="brand-name">${esc(t('brand.title'))}</span>
              <span class="brand-sub">${esc(t('brand.sub'))}</span>
            </div>
            <div class="topbar-actions">
              <button class="iconbtn" type="button" data-action="refresh" title="${esc(t('action.refresh'))}" aria-label="${esc(t('action.refresh'))}">${icon.refresh}</button>
              <button class="iconbtn" type="button" data-action="theme" title="${esc(t('action.theme'))}" aria-label="${esc(t('action.theme'))}">${icon.theme}</button>
              <button class="iconbtn" type="button" data-action="help" title="${esc(t('action.help'))}" aria-label="${esc(t('action.help'))}" aria-expanded="false">${icon.help}</button>
            </div>
          </header>
          <div class="result-bar" id="result-bar">
            <label for="result-select">${esc(t('tree.current'))}</label>
            <select id="result-select" class="field" aria-label="${esc(t('tree.current'))}"></select>
          </div>
          <div class="layout" id="layout">
            <aside class="rail" id="rail" aria-label="${esc(t('tree.title'))}">
              <div class="panel-bar">
                <span class="panel-name">${esc(t('tree.title'))}</span>
                <span class="sec-meta">${esc(t('tree.hint'))}</span>
              </div>
              <div class="rail-body" id="rail-body">
                <div class="tree" id="file-tree" role="tree" aria-label="${esc(t('tree.title'))}"></div>
                <div class="note" id="tree-note">${esc(t('tree.note'))}</div>
              </div>
            </aside>
            <main class="stage" id="stage">
              <div class="stage-bar">
                <div class="stage-bar-left">
                  <span class="sb-title">${esc(t('stage.title'))}</span>
                  <span class="stage-count" id="pane-count"></span>
                  <span class="stage-tip">${esc(t('stage.tip'))}</span>
                </div>
                <div class="stage-actions">
                  <button class="btn ghost" id="new-results" type="button" data-new-results hidden></button>
                  <button class="btn ghost" id="btn-add-pane" type="button" data-open-addpane title="${esc(t('stage.addTitle'))}" aria-expanded="false">${esc(t('stage.add'))}</button>
                </div>
              </div>
              <div class="pane-grid" id="pane-grid"></div>
            </main>
            <aside class="inspector" id="inspector" aria-label="${esc(t('readings.title'))}">
              <div class="panel-bar">
                <span class="panel-name">${esc(t('inspector.title'))} <span class="sec-meta" id="insp-title"></span></span>
              </div>
              <div class="inspector-body" id="inspector-body"></div>
            </aside>
          </div>
          <div class="offline-banner" id="offline-banner" hidden></div>
          <div class="postmenu" id="popmenu" hidden role="menu"></div>
          <div class="popover" id="help-popover" hidden role="dialog" aria-label="${esc(t('action.help'))}"></div>
          <div class="scrim" id="post-scrim" hidden>
            <div class="post-dialog" id="post-dialog" role="dialog" aria-modal="true" aria-labelledby="post-title" tabindex="-1">
              <div class="pd-head">
                <div><h2 id="post-title">${esc(t('post.title'))}</h2><div class="pd-sub" id="post-sub"></div></div>
                <button class="iconbtn" id="post-x" type="button" aria-label="${esc(t('action.close'))}">${icon.close}</button>
              </div>
              <div class="pd-body" id="post-body"></div>
              <div class="pd-foot"><span class="pd-note" id="post-note"></span><button class="btn" id="post-close" type="button">${esc(t('action.close'))}</button></div>
            </div>
          </div>
          <div class="toast" id="toast" role="status" aria-live="polite"></div>
        </div>
      </div>`
    root.innerHTML = rootMarkup
    const $ = (sel) => root.querySelector(sel)
    const $$ = (sel) => Array.from(root.querySelectorAll(sel))
    const windowEl = $('#window')
    const treeEl = $('#file-tree')
    const paneGrid = $('#pane-grid')
    const inspectorBody = $('#inspector-body')
    const inspTitle = $('#insp-title')
    const resultSelect = $('#result-select')
    const popmenu = $('#popmenu')
    const helpPopover = $('#help-popover')
    const postScrim = $('#post-scrim')
    const postBody = $('#post-body')
    const postDialog = $('#post-dialog')
    const postSub = $('#post-sub')
    const postNote = $('#post-note')
    const toastEl = $('#toast')
    const offlineBanner = $('#offline-banner')
    const newResultsBtn = $('#new-results')
    const helpPopoverInner = `
      <h3>${esc(t('help.title'))}</h3>
      <div class="kb"><span>① ${esc(t('help.stepData'))}</span><span>${esc(t('help.stepDataHint'))}</span></div>
      <div class="kb"><span>② ${esc(t('help.stepDisplay'))}</span><span>${esc(t('help.stepDisplayHint'))}</span></div>
      <div class="kb"><span>③ ${esc(t('help.stepPost'))}</span><span>${esc(t('help.stepPostHint'))}</span></div>
      <p>${esc(t('help.flow'))}</p>
      <h3>${esc(t('help.servicesTitle'))}</h3>
      <p>${esc(t('help.servicesNote'))}</p>
      <h3>${esc(t('help.keysTitle'))}</h3>
      <div class="kb"><span>${esc(t('help.keyData'))}</span><span><kbd>1</kbd>–<kbd>9</kbd></span></div>
      <div class="kb"><span>${esc(t('help.keyDisplay'))}</span><span><kbd>D</kbd></span></div>
      <div class="kb"><span>${esc(t('help.keyPost'))}</span><span><kbd>P</kbd></span></div>
      <div class="kb"><span>${esc(t('help.keyReset'))}</span><span><kbd>R</kbd></span></div>
      <div class="kb"><span>${esc(t('help.keyTheme'))}</span><span><kbd>T</kbd></span></div>
      <div class="kb"><span>${esc(t('help.keyClose'))}</span><span><kbd>Esc</kbd></span></div>
      <p>${esc(t('help.footer'))}</p>
      <button class="btn ghost" id="help-close" type="button" style="margin-top:8px">${esc(t('help.close'))}</button>`
    helpPopover.innerHTML = helpPopoverInner

    function newPane(resultId) {
      return {
        id: 'pane-' + (++paneSeq), resultId: resultId || null,
        figVisuals: new Map(), activePubRef: null, figVisual: null,
        viewByResult: new Map(), probe: null,
        pendingFields: null, pendingFieldsFor: null, applyError: '',
      }
    }
    let paneSeq = 0
    const state = {
      theme,
      width: root.clientWidth || window.innerWidth || 0,
      compact: (root.clientWidth || window.innerWidth || 0) < WIDE_BREAKPOINT,
      panes: [],
      activePane: 0,
      collapsed: new Set(),
      menu: null,
      helpOpen: false,
      post: { open: false, paneIndex: 0, resultId: null, loading: false, error: null },
      loading: true,
      online: true,
      newIds: [],
      applying: false,
      refreshing: false,
    }
    state.panes.push(newPane(initialId || null))

    const list = { recent: [], older: [], pinned: new Map(), total: 0, nextOffset: null, olderLoaded: false, known: new Set() }
    const cache = {
      details: new Map(), // id -> { loading, data, error, promise }
      payloads: new Map(), // id -> { loading, data, error, promise }
      services: new Map(), // inputRef -> { loading, services, input, error, promise }
    }
    const figureRuntimes = new Map()
    let paneRuntime = new Map()
    let paneObservers = []
    let resizeObserver = null
    let toastTimer = null
    let inspectorRaf = null

    /* --------------------------------------------------------- utilities */
    const activePane = () => state.panes[state.activePane] || state.panes[0]
    const activeDetail = () => { const p = activePane(); return p && p.resultId ? getDetail(p.resultId) : null }
    const getDetailEntry = (id) => (id ? cache.details.get(id) || null : null)
    const getDetail = (id) => { const e = getDetailEntry(id); return e && e.data ? e.data : null }
    const getPayloadEntry = (id) => (id ? cache.payloads.get(id) || null : null)
    const getPayload = (id) => { const e = getPayloadEntry(id); return e && e.data ? e.data : null }
    const getServicesEntry = (inputRef) => (inputRef ? cache.services.get(inputRef) || null : null)
    const getServices = (inputRef) => { const e = getServicesEntry(inputRef); return e && e.services ? e.services : null }

    function allItems() {
      const out = []
      const seen = new Set()
      const add = (item) => { if (item && !seen.has(item.id)) { seen.add(item.id); out.push(item) } }
      for (const item of list.recent) add(item)
      for (const item of list.older) add(item)
      for (const item of list.pinned.values()) add(item)
      return out
    }
    function summaryById(id) {
      for (const item of list.recent) if (item.id === id) return item
      for (const item of list.older) if (item.id === id) return item
      return list.pinned.get(id) || null
    }
    function detailSummary(detail) {
      if (!detail) return null
      return { ...detail }
    }
    function summaryKey(item) {
      if (!item) return ''
      return [item.kind, item.state || '', item.finishedAt || '', item.latestVersion || '', item.isLatest ? '1' : '0', item.error?.code || '', item.preview || '', item.renderer?.id || '', item.renderer?.version || ''].join('|')
    }
    function listSignature() {
      return allItems().map((item) => [item.id, item.kind, item.state || '', item.finishedAt || '', item.latestVersion || '', item.isLatest ? '1' : '0', item.title || '', item.preview || '', item.renderer?.id || '', item.renderer?.version || '', item.version || ''].join(':')).join('|')
    }
    function kindLabel(item) { return t(`kind.${item.kind}`) }
    function stateLabel(item) { return t(`state.${item.state || 'ok'}`) }
    function isDerived(item) {
      if (!item) return false
      if (item.kind === 'result') return true
      return item.kind === 'native_view' && !item.preset && !!item.processor
    }
    function effectiveLatest(item) {
      if (!isFigure(item)) return 0
      let latest = Number(item.latestVersion) || Number(item.version) || 1
      for (const other of allItems()) {
        if (other.publicationRef && other.publicationRef === item.publicationRef) latest = Math.max(latest, Number(other.latestVersion) || Number(other.version) || 1)
      }
      return latest
    }
    function sourceGroupId(item) {
      if (isFigure(item)) return 'publications'
      if (item.sourceRef) return 'src:' + item.sourceRef
      return 'unlinked'
    }
    function paneIndexOfResult(id) { return state.panes.findIndex((p) => p.resultId === id) }
    function errorText(error, fallback) {
      if (!error) return fallback || ''
      return `${error.code || 'ERROR'}: ${error.message || fallback || ''}`.trim()
    }
    function toast(message) {
      toastEl.textContent = message
      toastEl.classList.add('on')
      clearTimeout(toastTimer)
      toastTimer = setTimeout(() => { toastEl.classList.remove('on') }, 2600)
    }
    function setTheme(next) {
      state.theme = next === 'light' ? 'light' : 'dark'
      try { window.localStorage.setItem(themeKey, state.theme) } catch { /* optional */ }
      root.dataset.theme = state.theme
      renderAll()
    }
    function toggleTheme() { setTheme(state.theme === 'dark' ? 'light' : 'dark') }

    /* ---------------------------------------------------------- loading */
    function schedulePaneRefresh() {
      if (!alive || paneRefreshScheduled) return
      paneRefreshScheduled = true
      requestAnimationFrame(() => {
        paneRefreshScheduled = false
        if (!alive) return
        renderPanes()
        renderInspector()
        renderMenus()
      })
    }
    function scheduleInspector() {
      if (!alive || inspectorScheduled) return
      inspectorScheduled = true
      requestAnimationFrame(() => { inspectorScheduled = false; if (alive) renderInspector() })
    }
    function ensureDetail(id) {
      if (!id) return Promise.resolve(null)
      const existing = cache.details.get(id)
      if (existing) return existing.promise || Promise.resolve(existing.data)
      const entry = { loading: true, data: null, error: null, promise: null }
      cache.details.set(id, entry)
      entry.promise = (async () => {
        const body = await AccCore.getJson(`/acc/api/result/${encodeURIComponent(id)}`)
        const item = body && body.ok === true ? body.result : null
        entry.loading = false
        if (!item) {
          entry.error = body?.error ?? { code: 'RESULT_UNAVAILABLE', message: t('pane.unavailable') }
          entry.data = null
          schedulePaneRefresh()
          return null
        }
        entry.data = item
        entry.error = null
        if (!summaryById(id)) {
          list.pinned.set(id, detailSummary(item))
          renderTree()
          renderResultBar()
        }
        if (item.kind === 'native_view' && item.state === 'ok') ensurePayload(id)
        if ((item.kind === 'native_view' || item.kind === 'result') && item.resultRef) ensureServices(item.resultRef)
        schedulePaneRefresh()
        return item
      })()
      return entry.promise
    }
    function ensurePayload(id) {
      if (!id) return Promise.resolve(null)
      const existing = cache.payloads.get(id)
      if (existing) return existing.promise || Promise.resolve(existing.data)
      const entry = { loading: true, data: null, error: null, promise: null }
      cache.payloads.set(id, entry)
      entry.promise = (async () => {
        const body = await AccCore.getJson(`/acc/api/result/${encodeURIComponent(id)}/data`)
        entry.loading = false
        if (body && (body.model === 'grid' || body.model === 'points')) {
          entry.data = body
          entry.error = null
        } else {
          entry.data = null
          entry.error = body?.error ?? { code: 'DATA_UNAVAILABLE', message: t('pane.dataUnavailable') }
        }
        schedulePaneRefresh()
        return entry.data
      })()
      return entry.promise
    }
    function ensureServices(inputRef) {
      if (!inputRef) return Promise.resolve(null)
      const existing = cache.services.get(inputRef)
      if (existing) return existing.promise || Promise.resolve(existing)
      const entry = { loading: true, services: null, input: null, error: null, promise: null }
      cache.services.set(inputRef, entry)
      entry.promise = (async () => {
        const body = await AccCore.getJson(`/acc/api/services?inputRef=${encodeURIComponent(inputRef)}`)
        entry.loading = false
        if (body && body.ok === true) {
          entry.services = Array.isArray(body.services) ? body.services : []
          entry.input = body.input || null
          entry.error = null
        } else {
          entry.services = null
          entry.input = null
          entry.error = body?.error ?? { code: 'SERVICE_QUERY_FAILED', message: t('display.error') }
        }
        schedulePaneRefresh()
        return entry
      })()
      return entry.promise
    }
    function ensurePaneData(pane) {
      if (!pane || !pane.resultId) return
      ensureDetail(pane.resultId)
    }
    function resetPaneInteraction(pane) {
      pane.probe = null
      pane.pendingFields = null
      pane.pendingFieldsFor = null
      pane.applyError = ''
    }
    function setPaneResult(pane, id) {
      if (!pane) return
      if (pane.resultId === id) return
      pane.resultId = id || null
      resetPaneInteraction(pane)
    }

    async function refreshList(options = {}) {
      const { initial = false, suppressNew = false } = options
      if (listRefreshing) return listRefreshing
      listRefreshing = (async () => {
        const body = await AccCore.getJson('/acc/api/results?limit=50&offset=0')
        if (!body || body.ok !== true) {
          state.online = false
          if (initial) state.loading = false
          updateOffline()
          renderStageBar()
          if (initial) { renderTree(); renderResultBar(); renderPanes(); renderInspector() }
          return false
        }
        state.online = true
        const incoming = Array.isArray(body.results) ? body.results : []
        const incomingIds = new Set(incoming.map((item) => item.id))
        const paneIds = new Set(state.panes.map((p) => p.resultId).filter(Boolean))
        const before = new Map()
        for (const id of paneIds) before.set(id, summaryById(id))
        if (initial) {
          for (const item of incoming) list.known.add(item.id)
        } else {
          const fresh = incoming.filter((item) => !list.known.has(item.id))
          for (const item of fresh) list.known.add(item.id)
          if (fresh.length && !suppressNew) state.newIds.push(...fresh.map((item) => item.id))
        }
        list.recent = incoming
        list.total = typeof body.total === 'number' ? body.total : incoming.length
        if (!list.olderLoaded) list.nextOffset = body.nextOffset ?? null
        else list.nextOffset = list.total > list.recent.length + list.older.length ? list.recent.length + list.older.length : null
        for (const id of Array.from(list.pinned.keys())) {
          if (incomingIds.has(id) || list.older.some((item) => item.id === id)) list.pinned.delete(id)
        }
        for (const id of paneIds) {
          if (!summaryById(id)) {
            const detail = getDetail(id)
            if (detail) list.pinned.set(id, detailSummary(detail))
          }
        }
        for (const id of paneIds) {
          const after = summaryById(id)
          if (after && summaryKey(before.get(id)) !== summaryKey(after)) {
            cache.details.delete(id)
            cache.payloads.delete(id)
            ensureDetail(id)
          }
        }
        state.loading = false
        if (initial && !activePane().resultId) {
          const pick = pickInitialItem()
          if (pick) {
            setPaneResult(activePane(), pick.id)
            ensurePaneData(activePane())
          }
        }
        if (initial && initialId) ensureDetail(initialId)
        const nextSig = listSignature()
        if (initial || nextSig !== lastListSig) { renderTree(); renderResultBar() }
        renderStageBar()
        updateOffline()
        return true
      })()
      try { return await listRefreshing } finally { listRefreshing = null }
    }
    function pickInitialItem() {
      const items = allItems()
      return items.find((item) => (item.kind === 'native_view' || isFigure(item)) && (item.state === 'ok' || item.state === 'accepted'))
        || items.find((item) => item.kind !== 'result')
        || items[0] || null
    }
    async function loadMore() {
      if (list.nextOffset === null || list.nextOffset === undefined) return
      const body = await AccCore.getJson(`/acc/api/results?limit=50&offset=${encodeURIComponent(list.nextOffset)}`)
      if (!body || body.ok !== true) { toast(t('toast.loadFailed')); return }
      const incoming = Array.isArray(body.results) ? body.results : []
      for (const item of incoming) list.known.add(item.id)
      const seen = new Set(list.older.map((item) => item.id))
      for (const item of incoming) if (!seen.has(item.id)) { seen.add(item.id); list.older.push(item) }
      list.olderLoaded = true
      list.total = typeof body.total === 'number' ? body.total : list.total
      list.nextOffset = body.nextOffset ?? null
      renderTree()
      renderResultBar()
    }
    async function manualRefresh() {
      if (state.refreshing) return
      state.refreshing = true
      try {
        cache.details.clear(); cache.payloads.clear(); cache.services.clear()
        for (const pane of state.panes) resetPaneInteraction(pane)
        state.newIds = []
        await refreshList({ suppressNew: true })
        for (const pane of state.panes) ensurePaneData(pane)
        renderAll()
      } finally { state.refreshing = false }
    }
    function startPolling() {
      if (pollTimer) clearInterval(pollTimer)
      pollTimer = setInterval(() => {
        if (!alive || state.loading || state.refreshing) return
        refreshList({}).catch(() => { /* offline state is handled by refreshList */ })
      }, POLL_MS)
    }

    /* ------------------------------------------------------ selection */
    function notifySelection() {
      if (!notifySelect) return
      const pane = activePane()
      if (pane && pane.resultId) notifySelect(pane.resultId)
    }
    function setActivePane(index) {
      if (index < 0 || index >= state.panes.length || state.activePane === index) return
      state.activePane = index
      state.menu = null
      state.helpOpen = false
      renderHelp()
      for (const el of $$('[data-pane]')) el.classList.toggle('active', Number(el.dataset.pane) === index)
      renderTree()
      renderResultBar()
      renderInspector()
      renderMenus()
      notifySelection()
    }
    function selectResult(id) {
      if (!id) return
      state.newIds = []
      const existing = paneIndexOfResult(id)
      if (existing >= 0) {
        state.activePane = existing
        state.menu = null
        renderAll()
        notifySelection()
        return
      }
      const pane = activePane()
      setPaneResult(pane, id)
      ensurePaneData(pane)
      state.activePane = state.panes.indexOf(pane)
      state.menu = null
      renderAll()
      notifySelection()
    }
    function addPane(resultId) {
      if (!resultId) return
      const existing = paneIndexOfResult(resultId)
      if (existing >= 0) {
        state.activePane = existing
        state.menu = null
        renderAll()
        notifySelection()
        return
      }
      if (state.panes.length >= 4) { state.menu = null; renderMenus(); toast(t('toast.maxPanes')); return }
      const pane = newPane(resultId)
      state.panes.push(pane)
      state.activePane = state.panes.length - 1
      state.menu = null
      ensurePaneData(pane)
      renderAll()
      notifySelection()
      toast(`${t('menu.added')} ${state.panes.length} / 4`)
    }
    function closePane(index) {
      if (state.panes.length <= 1) return
      state.panes.splice(index, 1)
      if (state.activePane >= state.panes.length) state.activePane = state.panes.length - 1
      else if (state.activePane >= index) state.activePane = Math.max(0, state.activePane - 1)
      state.menu = null
      renderAll()
      notifySelection()
    }
    function openStandaloneFor(id) {
      if (!id) return
      if (standalone) return
      openStandalone(id)
    }

    /* --------------------------------------------------------- figures */
    function ensureFigureVisual(pane, detail) {
      if (!isFigure(detail)) { pane.activePubRef = null; return null }
      if (pane.activePubRef && pane.activePubRef !== detail.publicationRef) saveFigureVisual(pane)
      if (pane.activePubRef !== detail.publicationRef) {
        pane.activePubRef = detail.publicationRef
        const stored = pane.figVisuals.get(detail.publicationRef)
        pane.figVisual = cloneVisual(stored || defaultVisual())
      }
      if (!pane.figVisual) pane.figVisual = defaultVisual()
      return pane.figVisual
    }
    function saveFigureVisual(pane) {
      if (pane.activePubRef && pane.figVisual) pane.figVisuals.set(pane.activePubRef, cloneVisual(pane.figVisual))
    }
    function figureIndex(visual, detail) {
      return clamp(visual.subIndex, 0, Math.max(0, (detail.figures || []).length - 1))
    }
    function figureBodyHtml(paneIndex, detail) {
      const pane = state.panes[paneIndex]
      const visual = ensureFigureVisual(pane, detail)
      const figures = Array.isArray(detail.figures) ? detail.figures : []
      const index = figureIndex(visual, detail)
      if (!figures.length) return `<div class="pane-notice"><strong>${esc(t('pane.imageUnavailable'))}</strong></div>`
      const group = detail.kind === 'figure_group' && figures.length > 1
      const gridMode = group && !state.compact && !visual.singleMode
      if (gridMode) {
        const cols = clamp(Number(detail.columns) || 2, 1, 4)
        const empties = (cols - (figures.length % cols)) % cols
        const cells = figures.map((figure, i) => {
          const url = safeAsset(figure.thumbnailUrl)
          return `<button class="fig-cell${i === index ? ' active' : ''}" type="button" data-grid-cell="${i}" data-pane-idx="${paneIndex}" title="点击放大 ${esc(figure.title || `${t('pane.figures')} ${i + 1}`)}"><span class="fig-cell-img">${url ? `<img src="${esc(url)}" alt="" draggable="false">` : ''}</span><span class="fig-cell-cap">${i + 1} / ${figures.length}${figure.title ? ` · ${esc(figure.title)}` : ''}</span></button>`
        }).join('')
        return `<div class="fig-grid-view" data-fig-grid-view="${paneIndex}"><div class="fig-grid" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${cells}${Array.from({ length: empties }, () => '<div class="fig-grid-empty" aria-hidden="true"></div>').join('')}</div><div class="fig-grid-foot">${esc(t('pane.gridHint'))}</div></div>`
      }
      const figure = figures[index]
      if (!figure) return `<div class="pane-notice"><strong>${esc(t('pane.imageUnavailable'))}</strong></div>`
      const url = safeAsset(figure.originalUrl) || safeAsset(figure.thumbnailUrl)
      const thumbs = group ? `<div class="fig-thumbs">${figures.map((item, i) => {
        const thumb = safeAsset(item.thumbnailUrl)
        return `<button class="fig-thumb${i === index ? ' active' : ''}" type="button" data-fig-thumb="${i}" data-pane-idx="${paneIndex}" title="${esc(item.title || `${t('pane.figures')} ${i + 1}`)}" aria-label="${i + 1}" aria-pressed="${i === index}">${thumb ? `<img src="${esc(thumb)}" alt="" draggable="false">` : ''}</button>`
      }).join('')}</div>` : ''
      const back = group && !state.compact && visual.singleMode ? `<button class="fig-btn" type="button" data-fig-act="back" data-pane-idx="${paneIndex}">${esc(t('action.backToGroup'))}</button>` : ''
      const caption = group ? `${index + 1} / ${figures.length}${figure.title ? ' · ' + esc(figure.title) : ''}` : ''
      return `<div class="fig-view" data-fig-view="${paneIndex}"><div class="fig-area" data-fig-area="${paneIndex}"><img class="fig-img" data-fig-img src="${esc(url)}" alt="${esc(figure.title || detail.title || '')}" draggable="false" style="width:${Number(figure.width) || 640}px;height:${Number(figure.height) || 460}px"><span class="fig-zoom" data-fig-zoom>—</span><div class="acc-draw-error" data-acc-image-error hidden>${esc(t('pane.imageUnavailable'))}</div></div>${thumbs}<div class="fig-controls">${back}<button class="fig-btn" type="button" data-fig-act="zoomout" data-pane-idx="${paneIndex}" title="${esc(t('action.zoomOut'))}">−</button><button class="fig-btn" type="button" data-fig-act="fit" data-pane-idx="${paneIndex}">${esc(t('action.fit'))}</button><button class="fig-btn" type="button" data-fig-act="original" data-pane-idx="${paneIndex}">${esc(t('action.original'))}</button><button class="fig-btn" type="button" data-fig-act="zoomin" data-pane-idx="${paneIndex}" title="${esc(t('action.zoomIn'))}">+</button><span class="fig-caption">${caption}</span><span class="fig-pct" data-fig-pct>—</span></div></div>`
    }
    function bindFigureRuntime(paneIndex, detail, paneEl) {
      const pane = state.panes[paneIndex]
      const visual = pane.figVisual || (pane.figVisual = defaultVisual())
      const area = paneEl.querySelector('[data-fig-area]')
      const img = area && area.querySelector('[data-fig-img]')
      const zoomEl = area && area.querySelector('[data-fig-zoom]')
      const pctEl = paneEl.querySelector('[data-fig-pct]')
      const errorEl = area && area.querySelector('[data-acc-image-error]')
      if (!area || !img) return
      const figure = (detail.figures || [])[figureIndex(visual, detail)]
      const naturalW = Number(figure?.width) || 640
      const naturalH = Number(figure?.height) || 460
      let box = { w: 0, h: 0 }
      const baseScale = () => Math.min((box.w || 1) / naturalW, (box.h || 1) / naturalH)
      const shownScale = () => visual.view.mode === 'fit' ? baseScale() : visual.view.scale
      const apply = (save = true) => {
        const s = shownScale()
        img.style.transform = `translate(calc(-50% + ${visual.view.panX}px), calc(-50% + ${visual.view.panY}px)) scale(${s})`
        const pct = Math.round(s * 100) + '%'
        if (zoomEl) zoomEl.textContent = pct
        if (pctEl) pctEl.textContent = pct
        if (save) saveFigureVisual(pane)
      }
      const measure = () => {
        box = { w: area.clientWidth, h: area.clientHeight }
        if (!(box.w > 0 && box.h > 0)) return
        if (visual.view.mode === 'fit') { visual.view.panX = 0; visual.view.panY = 0 }
        apply()
      }
      const zoomTo = (nextScale) => {
        const base = baseScale(); const current = shownScale()
        const clamped = clamp(nextScale, Math.max(base * 0.1, 0.01), Math.max(base * 32, 20))
        visual.view = { mode: 'manual', scale: clamped, panX: visual.view.panX, panY: visual.view.panY }
        apply()
      }
      img.addEventListener('load', () => { if (errorEl) errorEl.hidden = true })
      img.addEventListener('error', () => { if (errorEl) errorEl.hidden = false })
      area.addEventListener('wheel', (e) => {
        e.preventDefault()
        const current = shownScale(); if (!(current > 0)) return
        const rect = area.getBoundingClientRect()
        const px = e.clientX - rect.left - rect.width / 2
        const py = e.clientY - rect.top - rect.height / 2
        const base = baseScale()
        const next = clamp(current * Math.exp(-e.deltaY * 0.0015), Math.max(base * 0.1, 0.01), Math.max(base * 32, 20))
        const ratio = next / current
        visual.view = { mode: 'manual', scale: next, panX: visual.view.panX + px * (1 - ratio), panY: visual.view.panY + py * (1 - ratio) }
        apply()
      }, { passive: false })
      let drag = null
      area.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return
        drag = { x: e.clientX, y: e.clientY, panX: visual.view.panX, panY: visual.view.panY, scale: shownScale() }
        area.classList.add('drag')
        try { area.setPointerCapture(e.pointerId) } catch { /* optional */ }
        e.preventDefault()
      })
      area.addEventListener('pointermove', (e) => {
        if (!drag) return
        visual.view = { mode: 'manual', scale: drag.scale, panX: drag.panX + (e.clientX - drag.x), panY: drag.panY + (e.clientY - drag.y) }
        apply()
      })
      const endDrag = () => { if (!drag) return; drag = null; area.classList.remove('drag'); saveFigureVisual(pane) }
      area.addEventListener('pointerup', endDrag)
      area.addEventListener('pointercancel', endDrag)
      area.addEventListener('dblclick', () => { visual.view = { mode: 'fit', scale: 1, panX: 0, panY: 0 }; apply(); measure() })
      const ro = new ResizeObserver(() => measure())
      ro.observe(area); paneObservers.push(ro)
      requestAnimationFrame(measure)
      figureRuntimes.set(paneIndex, {
        visual,
        zoomBy: (factor) => zoomTo(shownScale() * factor),
        fit: () => { visual.view = { mode: 'fit', scale: 1, panX: 0, panY: 0 }; apply(); measure() },
        original: () => { visual.view = { mode: 'manual', scale: 1, panX: 0, panY: 0 }; apply() },
        back: () => { visual.singleMode = false; saveFigureVisual(pane); state.activePane = paneIndex; renderAll(); notifySelection() },
      })
    }

    /* ---------------------------------------------------------- native */
    function probeInfo(payload, geom, mx, my) {
      if (!payload || !geom) return null
      if (mx < geom.pad.left || mx > geom.pad.left + geom.boxW || my < geom.pad.top || my > geom.pad.top + geom.boxH) return null
      const [wx, wy] = geom.unproject(mx, my)
      if (payload.model === 'grid') {
        const at = AccCore.gridIndexOf(payload, geom, wx, wy)
        if (!at) return null
        const value = payload.values[at.row][at.col]
        return { type: 'grid', value, x: wx * geom.u.scale, y: wy * geom.uv.scale, xUnit: geom.u.label, yUnit: geom.uv.label, xLabel: payload.axis.horizontal, yLabel: payload.axis.vertical, sx: mx, sy: my }
      }
      if (payload.model === 'points') {
        const points = payload.points || []
        let best = -1; let bestD = Infinity
        for (let i = 0; i < points.length; i += 1) {
          const dx = points[i][0] - wx; const dy = points[i][1] - wy
          const d = dx * dx + dy * dy
          if (d < bestD) { bestD = d; best = i }
        }
        if (best < 0) return null
        const [px, py] = points[best]
        const [sx, sy] = geom.project(px, py)
        if ((sx - mx) * (sx - mx) + (sy - my) * (sy - my) > 24 * 24) return null
        return { type: 'points', x: px, y: py, index: best, sx, sy, xUnit: geom.u.label, yUnit: geom.uv.label }
      }
      return null
    }
    function makeCanvasRuntime(paneIndex, canvas, payload, detail) {
      const pane = state.panes[paneIndex]
      let view = pane.viewByResult.get(detail.id)
      if (!view) { view = { zoom: 1, panX: 0, panY: 0 }; pane.viewByResult.set(detail.id, view) }
      pane.probe = null
      let baseCanvas = null
      let baseKey = ''
      let geom = null
      let drag = null
      const paneEl = canvas.closest('[data-pane]')
      const errorEl = paneEl ? paneEl.querySelector('[data-acc-draw-error]') : null
      const DRAW_ERROR_ATTR = 'data-acc-draw-error'
      const setDrawError = (message) => {
        if (!errorEl) return
        if (message) { errorEl.textContent = message; errorEl.hidden = false }
        else { errorEl.textContent = ''; errorEl.hidden = true }
      }
      const paint = () => {
        if (!canvas.isConnected || !(canvas.clientWidth > 10) || !(canvas.clientHeight > 10)) return
        const key = [canvas.clientWidth, canvas.clientHeight, view.zoom, view.panX, view.panY, state.theme].join('|')
        if (key !== baseKey || !baseCanvas) {
          const g = AccCore.paint(canvas, payload, view)
          if (!g) {
            baseCanvas = null; baseKey = key; geom = null
            setDrawError(`DRAW_FAILED: ${t('pane.dataUnavailable')}`)
            return
          }
          geom = g
          if (!baseCanvas) baseCanvas = document.createElement('canvas')
          baseCanvas.width = canvas.width; baseCanvas.height = canvas.height
          const bctx = baseCanvas.getContext('2d')
          if (bctx) bctx.drawImage(canvas, 0, 0)
          baseKey = key
          setDrawError('')
        }
        if (!baseCanvas) return
        const ctx = canvas.getContext('2d'); if (!ctx) return
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(baseCanvas, 0, 0)
        const probe = pane.probe
        if (probe && geom) {
          const dpr = window.devicePixelRatio || 1
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
          const colors = AccCore.theme(canvas)
          ctx.save()
          ctx.beginPath(); ctx.rect(geom.pad.left, geom.pad.top, geom.boxW, geom.boxH); ctx.clip()
          ctx.strokeStyle = colors.accent
          ctx.globalAlpha = 0.65
          ctx.setLineDash([3, 3])
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(probe.sx + 0.5, geom.pad.top); ctx.lineTo(probe.sx + 0.5, geom.pad.top + geom.boxH)
          ctx.moveTo(geom.pad.left, probe.sy + 0.5); ctx.lineTo(geom.pad.left + geom.boxW, probe.sy + 0.5)
          ctx.stroke()
          ctx.setLineDash([])
          ctx.globalAlpha = 1
          ctx.fillStyle = colors.accent
          ctx.beginPath(); ctx.arc(probe.sx, probe.sy, 4, 0, Math.PI * 2); ctx.fill()
          ctx.strokeStyle = colors.line
          ctx.lineWidth = 1.5; ctx.stroke()
          ctx.restore()
        }
      }
      const setProbe = (probe) => {
        const same = JSON.stringify(pane.probe) === JSON.stringify(probe)
        if (same) return
        pane.probe = probe
        paint()
        if (paneIndex === state.activePane) scheduleInspector()
      }
      const activate = () => { if (state.activePane !== paneIndex) setActivePane(paneIndex) }
      canvas.style.cursor = 'crosshair'
      canvas.addEventListener('pointermove', (e) => {
        const rect = canvas.getBoundingClientRect()
        const mx = e.clientX - rect.left; const my = e.clientY - rect.top
        if (drag) {
          view.panX = drag.panX + (e.clientX - drag.x)
          view.panY = drag.panY + (e.clientY - drag.y)
          pane.probe = null
          paint()
          if (paneIndex === state.activePane) scheduleInspector()
          return
        }
        setProbe(probeInfo(payload, geom, mx, my))
      })
      canvas.addEventListener('pointerleave', () => { if (!drag) setProbe(null) })
      canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return
        activate()
        drag = { x: e.clientX, y: e.clientY, panX: view.panX, panY: view.panY }
        canvas.classList.add('dragging')
        try { canvas.setPointerCapture(e.pointerId) } catch { /* optional */ }
        e.preventDefault()
      })
      const endDrag = () => { if (!drag) return; drag = null; canvas.classList.remove('dragging') }
      canvas.addEventListener('pointerup', endDrag)
      canvas.addEventListener('pointercancel', endDrag)
      canvas.addEventListener('wheel', (e) => {
        e.preventDefault()
        activate()
        const rect = canvas.getBoundingClientRect()
        const mx = e.clientX - rect.left; const my = e.clientY - rect.top
        const nextZoom = clamp(view.zoom * Math.exp(-e.deltaY * 0.0015), 0.5, 14)
        const ratio = nextZoom / view.zoom
        view.panX = mx - (mx - view.panX) * ratio
        view.panY = my - (my - view.panY) * ratio
        view.zoom = nextZoom
        pane.probe = null
        paint()
        if (paneIndex === state.activePane) scheduleInspector()
      }, { passive: false })
      canvas.addEventListener('dblclick', () => {
        view.zoom = 1; view.panX = 0; view.panY = 0
        pane.probe = null
        paint()
        if (paneIndex === state.activePane) scheduleInspector()
      })
      const runtime = {
        paneIndex, canvas, payload, detail, view,
        redraw: () => paint(),
        reset: () => { view.zoom = 1; view.panX = 0; view.panY = 0; pane.probe = null; paint(); if (paneIndex === state.activePane) renderInspector() },
        geom: () => geom,
      }
      paneRuntime.set(paneIndex, runtime)
      const ro = new ResizeObserver(() => { baseKey = ''; paint() })
      ro.observe(canvas.parentElement); paneObservers.push(ro)
      requestAnimationFrame(paint)
      void DRAW_ERROR_ATTR
    }
    function clearRuntimes() {
      for (const observer of paneObservers) { try { observer.disconnect() } catch { /* ignore */ } }
      paneObservers = []
      paneRuntime = new Map()
      figureRuntimes.clear()
    }
    function initPaneRuntime() {
      clearRuntimes()
      for (const paneEl of $$('[data-pane]')) {
        const index = Number(paneEl.dataset.pane)
        const pane = state.panes[index]
        if (!pane || !pane.resultId) continue
        const detail = getDetail(pane.resultId)
        if (!detail) continue
        if (isNative(detail) && detail.state === 'ok') {
          const payload = getPayload(pane.resultId)
          const canvas = paneEl.querySelector('canvas[data-acc-canvas]')
          if (canvas && payload) makeCanvasRuntime(index, canvas, payload, detail)
        } else if (isFigure(detail) && detail.state === 'ok') {
          if (paneEl.querySelector('[data-fig-area]')) bindFigureRuntime(index, detail, paneEl)
        }
      }
    }

    /* ---------------------------------------------------------- tree */
    function buildGroups() {
      const groups = new Map()
      for (const item of allItems()) {
        const gid = sourceGroupId(item)
        if (!groups.has(gid)) {
          let label = t('tree.unlinked')
          let meta = ''
          if (gid === 'publications') { label = t('tree.publications'); meta = t('tree.publicationsMeta') }
          else if (gid !== 'unlinked') {
            label = item.sourceLabel || item.sourceRef
            meta = [item.sourceVersion, item.sourceRef].filter(Boolean).join(' · ')
          }
          groups.set(gid, { id: gid, label, meta, items: [] })
        }
        groups.get(gid).items.push(item)
      }
      for (const group of groups.values()) {
        if (group.id === 'publications') {
          const pubOrder = []
          const byPub = new Map()
          for (const item of group.items) {
            const key = item.publicationRef || item.id
            if (!byPub.has(key)) { byPub.set(key, []); pubOrder.push(key) }
            byPub.get(key).push(item)
          }
          group.items = []
          for (const key of pubOrder) {
            const versions = byPub.get(key).slice().sort((a, b) => (Number(b.version) || 0) - (Number(a.version) || 0))
            group.items.push(...versions)
          }
        } else {
          const pinnedOrder = new Map()
          let seq = 0
          for (const id of list.pinned.keys()) pinnedOrder.set(id, seq++)
          const indexed = group.items.map((item, index) => ({ item, index }))
          indexed.sort((a, b) => {
            const pa = pinnedOrder.has(a.item.id) ? pinnedOrder.get(a.item.id) : Infinity
            const pb = pinnedOrder.has(b.item.id) ? pinnedOrder.get(b.item.id) : Infinity
            if (pa !== pb) return pa - pb
            return a.index - b.index
          })
          group.items = indexed.map((entry) => entry.item)
        }
      }
      return Array.from(groups.values())
    }
    function treeItemMeta(item) {
      const parts = [item.id, kindLabel(item)]
      if (isFigure(item)) {
        parts.push(`v${item.version}/${effectiveLatest(item)}${item.version === effectiveLatest(item) ? ` · ${t('badge.latest')}` : ''}`)
        if (!Array.isArray(item.sourceRefs) || item.sourceRefs.length === 0) parts.push(t('provenance.unlinked'))
      } else if (item.kind === 'native_view') {
        if (item.renderer) parts.push(`${item.renderer.id}@${item.renderer.version}`)
        else parts.push(stateLabel(item))
      } else if (item.kind === 'result') {
        parts.push(item.resultType || kindLabel(item))
      }
      return parts.filter(Boolean).join(' · ')
    }
    function renderTree() {
      const groups = buildGroups()
      const items = allItems()
      const activeId = activePane() ? activePane().resultId : null
      const allCollapsed = groups.length > 0 && groups.every((group) => state.collapsed.has(group.id))
      let html = `<div class="tree-tools"><div><button class="linkbtn" type="button" data-tree-all="${allCollapsed ? 'expand' : 'collapse'}">${esc(allCollapsed ? t('tree.allExpand') : t('tree.allCollapse'))}</button></div><span class="tree-count">${groups.length}${esc(t('tree.countMiddle'))}${items.length}${esc(t('tree.countSuffix'))}</span></div>`
      if (!items.length) {
        html += `<div class="tree-empty">${esc(state.loading ? t('tree.loading') : (!state.online ? t('tree.offline') : t('tree.empty')))}</div>`
      }
      for (const group of groups) {
        const collapsed = state.collapsed.has(group.id)
        html += `<div class="tnode${collapsed ? ' collapsed' : ''}" role="treeitem" aria-expanded="${!collapsed}">`
        html += `<div class="trow source-row"><button class="twisty" type="button" data-twisty="${esc(group.id)}" aria-expanded="${!collapsed}" aria-label="${collapsed ? '展开' : '折叠'} ${esc(group.label)}">${icon.chevron}</button><button class="source-btn" type="button" data-source="${esc(group.id)}" title="${esc(group.label)}${group.meta ? ` · ${esc(group.meta)}` : ''}"><span class="dot"></span><span class="src-text"><span class="sname">${esc(group.label)}</span>${group.meta ? `<span class="smeta">${esc(group.meta)}</span>` : ''}</span></button><span class="scount" title="${group.items.length}">${group.items.length}</span></div>`
        html += '<div class="tchildren" role="group">'
        for (const item of group.items) {
          const active = item.id === activeId
          const tags = state.panes.map((pane, i) => pane.resultId === item.id ? `<span class="pane-tag${i === state.activePane ? ' current' : ''}">${i + 1}</span>` : '').join('')
          const badges = []
          if (isDerived(item)) badges.push(`<span class="badge derived">${esc(t('badge.derived'))}</span>`)
          if (item.kind === 'result') badges.push(`<span class="badge">${esc(t('badge.noPreview'))}</span>`)
          if (isFigure(item) && item.version < effectiveLatest(item)) badges.push(`<span class="badge">${esc(t('badge.old'))}</span>`)
          if (item.state && item.state !== 'ok' && item.state !== 'accepted') badges.push(`<span class="badge">${esc(stateLabel(item))}</span>`)
          html += `<button class="trow result-row" type="button" role="treeitem" data-res="${esc(item.id)}" aria-selected="${active}" aria-current="${active ? 'true' : 'false'}" title="${esc(item.title || item.id)} · ${esc(treeItemMeta(item))}"><span class="tres-inline"><span class="rtitle">${esc(item.title || item.id)} ${badges.join(' ')}</span><span class="pane-tags">${tags}</span></span><span class="rmeta">${esc(treeItemMeta(item))}</span></button>`
        }
        html += '</div></div>'
      }
      if (list.nextOffset !== null && list.nextOffset !== undefined) {
        html += `<button class="btn ghost tree-more" type="button" data-tree-more>${esc(t('action.loadMore'))}</button>`
      }
      treeEl.innerHTML = html
      lastListSig = listSignature()
    }
    function renderResultBar() {
      const groups = buildGroups()
      const activeId = activePane() ? activePane().resultId : ''
      let html = ''
      for (const group of groups) {
        if (!group.items.length) continue
        html += `<optgroup label="${esc(group.label)}">`
        for (const item of group.items) {
          const badges = [isDerived(item) ? t('badge.derived') : '', item.kind === 'result' ? t('badge.noPreview') : ''].filter(Boolean)
          html += `<option value="${esc(item.id)}"${item.id === activeId ? ' selected' : ''}>${esc(item.title || item.id)} · ${esc(item.id)}${badges.length ? ' · ' + esc(badges.join(' / ')) : ''}</option>`
        }
        html += '</optgroup>'
      }
      if (!html) html = `<option value="">${esc(state.loading ? t('tree.loading') : t('tree.empty'))}</option>`
      resultSelect.innerHTML = html
      resultSelect.disabled = !allItems().length
      resultSelect.value = activeId
    }
    function renderStageBar() {
      const countEl = $('#pane-count')
      if (countEl) countEl.textContent = `${state.panes.length}${t('stage.countSuffix')}`
      const addBtn = $('#btn-add-pane')
      if (addBtn) addBtn.disabled = !allItems().length
      const newIds = state.newIds.filter((id) => summaryById(id))
      if (newIds.length) {
        newResultsBtn.hidden = false
        newResultsBtn.textContent = `${t('stage.newPrefix')}${newIds.length}${t('stage.newSuffix')}`
      } else {
        newResultsBtn.hidden = true
      }
    }
    function updateOffline() {
      offlineBanner.hidden = state.online
      if (!state.online) {
        offlineBanner.innerHTML = `<span>${esc(t('offline.text'))}</span><button class="linkbtn" type="button" data-action="refresh">${esc(t('offline.retry'))}</button>`
      } else {
        offlineBanner.innerHTML = ''
      }
    }
    function paneSubtitle(item) {
      if (!item) return []
      const parts = [kindLabel(item)]
      if (isFigure(item)) {
        parts.push(`v${item.version}/${effectiveLatest(item)}${item.version === effectiveLatest(item) ? ` · ${t('badge.latest')}` : ''}`)
        if (item.kind === 'figure_group') {
          parts.push(`${item.figureCount ?? (item.figures || []).length} ${t('pane.figures')} · ${item.columns || 1} ${t('pane.columns')}`)
        } else if (item.figures && item.figures[0]) {
          parts.push(`${item.figures[0].width}×${item.figures[0].height}`)
        }
        if (!Array.isArray(item.sourceRefs) || item.sourceRefs.length === 0) parts.push(t('provenance.unlinked'))
      } else if (item.kind === 'native_view') {
        if (item.renderer) parts.push(`${item.renderer.id}@${item.renderer.version}`)
        if (item.state && item.state !== 'ok') parts.push(stateLabel(item))
        if (isDerived(item)) parts.push(t('badge.derived'))
      } else if (item.kind === 'result') {
        if (item.resultType) parts.push(item.resultType)
        parts.push(t('badge.noPreview'))
        if (isDerived(item)) parts.push(t('badge.derived'))
      }
      return parts.filter(Boolean)
    }
    function paneHint(detail) {
      if (!detail) return ''
      if (isFigure(detail)) return t('pane.figureHint')
      if (detail.kind === 'result') return t('pane.resultHint')
      if (isNative(detail) && detail.state === 'ok') return t('pane.nativeHint')
      return ''
    }

    /* ---------------------------------------------------------- panes */
    function renderPanes() {
      renderStageBar()
      paneGrid.style.setProperty('--cols', String(Math.min(4, state.panes.length)))
      paneGrid.classList.toggle('multi', state.panes.length > 1)
      paneGrid.innerHTML = state.panes.map((pane, index) => {
        const id = pane.resultId
        const detailEntry = getDetailEntry(id)
        const detail = detailEntry && detailEntry.data ? detailEntry.data : null
        const summary = id ? summaryById(id) : null
        if (id && !detailEntry) ensureDetail(id)
        if (detail && isNative(detail) && detail.state === 'ok' && !getPayloadEntry(id)) ensurePayload(id)
        if (detail && (isNative(detail) || isResult(detail)) && detail.resultRef && !getServicesEntry(detail.resultRef)) ensureServices(detail.resultRef)
        const item = detail || summary
        const title = item ? (item.title || id) : (id ? t('pane.loading') : t('pane.title'))
        const subtitle = item ? paneSubtitle(item) : []
        let body = ''
        let hint = ''
        let actions = ''
        let actionable = false
        if (!id) {
          body = `<div class="pane-notice" data-acc-empty><strong>${esc(t('pane.title'))}</strong><span>${esc(state.loading ? t('pane.loading') : (!state.online ? t('pane.offline') : t('empty.description')))}</span></div>`
        } else if (!detail) {
          if (detailEntry && detailEntry.error) body = `<div class="pane-notice"><strong>${esc(t('pane.unavailable'))}</strong><span>${esc(errorText(detailEntry.error))}</span></div>`
          else body = `<div class="pane-notice"><strong>${esc(t('pane.loading'))}</strong></div>`
        } else if (isNative(detail)) {
          actionable = detail.state === 'ok'
          if (detail.state === 'accepted') body = `<div class="pane-notice"><strong>${esc(t('state.accepted'))}</strong><span>${esc(t('pane.pending'))}</span></div>`
          else if (detail.state === 'failed') body = `<div class="pane-notice"><strong>${esc(t('pane.failed'))}</strong><span>${esc(errorText(detail.error, t('pane.failed')))}</span></div>`
          else if (detail.state === 'unavailable') body = `<div class="pane-notice"><strong>${esc(t('pane.unavailable'))}</strong><span>${esc(errorText(detail.error))}</span></div>`
          else if (detail.state === 'ok') {
            const payloadEntry = getPayloadEntry(id)
            if (!payloadEntry) { body = `<div class="pane-notice"><strong>${esc(t('pane.loadingData'))}</strong></div>`; ensurePayload(id) }
            else if (payloadEntry.error) body = `<div class="pane-notice"><strong>${esc(t('pane.dataUnavailable'))}</strong><span>${esc(errorText(payloadEntry.error))}</span></div>`
            else if (payloadEntry.data) body = `<canvas data-acc-canvas></canvas><div class="acc-draw-error" data-acc-draw-error hidden></div>`
            else body = `<div class="pane-notice"><strong>${esc(t('pane.loadingData'))}</strong></div>`
          } else body = `<div class="pane-notice"><strong>${esc(t('pane.loading'))}</strong></div>`
        } else if (isResult(detail)) {
          actionable = detail.state === 'ok'
          if (detail.state === 'accepted') body = `<div class="pane-notice"><strong>${esc(t('state.accepted'))}</strong><span>${esc(t('pane.pending'))}</span></div>`
          else if (detail.state === 'failed') body = `<div class="pane-notice"><strong>${esc(t('pane.failed'))}</strong><span>${esc(errorText(detail.error, t('pane.failed')))}</span></div>`
          else {
            const servicesEntry = detail.resultRef ? getServicesEntry(detail.resultRef) : null
            const available = servicesEntry && servicesEntry.services ? servicesEntry.services.filter((s) => s.kind === 'renderer' && s.enabled !== false && s.available) : []
            const availableText = available.length ? available.map((s) => `<code>${esc(s.title)} · ${esc(s.id)}@${esc(s.version)}</code>`).join('、') : esc(t('display.noAvailable'))
            body = `<div class="pane-notice" data-acc-result-notice><strong>${esc(t('pane.noDisplay'))}</strong><span>${available.length ? `${esc(t('props.resultNoDisplay'))} ${availableText}` : availableText}</span><span>${esc(t('pane.noDisplayHint'))}</span><div class="notice-actions"><button class="btn primary" type="button" data-open-display data-pane-idx="${index}">${esc(t('pane.chooseDisplay'))}</button><button class="btn" type="button" data-open-post="${index}">${esc(t('action.postprocess'))}</button></div></div>`
            hint = t('pane.resultHint')
          }
        } else if (isFigure(detail)) {
          actionable = detail.state === 'ok'
          if (detail.state !== 'ok') body = `<div class="pane-notice"><strong>${esc(detail.state === 'unavailable' ? t('pane.assetMissing') : t('pane.failed'))}</strong><span>${esc(errorText(detail.error, t('pane.assetMissing')))}</span></div>`
          else { body = figureBodyHtml(index, detail); hint = t('pane.figureHint') }
        } else {
          body = `<div class="pane-notice"><strong>${esc(t('pane.unavailable'))}</strong></div>`
        }
        if (actionable) {
          actions = `<button class="btn ghost display-btn" type="button" data-open-display data-pane-idx="${index}" aria-haspopup="menu" aria-expanded="false" title="${esc(t('action.show'))}">${esc(t('action.show'))} ${icon.down}</button><button class="btn ghost postproc-btn" type="button" data-open-post="${index}" title="${esc(t('action.postprocess'))}">${esc(t('action.postprocess'))}</button>`
        }
        if (state.panes.length > 1) actions += `<button class="iconbtn pane-close" type="button" data-pane-close="${index}" title="${esc(t('pane.close'))}" aria-label="${esc(t('pane.close'))}">${icon.close}</button>`
        const reset = actionable && isNative(detail) && detail.state === 'ok' ? `<button class="linkbtn" type="button" data-pane-reset="${index}">${esc(t('action.reset'))}</button>` : ''
        return `<article class="pane${index === state.activePane ? ' active' : ''}" data-pane="${index}" tabindex="-1" role="group" aria-label="${esc(title)}"><div class="pane-head"><div class="pane-title-wrap"><div class="pane-title" data-acc-title>${esc(title)}${isDerived(item) ? ` <span class="badge derived">${esc(t('badge.derived'))}</span>` : ''}</div><div class="pane-sub">${subtitle.map((part) => `<span>${esc(part)}</span>`).join('<span class="sep">·</span>')}</div></div><div class="pane-actions">${actions}</div></div><div class="pane-canvas-wrap">${body}</div><div class="pane-foot"><span class="pane-hint">${esc(hint || paneHint(detail))}</span><span class="pane-foot-actions">${reset}</span></div></article>`
      }).join('')
      initPaneRuntime()
      root.dataset.accSelectedId = activePane() ? activePane().resultId || '' : ''
    }

    /* ------------------------------------------------------ inspector */
    function kvRow(key, valueHtml, cls = '') {
      return `<div class="kvrow"><span class="k">${esc(key)}</span><span class="v ${cls}">${valueHtml}</span></div>`
    }
    function renderWarning(text) {
      const raw = String(text)
      const match = raw.match(/^([^:：]{2,24})[:：]\s*(.*)$/)
      const code = match && /^[A-Za-z_\u4e00-\u9fa5][A-Za-z0-9_\u4e00-\u9fa5 ]{1,21}$/.test(match[1].trim()) ? match[1].trim() : ''
      const message = code ? match[2] : raw
      return `<div class="warn">${icon.warn}<div>${code ? `<span class="wcode">${esc(code)}</span>` : ''}${esc(message)}</div></div>`
    }
    function readoutHtml(pane, detail) {
      if (isFigure(detail)) return `<div class="note">${esc(t('readings.staticNote'))}</div>`
      if (isResult(detail)) {
        const readings = detail.readings || {}
        if (typeof readings.rows === 'number') {
          const columns = Array.isArray(readings.columns) ? readings.columns.join(', ') : (readings.columns ?? '')
          return `<div class="readout"><div class="readout-hero"><span class="rv">${readings.rows}</span><span class="ru">${esc(t('readings.rows'))}</span><small>${esc(t('readings.table'))}${columns ? ` · ${esc(columns)}` : ''}</small></div><div class="kv">${kvRow(t('readings.rows'), String(readings.rows))}${columns ? kvRow(t('readings.columns'), esc(columns)) : ''}${kvRow(t('readings.dataSource'), esc(detail.sourceLabel || detail.sourceRef || '—'))}</div></div>`
        }
        return `<div class="note">${esc(t('readings.resultNote'))}</div>`
      }
      if (!isNative(detail)) return `<div class="note">${esc(t('readings.noData'))}</div>`
      if (detail.state !== 'ok') {
        const message = detail.state === 'accepted' ? t('pane.pending') : (detail.state === 'failed' ? errorText(detail.error, t('pane.failed')) : t('pane.unavailable'))
        return `<div class="note">${esc(message)}</div>`
      }
      const payload = getPayload(detail.id)
      if (!payload) {
        const entry = getPayloadEntry(detail.id)
        return `<div class="note">${esc(entry && entry.error ? errorText(entry.error) : t('readings.loading'))}</div>`
      }
      const readings = detail.readings || {}
      const probe = pane.probe && pane.probe.type === payload.model ? pane.probe : null
      if (payload.model === 'grid') {
        const range = payload.range || [readings.field_min, readings.field_max]
        const field = payload.field || readings.field || 'Ez'
        const unit = payload.unit || 'V/m'
        const peak = probe ? probe.value : range[1]
        const hero = fmtUnit(peak, unit)
        const horizontal = payload.axis?.horizontal || 'x'
        const vertical = payload.axis?.vertical || 'y'
        const small = probe
          ? `${horizontal} = ${esc(fmt(probe.x))} ${esc(probe.xUnit)} · ${vertical} = ${esc(fmt(probe.y))} ${esc(probe.yUnit)} · ${esc(t('readings.hover'))}`
          : `${esc(field)} ${esc(t('readings.fieldPeak'))}`
        const shape = payload.shape || []
        const extent = payload.extent || []
        const unitLabel = AccCore.unitOf([extent[0], extent[1]]).label
        const rows = [
          kvRow(t('readings.range'), `${esc(fmt(range[0]))} – ${esc(fmt(range[1]))} ${esc(unit)}`),
          kvRow(t('readings.grid'), `${shape[0]}×${shape[1]} cells`),
          extent.length === 4 ? kvRow(t('readings.space'), (Math.abs(extent[0] + extent[1]) < 1e-9 && Math.abs(extent[2] + extent[3]) < 1e-9) ? `±${esc(fmtShort(extent[1]))} ${esc(unitLabel)} × ±${esc(fmtShort(extent[3]))} ${esc(unitLabel)}` : `${esc(fmtShort(extent[0]))} – ${esc(fmtShort(extent[1]))} ${esc(unitLabel)} × ${esc(fmtShort(extent[2]))} – ${esc(fmtShort(extent[3]))} ${esc(unitLabel)}`) : '',
          typeof readings.time_s === 'number' ? kvRow(t('readings.time'), `${esc(fmt(readings.time_s))} s`) : '',
          probe ? kvRow(t('readings.cursor'), `${horizontal} = ${esc(fmt(probe.x))} ${esc(probe.xUnit)} · ${vertical} = ${esc(fmt(probe.y))} ${esc(probe.yUnit)}`) : '',
        ].filter(Boolean).join('')
        return `<div class="readout" data-acc-facts><div class="readout-hero"><span class="rv">${esc(hero.v)}</span><span class="ru">${esc(hero.u)}</span><small>${small}</small></div><div class="kv">${rows}</div></div>`
      }
      if (payload.model === 'points') {
        const points = payload.points || []
        const counts = payload.counts || {}
        const valid = counts.valid ?? points.length
        const total = counts.total ?? valid
        const excluded = counts.excluded ?? 0
        const range = payload.range || [0, 0, 0, 0]
        const unit = payload.pointSize !== undefined ? 'µm' : (readings.x_min_um !== undefined ? 'µm' : '')
        const xUnit = 'µm'; const yUnit = 'µm'
        const hero = probe
          ? { v: fmt(probe.x), u: xUnit }
          : { v: String(valid), u: t('readings.points') }
        const small = probe
          ? `y = ${esc(fmt(probe.y))} ${esc(yUnit)} · ${esc(t('readings.nearest'))} #${probe.index + 1} · ${esc(t('readings.hover'))}`
          : `${esc(t('readings.valid'))} / ${esc(t('readings.total'))} ${total}`
        const rows = [
          kvRow(t('readings.valid'), `${valid} / ${total}`),
          kvRow(t('readings.excluded'), String(excluded)),
          payload.screen ? kvRow(t('readings.screen'), `${esc(payload.screen.ref || 'screen-01')} @ z = ${esc(fmt(payload.screen.position_m))} m`) : '',
          kvRow(t('readings.xRange'), `${esc(fmt(range[0]))} – ${esc(fmt(range[1]))} ${esc(xUnit)}`),
          kvRow(t('readings.yRange'), `${esc(fmt(range[2]))} – ${esc(fmt(range[3]))} ${esc(yUnit)}`),
        ].filter(Boolean).join('')
        return `<div class="readout" data-acc-facts><div class="readout-hero"><span class="rv">${esc(hero.v)}</span>${hero.u ? `<span class="ru">${esc(hero.u)}</span>` : ''}<small>${small}</small></div><div class="kv">${rows}</div></div>`
      }
      return `<div class="note">${esc(t('readings.noData'))}</div>`
    }
    function fieldControlHtml(field, value, prefix) {
      const key = esc(field.key)
      const label = esc(field.label)
      const attr = prefix === 'post' ? 'data-field-key' : 'data-param-key'
      if (field.type === 'boolean') {
        return `<label class="${prefix === 'post' ? 'pd-field' : 'param'}"><span>${label}</span><input type="checkbox" ${attr}="${key}" ${value ? 'checked' : ''}></label>`
      }
      if (Array.isArray(field.enum) && field.enum.length) {
        const options = field.enum.map((option) => `<option value="${esc(String(option))}"${String(option) === String(value) ? ' selected' : ''}>${esc(String(option))}</option>`).join('')
        return `<label class="${prefix === 'post' ? 'pd-field' : 'param'}"><span>${label}</span><select ${attr}="${key}">${options}</select></label>`
      }
      const numeric = field.type === 'number' || field.type === 'integer'
      if (numeric && field.minimum !== undefined && field.maximum !== undefined) {
        const step = field.type === 'integer' ? 1 : 0.5
        const output = prefix === 'post' ? '' : `<output data-param-output="${key}">${esc(String(value))}</output>`
        return `<label class="${prefix === 'post' ? 'pd-field' : 'param'}"><span>${label}</span><input type="range" ${attr}="${key}" min="${esc(field.minimum)}" max="${esc(field.maximum)}" step="${step}" value="${esc(String(value))}">${output}</label>`
      }
      if (numeric) {
        return `<label class="${prefix === 'post' ? 'pd-field' : 'param'}"><span>${label}</span><input type="number" ${attr}="${key}" step="${field.type === 'integer' ? '1' : 'any'}" value="${esc(String(value ?? ''))}"></label>`
      }
      return `<label class="${prefix === 'post' ? 'pd-field' : 'param'}"><span>${label}</span><input type="text" ${attr}="${key}" value="${esc(String(value ?? ''))}"></label>`
    }
    function renderProps(pane, detail) {
      if (isFigure(detail)) {
        const visual = pane.activePubRef === detail.publicationRef && pane.figVisual ? pane.figVisual : defaultVisual()
        const index = figureIndex(visual, detail)
        const figure = (detail.figures || [])[index] || (detail.figures || [])[0]
        let html = `<div class="kv">${kvRow(t('props.type'), esc(detail.kind === 'figure_group' ? t('props.figureGroup') : t('props.image')))}${kvRow(t('props.version'), `v${detail.version} / v${effectiveLatest(detail)}${detail.version === effectiveLatest(detail) ? ` · ${esc(t('badge.latest'))}` : ''}`)}${detail.kind === 'figure_group' ? kvRow(t('props.layout'), `${(detail.figures || []).length} ${esc(t('pane.figures'))} · ${detail.columns || 1} ${esc(t('pane.columns'))}`) : ''}${detail.kind === 'figure_group' ? kvRow(t('props.currentFigure'), `${index + 1} / ${(detail.figures || []).length}${figure && figure.title ? ` · ${esc(figure.title)}` : ''}`) : ''}${figure ? kvRow(t('props.size'), `${figure.width}×${figure.height} px`) : ''}${detail.publicationRef ? kvRow(t('props.publication'), esc(detail.publicationRef)) : ''}</div>`
        html += `<div class="note">${esc(t('props.staticNote'))}</div>`
        return html
      }
      if (!isNative(detail) && !isResult(detail)) return `<div class="note">${esc(t('readings.noData'))}</div>`
      if (detail.state && detail.state !== 'ok') {
        return `<div class="note">${esc(detail.state === 'accepted' ? t('pane.pending') : errorText(detail.error, stateLabel(detail)))}</div>`
      }
      const servicesEntry = detail.resultRef ? getServicesEntry(detail.resultRef) : null
      if (!detail.resultRef) return `<div class="note">${esc(t('props.serviceMissing'))}</div>`
      if (!servicesEntry) { ensureServices(detail.resultRef); return `<div class="note">${esc(t('props.loading'))}</div>` }
      if (servicesEntry.error) return `<div class="note">${esc(errorText(servicesEntry.error, t('display.error')))}</div>`
      const services = servicesEntry.services || []
      if (!detail.renderer) {
        const available = services.filter((s) => s.kind === 'renderer' && s.enabled !== false && s.available)
        return `<div class="note">${esc(t('props.resultNoDisplay'))} ${available.length ? available.map((s) => `<code>${esc(s.title)} ${esc(s.id)}@${esc(s.version)}</code>`).join('、') : esc(t('display.noAvailable'))}</div><div class="note">${esc(t('pane.noDisplayHint'))}</div>`
      }
      const service = services.find((s) => s.id === detail.renderer.id && s.version === detail.renderer.version)
      if (!service) return `<div class="note">${esc(t('props.serviceMissing'))}</div>`
      let html = `<div class="kv">${kvRow(t('props.display'), `${esc(service.title)} · ${esc(service.id)}@${esc(service.version)}`)}${service.providerId ? kvRow(t('props.provider'), esc(service.providerId)) : ''}</div>`
      const fields = AccCore.schemaFields(service.parameters)
      if (!fields.length) {
        html += `<div class="note">${esc(t('props.noParams'))}</div>`
      } else {
        const pendingKey = `${detail.id}|${detail.renderer.id}@${detail.renderer.version}`
        if (pane.pendingFieldsFor !== pendingKey || !pane.pendingFields) {
          pane.pendingFields = AccCore.initialFieldValues(service.parameters, detail.rendererParams)
          pane.pendingFieldsFor = pendingKey
          pane.applyError = ''
        }
        html += `<div class="props-params">${fields.map((field) => fieldControlHtml(field, pane.pendingFields[field.key], 'inspector')).join('')}</div>`
        html += `<div class="note">${esc(t('props.applyHint'))}</div>`
        html += `<button class="btn primary" type="button" data-apply-renderer-params data-pane-idx="${state.activePane}">${esc(t('action.applyView'))}</button>`
        if (pane.applyError) html += `<div class="note" style="color:var(--err)">${esc(pane.applyError)}</div>`
      }
      html += `<div class="note">${esc(t('props.applyNote'))}</div>`
      return html
    }
    function renderProvenance(detail) {
      const rows = []
      rows.push(kvRow(t('provenance.result'), `${esc(detail.id)} · ${esc(kindLabel(detail))}`))
      if (isFigure(detail)) {
        const refs = Array.isArray(detail.sourceRefs) ? detail.sourceRefs : []
        rows.push(kvRow(t('provenance.source'), refs.length ? refs.map(esc).join('<br>') : `<span class="dim">${esc(t('provenance.unlinked'))}</span>`, refs.length ? '' : 'dim'))
        rows.push(kvRow(t('provenance.version'), `v${detail.version} / v${effectiveLatest(detail)}${detail.version === effectiveLatest(detail) ? ` · ${esc(t('badge.latest'))}` : ''}`))
        rows.push(kvRow(t('provenance.data'), detail.kind === 'figure_group' ? `${(detail.figures || []).length} ${esc(t('pane.figures'))} × ${detail.columns || 1} ${esc(t('pane.columns'))}` : (detail.figures && detail.figures[0] ? `${detail.figures[0].width}×${detail.figures[0].height} px` : '—')))
        if (detail.publicationRef) rows.push(kvRow(t('provenance.publication'), esc(detail.publicationRef)))
        rows.push(kvRow(t('provenance.display'), esc(t('display.staticTitle'))))
      } else {
        const sourceLabel = detail.sourceLabel || ''
        const sourceRef = detail.sourceRef || ''
        const sourceText = sourceLabel || sourceRef
          ? `${esc(sourceLabel || sourceRef)}${sourceLabel && sourceRef ? `<br><span class="dim">${esc(sourceRef)}</span>` : ''}`
          : `<span class="dim">${esc(t('provenance.unlinked'))}</span>`
        rows.push(kvRow(t('provenance.source'), sourceText, sourceText.includes('dim') ? 'dim' : ''))
        rows.push(kvRow(t('provenance.version'), `${esc(detail.sourceVersion || 'v1')} · ${esc(shortHash(detail.sourceHash))}`))
        const payload = isNative(detail) ? getPayload(detail.id) : null
        let dataText = '—'
        if (payload && payload.model === 'grid') dataText = `${payload.shape[0]}×${payload.shape[1]} cells · ${esc((payload.axis?.horizontal || 'x') + ', ' + (payload.axis?.vertical || 'y'))}`
        else if (payload && payload.model === 'points') dataText = `${payload.counts?.valid ?? (payload.points || []).length} ${esc(t('readings.points'))} · x, y`
        else if (isResult(detail)) dataText = esc(detail.resultType || t('kind.result'))
        else dataText = esc(detail.dataModel || '—')
        rows.push(kvRow(t('provenance.data'), dataText))
        rows.push(kvRow(t('provenance.display'), detail.renderer ? esc(`${detail.renderer.id}@${detail.renderer.version}`) : `<span class="dim">${esc(t('provenance.none'))}</span>`, detail.renderer ? '' : 'dim'))
        if (isDerived(detail)) {
          const service = isNative(detail) ? detail.processor : detail.service
          if (service) rows.push(kvRow(t('provenance.derived'), esc(`${service.id}@${service.version}`)))
        } else if (detail.preset) {
          rows.push(kvRow('preset', esc(detail.preset)))
        }
      }
      let html = `<div class="kv">${rows.join('')}</div>`
      if (!standalone) html += `<button class="linkbtn" type="button" data-action="standalone">${esc(t('action.openStandalone'))}</button>`
      return html
    }
    function renderInspector() {
      const pane = activePane()
      const id = pane ? pane.resultId : null
      const detailEntry = getDetailEntry(id)
      const detail = detailEntry && detailEntry.data ? detailEntry.data : null
      const summary = id ? summaryById(id) : null
      if (!id) {
        inspTitle.textContent = '—'
        inspectorBody.innerHTML = `<div class="note">${esc(state.loading ? t('pane.loading') : (!state.online ? t('pane.offline') : t('empty.description')))}</div>`
        return
      }
      inspTitle.textContent = (detail && detail.id) || summary?.id || '—'
      if (!detail) {
        const message = detailEntry && detailEntry.error ? errorText(detailEntry.error) : t('pane.loading')
        inspectorBody.innerHTML = `<div class="note">${esc(message)}</div>`
        return
      }
      const warnings = Array.isArray(detail.warnings) ? detail.warnings : []
      const warningsHtml = warnings.length ? warnings.map(renderWarning).join('') : `<div class="nowarn">${esc(t('warnings.none'))}</div>`
      inspectorBody.innerHTML = `
        <section class="insp-sec" data-insp="readout"><div class="sec-head"><span>${esc(t('readings.title'))}</span><span class="sec-meta">${esc(isFigure(detail) ? t('display.staticTitle') : t('readings.sub'))}</span></div><div data-acc-readout>${readoutHtml(pane, detail)}</div></section>
        <section class="insp-sec" data-insp="props"><div class="sec-head"><span>${esc(t('props.title'))}</span><span class="sec-meta">${esc(t('props.sub'))}</span></div><div data-acc-props>${renderProps(pane, detail)}</div></section>
        <section class="insp-sec" data-insp="provenance"><div class="sec-head"><span>${esc(t('provenance.title'))}</span><span class="sec-meta">${esc(t('provenance.sub'))}</span></div>${renderProvenance(detail)}</section>
        <section class="insp-sec" data-insp="warnings"><div class="sec-head"><span>${esc(t('warnings.title'))}</span><span class="sec-meta">${warnings.length}</span></div><div class="warnlist">${warningsHtml}</div></section>`
    }

    /* ---------------------------------------------------------- menus */
    function displayMenuHtml(paneIndex) {
      const pane = state.panes[paneIndex]
      const detail = pane ? getDetail(pane.resultId) : null
      if (!detail) {
        const entry = pane ? getDetailEntry(pane.resultId) : null
        return `<div class="pm-head"><span class="pm-title">${esc(t('display.title'))}</span><span class="pm-kind">${esc(t('state.loading'))}</span></div><div class="pm-empty">${esc(entry && entry.error ? errorText(entry.error) : t('display.loading'))}</div>`
      }
      if (isFigure(detail)) {
        const figure = (detail.figures || [])[0]
        return `<div class="pm-head"><span class="pm-title">${esc(t('display.title'))}</span><span class="pm-kind">${esc(t('kind.image'))} · ${esc(detail.id)}</span></div><div class="pm-group"><div class="pm-gtitle"><span>${esc(t('display.staticCurrent'))}</span><span class="pm-gmeta">1</span></div><div class="pm-item active" role="menuitem" aria-disabled="true"><span class="pm-ico">✓</span><span class="pm-text"><span class="pm-label">${esc(t('display.staticTitle'))} <span class="badge">${esc(t('kind.image'))}</span></span><span class="pm-sub">${esc(t('display.staticSub'))}${figure ? ` · ${figure.width}×${figure.height} px` : ''}</span></span></div></div><div class="pm-foot">${esc(t('display.staticFooter'))}</div>`
      }
      if (!isNative(detail) && !isResult(detail)) {
        return `<div class="pm-head"><span class="pm-title">${esc(t('display.title'))}</span><span class="pm-kind">${esc(detail.id)}</span></div><div class="pm-empty">${esc(t('display.noAvailable'))}</div>`
      }
      const entry = getServicesEntry(detail.resultRef)
      if (!entry) return `<div class="pm-head"><span class="pm-title">${esc(t('display.title'))}</span><span class="pm-kind">${esc(detail.id)}</span></div><div class="pm-empty">${esc(t('display.loading'))}</div>`
      if (entry.error) return `<div class="pm-head"><span class="pm-title">${esc(t('display.title'))}</span><span class="pm-kind">${esc(detail.id)}</span></div><div class="pm-empty">${esc(errorText(entry.error, t('display.error')))}</div>`
      const renderers = (entry.services || []).filter((s) => s.kind === 'renderer')
      const available = renderers.filter((s) => s.enabled !== false && s.available)
      const unavailable = renderers.filter((s) => !(s.enabled !== false && s.available))
      const current = detail.renderer
      let html = `<div class="pm-head"><span class="pm-title">${esc(t('display.title'))}</span><span class="pm-kind">${esc(detail.resultType || detail.kind)} · ${esc(kindLabel(detail))} · ${esc(detail.id)}</span></div>`
      html += `<div class="pm-group"><div class="pm-gtitle"><span>${esc(t('display.available'))}</span><span class="pm-gmeta">${available.length}</span></div>`
      html += available.length ? available.map((service) => {
        const active = current && current.id === service.id && current.version === service.version
        return `<button class="pm-item${active ? ' active' : ''}" type="button" role="menuitem" data-apply-renderer="${esc(`${service.id}@${service.version}`)}"><span class="pm-ico">${active ? '✓' : '+'}</span><span class="pm-text"><span class="pm-label">${esc(service.title)}${active ? ` <span class="badge">${esc(t('display.current') || '当前')}</span>` : ''}${service.providerId ? ` <span class="pm-badge">${esc(service.providerId)}</span>` : ''}</span><span class="pm-sub">${esc(service.id)}@${esc(service.version)} · ${esc(service.description || '')}</span></span></button>`
      }).join('') : `<div class="pm-empty">${esc(t('display.noAvailable'))}</div>`
      html += '</div>'
      if (unavailable.length) {
        html += `<div class="pm-group"><div class="pm-gtitle"><span>${esc(t('display.unavailable'))}</span><span class="pm-gmeta">${unavailable.length}</span></div>`
        html += unavailable.map((service) => `<div class="pm-item" role="menuitem" aria-disabled="true"><span class="pm-ico">·</span><span class="pm-text"><span class="pm-label">${esc(service.title)} <span class="pm-badge">${esc(service.reason || 'CAPABILITY_MISMATCH')}</span></span><span class="pm-sub">${esc(service.id)}@${esc(service.version)} · ${esc(service.reasonMessage || t('serviceUnavailable'))}</span></span></div>`).join('')
        html += '</div>'
      }
      html += `<div class="pm-foot">${esc(t('display.footer'))}</div>`
      return html
    }
    function addMenuHtml() {
      const items = allItems()
      let list = ''
      for (const item of items) {
        const group = buildGroups().find((g) => g.items.some((x) => x.id === item.id))
        const inPanes = state.panes.map((pane, i) => pane.resultId === item.id ? i + 1 : null).filter(Boolean)
        const badges = [isDerived(item) ? t('badge.derived') : '', item.kind === 'result' ? t('badge.noPreview') : ''].filter(Boolean)
        list += `<button class="pm-item" type="button" role="menuitem" data-add-result="${esc(item.id)}"><span class="pm-ico">${inPanes.length ? '↗' : '+'}</span><span class="pm-text"><span class="pm-label">${esc(item.title || item.id)}${badges.length ? ` <span class="badge">${esc(badges.join(' / '))}</span>` : ''}</span><span class="pm-sub">${esc(group ? group.label : '')} · ${esc(item.id)}${inPanes.length ? ` · ${esc(t('menu.inPane'))} ${inPanes.join('/')}` : ''}</span></span></button>`
      }
      return `<div class="pm-head"><span class="pm-title">${esc(t('menu.addTitle'))}</span><span class="pm-kind">${state.panes.length}${esc(t('menu.addKindPrefix'))}</span></div><div class="pm-group">${list || `<div class="pm-empty">${esc(t('menu.addEmpty'))}</div>`}</div><div class="pm-foot">${esc(t('menu.addFooter'))}</div>`
    }
    function renderMenus() {
      for (const btn of $$('[data-open-display]')) {
        const idx = Number(btn.dataset.paneIdx ?? (btn.closest('[data-pane]')?.dataset.pane ?? -1))
        btn.setAttribute('aria-expanded', state.menu && state.menu.type === 'display' && state.menu.paneIndex === idx ? 'true' : 'false')
      }
      const addBtn = $('#btn-add-pane')
      if (addBtn) addBtn.setAttribute('aria-expanded', state.menu && state.menu.type === 'add' ? 'true' : 'false')
      if (!state.menu) { popmenu.hidden = true; popmenu.innerHTML = ''; return }
      if (state.menu.type === 'display') popmenu.innerHTML = displayMenuHtml(state.menu.paneIndex)
      else if (state.menu.type === 'add') popmenu.innerHTML = addMenuHtml()
      else { popmenu.hidden = true; return }
      popmenu.hidden = false
      popmenu.style.width = state.compact ? 'min(340px, calc(100% - 16px))' : 'min(380px, calc(100% - 16px))'
      const wr = windowEl.getBoundingClientRect()
      const ar = state.menu.anchorRect
      const mw = popmenu.offsetWidth; const mh = popmenu.offsetHeight
      const left = clamp(ar.left - wr.left, 8, Math.max(8, wr.width - mw - 8))
      let top = ar.bottom - wr.top + 4
      if (top + mh > wr.height - 8) top = Math.max(8, ar.top - wr.top - mh - 4)
      popmenu.style.left = `${left}px`
      popmenu.style.top = `${top}px`
    }
    function anchorRect(anchor) {
      const r = anchor.getBoundingClientRect()
      return { left: r.left, top: r.top, bottom: r.bottom, right: r.right }
    }
    async function openDisplayMenu(paneIndex, anchor) {
      const pane = state.panes[paneIndex]
      if (!pane || !pane.resultId) return
      if (state.activePane !== paneIndex) setActivePane(paneIndex)
      state.helpOpen = false; renderHelp()
      state.menu = { type: 'display', paneIndex, anchorRect: anchorRect(anchor), loading: true }
      renderMenus()
      const detail = await ensureDetail(pane.resultId)
      if (detail && !isFigure(detail) && detail.resultRef) await ensureServices(detail.resultRef)
      if (!state.menu || state.menu.type !== 'display' || state.menu.paneIndex !== paneIndex) return
      state.menu.loading = false
      renderMenus()
    }
    function openAddMenu(anchor) {
      state.helpOpen = false; renderHelp()
      state.menu = { type: 'add', paneIndex: state.activePane, anchorRect: anchorRect(anchor) }
      renderMenus()
    }
    function closeMenu() { if (state.menu) { state.menu = null; renderMenus() } }

    /* ------------------------------------------------------ postprocess */
    function postFieldValues(card) {
      const values = {}
      for (const input of card.querySelectorAll('[data-field-key]')) {
        const key = input.getAttribute('data-field-key')
        if (input.type === 'checkbox') values[key] = !!input.checked
        else values[key] = input.value
      }
      return values
    }
    function findService(entry, id, version) {
      return entry && Array.isArray(entry.services) ? entry.services.find((s) => s.id === id && s.version === version) || null : null
    }
    function renderPostModal() {
      const post = state.post
      const detail = post.resultId ? getDetail(post.resultId) : null
      const summary = post.resultId ? summaryById(post.resultId) : null
      postSub.textContent = detail ? `${detail.title || detail.id} · ${detail.id} · ${kindLabel(detail)}` : (summary ? `${summary.title || summary.id} · ${summary.id}` : '')
      if (post.loading) {
        postBody.innerHTML = `<div class="pd-empty">${esc(t('post.loading'))}</div>`
        postNote.textContent = t('post.footer')
        return
      }
      if (post.error) {
        postBody.innerHTML = `<div class="pd-empty">${esc(errorText(post.error, t('post.error')))}</div>`
        postNote.textContent = t('post.footer')
        return
      }
      if (!detail) {
        postBody.innerHTML = `<div class="pd-empty">${esc(t('post.loading'))}</div>`
        postNote.textContent = t('post.footer')
        return
      }
      if (isFigure(detail)) {
        postBody.innerHTML = `<div class="pd-static-note"><strong>${esc(t('post.staticTitle'))}</strong><br>${esc(t('post.staticNote'))}</div>`
        postNote.textContent = t('post.staticFooter')
        return
      }
      const resultEntry = detail.resultRef ? getServicesEntry(detail.resultRef) : null
      const sourceEntry = detail.sourceRef ? getServicesEntry(detail.sourceRef) : null
      if (!resultEntry || resultEntry.loading || (detail.sourceRef && (!sourceEntry || sourceEntry.loading))) {
        postBody.innerHTML = `<div class="pd-empty">${esc(t('post.loading'))}</div>`
        postNote.textContent = t('post.footer')
        return
      }
      if (resultEntry.error) {
        postBody.innerHTML = `<div class="pd-empty">${esc(errorText(resultEntry.error, t('post.error')))}</div>`
        postNote.textContent = t('post.footer')
        return
      }
      const available = []
      const seen = new Set()
      for (const service of (resultEntry.services || [])) {
        if (service.kind !== 'processor' || service.enabled === false || !service.available) continue
        const key = `${service.id}@${service.version}`
        if (seen.has(key)) continue
        seen.add(key)
        available.push({ service, context: 'result', inputRef: detail.resultRef, inputKind: detail.resultType || detail.kind })
      }
      if (sourceEntry && !sourceEntry.error && sourceEntry.services) {
        for (const service of sourceEntry.services) {
          if (service.kind !== 'processor' || service.enabled === false || !service.available) continue
          const key = `${service.id}@${service.version}`
          if (seen.has(key)) continue
          seen.add(key)
          available.push({ service, context: 'source', inputRef: detail.sourceRef, inputKind: sourceEntry.input?.capabilities?.join(', ') || '' })
        }
      }
      const installed = (resultEntry.services || []).filter((s) => s.kind === 'processor')
      const unavailable = installed.filter((s) => !seen.has(`${s.id}@${s.version}`))
      let html = `<p class="pd-intro">${esc(t('post.intro'))}</p>`
      if (available.length) {
        html += `<div class="pd-section-title">${esc(t('post.available'))}（${available.length}）</div>`
        for (const entry of available) {
          const service = entry.service
          const values = AccCore.initialFieldValues(service.parameters, null)
          const fields = AccCore.schemaFields(service.parameters)
          const contextText = entry.context === 'result'
            ? `${t('post.inputResult')} ${detail.id}（${detail.resultType || detail.kind}）`
            : `${t('post.inputSource')} ${detail.sourceRef}（${sourceEntry?.input?.capabilities?.join(', ') || ''}）`
          html += `<div class="pd-proc" data-proc="${esc(service.id)}" data-proc-version="${esc(service.version)}" data-input-kind="${esc(entry.context)}"><div class="pd-proc-head"><div class="pd-main"><div class="pd-label">${esc(service.title)}${service.providerId ? ` <span class="pm-badge">${esc(service.providerId)}</span>` : ''} <span class="pm-badge">${esc(service.id)}@${esc(service.version)}</span></div><div class="pd-desc">${esc(service.description || '')}</div></div><span class="pd-status">${esc(entry.context === 'result' ? t('post.currentResult') : t('post.relatedSource'))}</span></div><div class="pd-ctx">${esc(contextText)}</div><div class="pd-fields">${fields.map((field) => fieldControlHtml(field, values[field.key], 'post')).join('')}</div><div class="pd-run-row"><span class="pd-error" role="alert"></span><button class="btn primary" type="button" data-run-proc="${esc(service.id)}" data-run-version="${esc(service.version)}" data-run-input="${esc(entry.context)}">${esc(t('post.run'))}</button></div></div>`
        }
      } else {
        html += `<div class="pd-empty">${esc(t('post.noAvailable'))}</div>`
      }
      if (unavailable.length) {
        html += `<div class="pd-section-title">${esc(t('post.unavailable'))}（${unavailable.length}）</div><div class="pd-unavail">`
        for (const service of unavailable) {
          const sourceService = findService(sourceEntry, service.id, service.version)
          const reason = service.reason || sourceService?.reason || 'CAPABILITY_MISMATCH'
          const message = service.reasonMessage || sourceService?.reasonMessage || ''
          html += `<div class="pd-unavail-item"><div class="pd-label">${esc(service.title)} <span class="pm-badge">${esc(reason)}</span> <span class="pm-badge">${esc(service.id)}@${esc(service.version)}</span></div><div class="pd-desc">${esc(service.description || '')}${message ? `<br>${esc(message)}` : ''}</div></div>`
        }
        html += '</div>'
      }
      postBody.innerHTML = html
      postNote.textContent = t('post.footer')
    }
    async function openPostModal(paneIndex) {
      const pane = state.panes[paneIndex]
      if (!pane || !pane.resultId) return
      if (state.activePane !== paneIndex) setActivePane(paneIndex)
      state.menu = null; renderMenus()
      state.helpOpen = false; renderHelp()
      state.post = { open: true, paneIndex, resultId: pane.resultId, loading: true, error: null }
      postScrim.hidden = false
      renderPostModal()
      const detail = await ensureDetail(pane.resultId)
      if (!state.post.open || state.post.resultId !== pane.resultId) return
      if (!detail) { state.post.loading = false; state.post.error = { code: 'RESULT_UNAVAILABLE', message: t('pane.unavailable') }; renderPostModal(); return }
      if (!isFigure(detail)) {
        if (detail.resultRef) await ensureServices(detail.resultRef)
        if (detail.sourceRef) await ensureServices(detail.sourceRef)
      }
      if (!state.post.open || state.post.resultId !== pane.resultId) return
      state.post.loading = false
      renderPostModal()
      requestAnimationFrame(() => { try { postDialog.focus() } catch { /* optional */ } })
    }
    function closePostModal() {
      state.post.open = false
      state.post.loading = false
      postScrim.hidden = true
    }

    /* -------------------------------------------------------- invocation */
    async function invokeService(serviceId, version, inputRef, params) {
      return AccCore.postJson('/acc/api/invoke', { serviceId, version, inputRef, params })
    }
    async function afterInvoke(targetId, paneIndex, derived) {
      if (!targetId) return
      state.activePane = paneIndex
      state.newIds = []
      state.menu = null; renderMenus()
      closePostModal()
      await refreshList({ suppressNew: true })
      if (!summaryById(targetId)) {
        const detail = await ensureDetail(targetId)
        if (detail) { list.pinned.set(targetId, detailSummary(detail)); renderTree(); renderResultBar() }
      }
      const existing = paneIndexOfResult(targetId)
      if (existing >= 0) state.activePane = existing
      else {
        const pane = state.panes[paneIndex] || state.panes[0]
        if (pane) { setPaneResult(pane, targetId); ensurePaneData(pane) }
      }
      renderAll()
      toast(`${derived ? t('toast.derivedTitle') : t('toast.appliedTitle')}${targetId}`)
      notifySelection()
    }
    async function applyRendererFromMenu(paneIndex, idVersion) {
      const [id, version] = String(idVersion).split('@')
      const pane = state.panes[paneIndex]; const detail = pane ? getDetail(pane.resultId) : null
      if (!detail || !detail.resultRef) return
      const entry = getServicesEntry(detail.resultRef)
      const service = findService(entry, id, version)
      if (!service) { toast(t('props.serviceMissing')); return }
      const params = AccCore.paramsFromFieldValues(service.parameters, AccCore.initialFieldValues(service.parameters, null))
      const response = await invokeService(service.id, service.version, detail.resultRef, params)
      if (response && response.ok && response.viewId) await afterInvoke(response.viewId, paneIndex, false)
      else toast(errorText(response?.error, t('post.error')))
    }
    async function applyRendererParams(paneIndex) {
      const pane = state.panes[paneIndex]; const detail = pane ? getDetail(pane.resultId) : null
      if (!pane || !detail || !detail.resultRef || !detail.renderer || pane.applying) return
      const entry = getServicesEntry(detail.resultRef)
      const service = findService(entry, detail.renderer.id, detail.renderer.version)
      if (!service) { pane.applyError = t('props.serviceMissing'); renderInspector(); return }
      pane.applying = true
      pane.applyError = ''
      const params = AccCore.paramsFromFieldValues(service.parameters, pane.pendingFields || AccCore.initialFieldValues(service.parameters, detail.rendererParams))
      const response = await invokeService(service.id, service.version, detail.resultRef, params)
      pane.applying = false
      if (response && response.ok && response.viewId) await afterInvoke(response.viewId, paneIndex, false)
      else { pane.applyError = errorText(response?.error, t('post.error')); renderInspector() }
    }
    async function runProcessorFromModal(button) {
      const card = button.closest('.pd-proc')
      if (!card) return
      const serviceId = button.dataset.runProc
      const version = button.dataset.runVersion
      const inputKind = button.dataset.runInput
      const detail = getDetail(state.post.resultId)
      if (!detail) return
      const resultEntry = detail.resultRef ? getServicesEntry(detail.resultRef) : null
      const sourceEntry = detail.sourceRef ? getServicesEntry(detail.sourceRef) : null
      const service = findService(inputKind === 'source' ? sourceEntry : resultEntry, serviceId, version)
      if (!service) {
        const err = card.querySelector('.pd-error'); if (err) err.textContent = t('post.error')
        return
      }
      const values = postFieldValues(card)
      const params = AccCore.paramsFromFieldValues(service.parameters, values)
      const inputRef = inputKind === 'source' ? detail.sourceRef : detail.resultRef
      const original = button.textContent
      button.disabled = true
      button.textContent = t('post.working')
      const response = await invokeService(service.id, service.version, inputRef, params)
      if (response && response.ok) {
        const target = response.viewId || response.resultId
        if (target) {
          const paneIndex = state.post.paneIndex
          await afterInvoke(target, paneIndex, true)
          return
        }
      }
      button.disabled = false
      button.textContent = original
      const errorEl = card.querySelector('.pd-error')
      if (errorEl) errorEl.textContent = errorText(response?.error, t('post.error'))
    }

    /* ---------------------------------------------------------- render */
    function renderHelp() {
      helpPopover.hidden = !state.helpOpen
      const btn = $('[data-action="help"]')
      if (btn) btn.setAttribute('aria-expanded', state.helpOpen ? 'true' : 'false')
    }
    function renderAll() {
      state.menu = null
      state.helpOpen = false
      root.dataset.theme = state.theme
      root.classList.toggle('layout-compact', state.compact)
      renderTree()
      renderResultBar()
      renderPanes()
      renderInspector()
      renderMenus()
      renderHelp()
      updateOffline()
    }

    /* ---------------------------------------------------------- events */
    function handleResultSelect(id) {
      if (id) selectResult(id)
    }
    function handleInput(event) {
      const target = event.target instanceof Element ? event.target : null
      if (!target) return
      const input = target.closest('input[data-param-key], select[data-param-key], input[data-param-key]')
      if (!input || !target.closest('#inspector')) return
      const pane = activePane(); const detail = pane ? getDetail(pane.resultId) : null
      if (!pane || !detail || !detail.renderer) return
      const key = input.getAttribute('data-param-key')
      if (!key) return
      if (!pane.pendingFields) pane.pendingFields = {}
      if (input.type === 'checkbox') pane.pendingFields[key] = !!input.checked
      else pane.pendingFields[key] = input.value
      const row = input.closest('.param')
      const out = row && row.querySelector('[data-param-output]')
      if (out && input.type === 'range') out.textContent = input.value
      pane.applyError = ''
    }
    function handleKey(event) {
      const tag = (event.target && event.target.tagName || '').toLowerCase()
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (event.target && event.target.isContentEditable)
      if (event.key === 'Escape') {
        if (state.post.open) { closePostModal(); event.preventDefault(); return }
        if (state.menu) { closeMenu(); event.preventDefault(); return }
        if (state.helpOpen) { state.helpOpen = false; renderHelp(); event.preventDefault(); return }
        return
      }
      if (typing || event.ctrlKey || event.metaKey || event.altKey) return
      if (state.post.open) return
      if (event.key === 't' || event.key === 'T') { toggleTheme(); event.preventDefault(); return }
      if (event.key === '?' || event.key === 'h' || event.key === 'H') {
        state.helpOpen = !state.helpOpen; state.menu = null; renderMenus(); renderHelp(); event.preventDefault(); return
      }
      if (event.key === 'd' || event.key === 'D') {
        const btn = root.querySelector(`[data-open-display][data-pane-idx="${state.activePane}"]`)
        if (btn) {
          if (state.menu && state.menu.type === 'display' && state.menu.paneIndex === state.activePane) closeMenu()
          else openDisplayMenu(state.activePane, btn)
        }
        event.preventDefault(); return
      }
      if (event.key === 'p' || event.key === 'P') { openPostModal(state.activePane); event.preventDefault(); return }
      if (event.key === 'r' || event.key === 'R') {
        const runtime = paneRuntime.get(state.activePane)
        if (runtime) runtime.reset()
        else { const fr = figureRuntimes.get(state.activePane); if (fr) fr.fit() }
        event.preventDefault(); return
      }
      if (event.key >= '1' && event.key <= '9') {
        const item = allItems()[Number(event.key) - 1]
        if (item) { selectResult(item.id); event.preventDefault() }
      }
    }
    function closeTransient() {
      let changed = false
      if (state.menu) { state.menu = null; changed = true }
      if (state.helpOpen) { state.helpOpen = false; changed = true }
      if (changed) { renderMenus(); renderHelp() }
    }
    function handleClick(event) {
      const target = event.target instanceof Element ? event.target : null
      if (!target) return
      if (target.id === 'post-scrim' || target.closest('#post-close') || target.closest('#post-x')) { closePostModal(); return }
      if (state.post.open) {
        const run = target.closest('[data-run-proc]')
        if (run) runProcessorFromModal(run)
        return
      }
      if (target.closest('#popmenu')) {
        const apply = target.closest('[data-apply-renderer]')
        if (apply) { const paneIndex = state.menu ? state.menu.paneIndex : state.activePane; applyRendererFromMenu(paneIndex, apply.dataset.applyRenderer); return }
        const add = target.closest('[data-add-result]')
        if (add) { addPane(add.dataset.addResult); return }
        return
      }
      if (target.closest('#help-close')) { state.helpOpen = false; renderHelp(); return }
      const actionEl = target.closest('[data-action]')
      if (actionEl) {
        const action = actionEl.dataset.action
        if (action === 'refresh') { manualRefresh(); return }
        if (action === 'theme') { toggleTheme(); return }
        if (action === 'help') { state.helpOpen = !state.helpOpen; state.menu = null; renderMenus(); renderHelp(); return }
        if (action === 'standalone') { openStandaloneFor(activePane()?.resultId); return }
      }
      if (target.closest('#new-results')) {
        const id = state.newIds.find((item) => summaryById(item))
        state.newIds = []
        if (id) selectResult(id)
        renderStageBar()
        return
      }
      if (target.closest('[data-tree-more]')) { loadMore(); return }
      const treeAll = target.closest('[data-tree-all]')
      if (treeAll) {
        if (treeAll.dataset.treeAll === 'collapse') state.collapsed = new Set(buildGroups().map((group) => group.id))
        else state.collapsed = new Set()
        renderTree(); return
      }
      const twisty = target.closest('[data-twisty]')
      if (twisty) {
        const id = twisty.dataset.twisty
        if (state.collapsed.has(id)) state.collapsed.delete(id); else state.collapsed.add(id)
        renderTree(); return
      }
      const sourceBtn = target.closest('[data-source]')
      if (sourceBtn) {
        const group = buildGroups().find((g) => g.id === sourceBtn.dataset.source)
        if (group && group.items.length) {
          state.collapsed.delete(group.id)
          selectResult(group.items[0].id)
        }
        return
      }
      const resBtn = target.closest('[data-res]')
      if (resBtn) { selectResult(resBtn.dataset.res); return }
      const closeBtn = target.closest('[data-pane-close]')
      if (closeBtn) { closePane(Number(closeBtn.dataset.paneClose)); return }
      const openDisplay = target.closest('[data-open-display]')
      if (openDisplay) {
        const idx = Number(openDisplay.dataset.paneIdx ?? openDisplay.closest('[data-pane]')?.dataset.pane ?? state.activePane)
        if (state.activePane !== idx) setActivePane(idx)
        if (state.menu && state.menu.type === 'display' && state.menu.paneIndex === idx) { closeMenu(); return }
        openDisplayMenu(idx, openDisplay); return
      }
      const openPost = target.closest('[data-open-post]')
      if (openPost) {
        const idx = Number(openPost.dataset.openPost ?? openPost.closest('[data-pane]')?.dataset.pane ?? state.activePane)
        openPostModal(idx); return
      }
      const openAdd = target.closest('[data-open-addpane]')
      if (openAdd) {
        if (state.menu && state.menu.type === 'add') closeMenu(); else openAddMenu(openAdd)
        return
      }
      const applyParams = target.closest('[data-apply-renderer-params]')
      if (applyParams) { applyRendererParams(Number(applyParams.dataset.paneIdx ?? state.activePane)); return }
      const resetBtn = target.closest('[data-pane-reset]')
      if (resetBtn) {
        const idx = Number(resetBtn.dataset.paneReset)
        if (state.activePane !== idx) setActivePane(idx)
        const runtime = paneRuntime.get(idx)
        if (runtime) runtime.reset()
        return
      }
      const gridCell = target.closest('[data-grid-cell]')
      if (gridCell) {
        const idx = Number(gridCell.dataset.paneIdx); const cell = Number(gridCell.dataset.gridCell)
        state.activePane = idx
        const pane = state.panes[idx]; const detail = pane ? getDetail(pane.resultId) : null
        if (!pane || !detail) return
        const visual = ensureFigureVisual(pane, detail)
        if (figureIndex(visual, detail) !== cell) visual.view = { mode: 'fit', scale: 1, panX: 0, panY: 0 }
        visual.subIndex = cell; visual.singleMode = true
        saveFigureVisual(pane)
        renderAll()
        return
      }
      const thumb = target.closest('[data-fig-thumb]')
      if (thumb) {
        const idx = Number(thumb.dataset.paneIdx); const next = Number(thumb.dataset.figThumb)
        state.activePane = idx
        const pane = state.panes[idx]; const detail = pane ? getDetail(pane.resultId) : null
        if (!pane || !detail) return
        const visual = ensureFigureVisual(pane, detail)
        if (figureIndex(visual, detail) !== next) visual.view = { mode: 'fit', scale: 1, panX: 0, panY: 0 }
        visual.subIndex = next
        saveFigureVisual(pane)
        renderAll()
        return
      }
      const figAct = target.closest('[data-fig-act]')
      if (figAct) {
        const idx = Number(figAct.dataset.paneIdx); const act = figAct.dataset.figAct
        if (state.activePane !== idx) setActivePane(idx)
        const runtime = figureRuntimes.get(idx)
        if (!runtime) return
        if (act === 'back') runtime.back()
        else if (act === 'fit') runtime.fit()
        else if (act === 'original') runtime.original()
        else if (act === 'zoomin') runtime.zoomBy(1.25)
        else if (act === 'zoomout') runtime.zoomBy(0.8)
        return
      }
      if (state.menu && !target.closest('#popmenu')) { state.menu = null; renderMenus() }
      if (state.helpOpen && !target.closest('#help-popover') && !target.closest('[data-action="help"]')) { state.helpOpen = false; renderHelp() }
    }
    function handlePointerDown(event) {
      const target = event.target instanceof Element ? event.target : null
      if (!target) return
      const paneEl = target.closest('[data-pane]')
      if (paneEl) {
        const idx = Number(paneEl.dataset.pane)
        if (state.activePane !== idx) setActivePane(idx)
      }
      if (!target.closest('input,select,textarea,button,a')) {
        try { root.focus({ preventScroll: true }) } catch { /* optional */ }
      }
    }
    function handleOutsidePointer(event) {
      if (state.menu || state.helpOpen) {
        const path = typeof event.composedPath === 'function' ? event.composedPath() : []
        if (!path.includes(root)) closeTransient()
      }
    }

    /* ----------------------------------------------------------- start */
    root.addEventListener('click', handleClick)
    root.addEventListener('change', (event) => {
      const target = event.target instanceof Element ? event.target : null
      if (target && target.id === 'result-select') handleResultSelect(target.value)
    })
    root.addEventListener('input', handleInput)
    root.addEventListener('keydown', handleKey)
    root.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('pointerdown', handleOutsidePointer)
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (!alive) return
        const width = root.clientWidth
        if (!width) return
        state.width = width
        const compact = width < WIDE_BREAKPOINT
        if (compact !== state.compact) {
          state.compact = compact
          state.menu = null
          root.classList.toggle('layout-compact', compact)
          renderTree(); renderResultBar(); renderPanes(); renderInspector(); renderMenus()
        }
      })
      resizeObserver.observe(root)
    }

    renderAll()
    if (initialId) ensureDetail(initialId)
    refreshList({ initial: true }).then(() => {
      if (!alive) return
      if (!activePane().resultId) {
        const pick = pickInitialItem()
        if (pick) { setPaneResult(activePane(), pick.id); ensurePaneData(activePane()) }
      }
      renderAll()
      startPolling()
    }).catch(() => {
      if (!alive) return
      state.loading = false
      renderAll()
      startPolling()
    })

    return {
      destroy() {
        alive = false
        if (pollTimer) clearInterval(pollTimer)
        if (toastTimer) clearTimeout(toastTimer)
        if (resizeObserver) resizeObserver.disconnect()
        document.removeEventListener('pointerdown', handleOutsidePointer)
        for (const observer of paneObservers) { try { observer.disconnect() } catch { /* ignore */ } }
        root.innerHTML = ''
      },
      refresh: manualRefresh,
      select: selectResult,
    }
  }

  return { mount, texts }
})();
