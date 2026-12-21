/* React shell for the DSH right-sidebar page tab. Generated into client.js
 * after core.js inside the module-loader factory. No host-private API is used. */
const NS = 'accFrontend'
const TYPE_ID = '@local/acc-frontend'
const KIND = 'acc'
const POLL_MS = 3000
const WIDE_BREAKPOINT = 680

const zh = {
  'tab.title': '加速器',
  'guide.title': '加速器结果视图',
  'guide.description': '交互查看 WarpX 场切片、GPT 屏斑、版本化图组与发布图片',
  'pane.title': '加速器结果',
  'state.ok': '就绪',
  'state.accepted': '渲染中',
  'state.failed': '失败',
  'state.offline': '服务不可用',
  'state.empty': '还没有结果',
  'state.unavailable': '不可用',
  'state.loading': '读取中',
  'kind.native_view': '原生视图',
  'kind.image': '图片',
  'kind.figure_group': '图组',
  'kind.result': '结果',
  'resultBadge': '未预览',
  'empty': '还没有结果。让 Agent 调用 acc_show、acc_invoke 或 acc_publish，结果会出现在这里。',
  'offline': '结果服务没有响应（/acc/api/results）。当前画面暂时保留，恢复后会自动刷新。',
  'loading': '正在读取结果…',
  'pending': '渲染中，完成后会在这里出现。',
  'hint': '滚轮缩放 · 拖拽平移 · 双击复位 · 悬停读数',
  'imageHint': '滚轮缩放 · 拖拽平移 · 双击适应窗口',
  'action.reset': '复位',
  'action.refresh': '刷新',
  'action.open': '独立页',
  'action.fit': '适应窗口',
  'action.original': '原始像素',
  'action.zoomIn': '放大',
  'action.zoomOut': '缩小',
  'action.backToGroup': '返回图组',
  'action.loadMore': '更早的成果',
  'action.loadingMore': '加载中…',
  'action.apply': '应用',
  'action.show': '展示',
  'action.postprocess': '后处理',
  'action.working': '运行中…',
  'readings': '读数',
  'warnings': '提醒',
  'source': '来源',
  'unlinked': '未关联运行',
  'version': '版本',
  'latest': '最新',
  'position': '组内',
  'newerVersionPrefix': '新版本 v',
  'newerVersionSuffix': ' 可用 · 当前仍查看此版',
  'newNoticePrefix': '有新结果 ',
  'newNoticeSuffix': ' 条 · 当前视图未切换（点击收起）',
  'list.title': '成果',
  'list.countPrefix': '共 ',
  'list.currentTag': '当前查看',
  'list.pinnedTag': '当前查看（不在最近一页）',
  'list.empty': '还没有可列出的成果。',
  'noPreview': '已生成，当前无法预览：没有可用的展示服务。',
  'assetMissing': '原图或缩略图缺失，该版本暂不可预览。',
  'resultUnavailable': '结果当前不可用。',
  'dataUnavailable': '原生视图的数据读取失败。',
  'imageUnavailable': '图片无法加载。',
  'groupsEmpty': '图组没有可显示的图片。',
  'serviceUnavailable': '已安装，但缺少匹配的输入',
  'serviceDisabled': '此精确版本已停用',
  'serviceError': '服务调用失败',
  'formApplied': '已创建新视图',
  'formNoParams': '此服务没有可调参数。',
  'pinned': '当前',
}

const en = {
  'tab.title': 'Accelerator',
  'guide.title': 'Accelerator result view',
  'guide.description': 'Inspect WarpX slices, GPT screen spots, versioned figure groups and published images',
  'pane.title': 'Accelerator results',
  'state.ok': 'ready',
  'state.accepted': 'rendering',
  'state.failed': 'failed',
  'state.offline': 'service down',
  'state.empty': 'no result yet',
  'state.unavailable': 'unavailable',
  'state.loading': 'loading',
  'kind.native_view': 'Native view',
  'kind.image': 'Image',
  'kind.figure_group': 'Figure group',
  'kind.result': 'Result',
  'resultBadge': 'No preview',
  'empty': 'No result yet. Ask the Agent to call acc_show, acc_invoke or acc_publish and results will appear here.',
  'offline': 'The results service does not answer (/acc/api/results). The current view is kept until it recovers.',
  'loading': 'Reading result…',
  'pending': 'Rendering; it will appear here when ready.',
  'hint': 'wheel to zoom · drag to pan · double-click to reset · hover to read',
  'imageHint': 'wheel to zoom · drag to pan · double-click to fit',
  'action.reset': 'Reset',
  'action.refresh': 'Refresh',
  'action.open': 'Standalone',
  'action.fit': 'Fit',
  'action.original': '100%',
  'action.zoomIn': 'Zoom in',
  'action.zoomOut': 'Zoom out',
  'action.backToGroup': 'Back to group',
  'action.loadMore': 'Earlier results',
  'action.loadingMore': 'Loading…',
  'action.apply': 'Apply',
  'action.show': 'Display',
  'action.postprocess': 'Post-process',
  'action.working': 'Running…',
  'readings': 'Readings',
  'warnings': 'Warnings',
  'source': 'Source',
  'unlinked': 'Not linked to a run',
  'version': 'Version',
  'latest': 'latest',
  'position': 'Figure',
  'newerVersionPrefix': 'New version v',
  'newerVersionSuffix': ' available · still showing this version',
  'newNoticePrefix': 'New results: ',
  'newNoticeSuffix': ' · current view kept (click to dismiss)',
  'list.title': 'Results',
  'list.countPrefix': 'Total ',
  'list.currentTag': 'Viewing',
  'list.pinnedTag': 'Viewing (outside the latest page)',
  'list.empty': 'No results to list yet.',
  'noPreview': 'Generated, but no display service is available to preview it.',
  'assetMissing': 'The original image or thumbnail is missing; this version cannot be previewed.',
  'resultUnavailable': 'This result is currently unavailable.',
  'dataUnavailable': 'Reading the native view data failed.',
  'imageUnavailable': 'The image could not be loaded.',
  'groupsEmpty': 'This figure group has no displayable images.',
  'serviceUnavailable': 'Installed, but needs a different input',
  'serviceDisabled': 'This exact version is disabled',
  'serviceError': 'Service invocation failed',
  'formApplied': 'A new view was created',
  'formNoParams': 'This service has no adjustable parameters.',
  'pinned': 'Current',
}

let translate = (key) => key
const useT = () => translate

const S = {
  root: {
    display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0,
    boxSizing: 'border-box', padding: '10px 10px 8px', gap: '6px',
    color: 'var(--dsw-alias-label-primary)', overflow: 'hidden',
  },
  header: { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0, flex: '0 0 auto' },
  titleRow: { display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 },
  title: {
    flex: '1 1 auto', minWidth: 0, fontSize: '12.5px', fontWeight: 600,
    color: 'var(--dsw-alias-label-primary)', overflow: 'hidden',
    textOverflow: 'ellipsis', whiteSpace: 'nowrap',
  },
  subMeta: {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3px 6px',
    fontSize: '10.5px', color: 'var(--dsw-alias-label-secondary)', minWidth: 0,
  },
  chip: {
    flex: '0 0 auto', fontSize: '10px', lineHeight: '15px', padding: '0 6px',
    borderRadius: '999px', border: '1px solid var(--dsw-alias-border-l2)',
    color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'nowrap',
  },
  chipOk: { color: 'var(--dsw-alias-state-success-primary)' },
  chipFail: { color: 'var(--dsw-alias-state-error-primary)' },
  chipWait: { color: 'var(--dsw-alias-state-warn-primary)' },
  chipInfo: { color: 'var(--dsw-alias-link)' },
  toolbar: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '5px', minWidth: 0 },
  button: {
    flex: '0 0 auto', height: '23px', padding: '0 7px', fontSize: '11px',
    color: 'var(--dsw-alias-label-primary)', background: 'transparent',
    border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '5px', cursor: 'pointer',
  },
  linkBtn: {
    flex: '0 0 auto', height: '23px', padding: '0 7px', fontSize: '11px',
    color: 'var(--dsw-alias-link)', background: 'transparent',
    border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '5px', cursor: 'pointer',
  },
  versionRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px', fontSize: '10.5px', color: 'var(--dsw-alias-label-secondary)' },
  versionChip: {
    height: '20px', padding: '0 6px', fontSize: '10px', borderRadius: '4px',
    color: 'var(--dsw-alias-label-secondary)', background: 'transparent',
    border: '1px solid var(--dsw-alias-border-l2)', cursor: 'pointer',
  },
  versionChipActive: { color: 'var(--dsw-alias-label-primary)', borderColor: 'var(--dsw-alias-link)', fontWeight: 600 },
  newNotice: {
    flex: '0 0 auto', alignSelf: 'flex-start', fontSize: '10.5px', padding: '2px 7px',
    color: 'var(--dsw-alias-state-warn-label)', background: 'var(--dsw-alias-state-warn-tertiary)',
    border: '1px solid var(--dsw-alias-state-warn-secondary)', borderRadius: '999px', cursor: 'pointer',
  },
  offlineBanner: {
    fontSize: '10.5px', lineHeight: 1.4, padding: '4px 6px', borderRadius: '4px',
    color: 'var(--dsw-alias-state-error-primary)', border: '1px solid var(--dsw-alias-border-l2)',
    background: 'var(--dsw-alias-bg-layer-1)',
  },
  stage: {
    position: 'relative', flex: '1 1 auto', minHeight: '140px', minWidth: 0,
    border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '6px', overflow: 'hidden',
    background: 'var(--dsw-alias-bg-layer-1)', display: 'flex', flexDirection: 'column',
  },
  canvasWrap: { position: 'relative', width: '100%', height: '100%', minHeight: 0 },
  canvas: { display: 'block', width: '100%', height: '100%', cursor: 'grab', touchAction: 'none' },
  notice: {
    position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '0 14px', textAlign: 'center', pointerEvents: 'none',
    fontSize: '11.5px', lineHeight: 1.5, color: 'var(--dsw-alias-label-secondary)',
  },
  noticeSolid: {
    height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '12px 14px', textAlign: 'center', fontSize: '11.5px', lineHeight: 1.5,
    color: 'var(--dsw-alias-label-secondary)',
  },
  noticeErr: { color: 'var(--dsw-alias-label-error)' },
  drawErr: {
    position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '0 14px', textAlign: 'center', fontSize: '11px', lineHeight: 1.5,
    color: 'var(--dsw-alias-label-error)', background: 'var(--dsw-alias-bg-layer-1)',
  },
  hint: {
    flex: '0 0 auto', minHeight: '13px', fontSize: '10px',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    color: 'var(--dsw-alias-label-secondary)', overflow: 'hidden',
    textOverflow: 'ellipsis', whiteSpace: 'nowrap',
  },
  facts: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: '1px 8px', fontSize: '10.5px', minWidth: 0, flex: '0 0 auto' },
  factKey: { color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'nowrap' },
  factVal: {
    color: 'var(--dsw-alias-label-primary)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
  },
  warn: {
    flex: '0 0 auto', fontSize: '10.5px', lineHeight: 1.4, padding: '3px 6px', borderRadius: '4px',
    color: 'var(--dsw-alias-state-warn-label)', background: 'var(--dsw-alias-state-warn-tertiary)',
    border: '1px solid var(--dsw-alias-state-warn-secondary)', maxHeight: '76px', overflowY: 'auto',
  },
  err: { flex: '0 0 auto', fontSize: '10.5px', lineHeight: 1.4, color: 'var(--dsw-alias-label-error)' },
  source: {
    flex: '0 0 auto', fontSize: '10px', color: 'var(--dsw-alias-label-secondary)',
    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
  },
  listWrap: {
    flex: '0 1 auto', display: 'flex', flexDirection: 'column', minHeight: 0, maxHeight: '38%',
    borderTop: '1px solid var(--dsw-alias-border-l2)', paddingTop: '5px', gap: '4px',
  },
  listHead: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10.5px', color: 'var(--dsw-alias-label-secondary)', flex: '0 0 auto' },
  listTitle: { fontWeight: 600, color: 'var(--dsw-alias-label-primary)' },
  listScroll: { overflowY: 'auto', minHeight: 0, display: 'flex', flexDirection: 'column', gap: '4px', paddingRight: '2px' },
  group: { display: 'flex', flexDirection: 'column', gap: '2px' },
  groupHead: { display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0, fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', paddingLeft: '2px' },
  groupTitle: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--dsw-alias-label-secondary)' },
  row: {
    display: 'flex', alignItems: 'center', gap: '6px', width: '100%', minWidth: 0,
    padding: '3px 4px', borderRadius: '5px', background: 'transparent', textAlign: 'left',
    border: '1px solid transparent', cursor: 'pointer', color: 'inherit',
  },
  rowActive: {
    background: 'var(--dsw-alias-bg-layer-1)', borderColor: 'var(--dsw-alias-link)',
  },
  thumbBox: {
    flex: '0 0 auto', width: '32px', height: '32px', borderRadius: '4px',
    border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-1)',
    overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  thumbImg: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  glyph: {
    fontSize: '9px', lineHeight: 1.1, color: 'var(--dsw-alias-label-secondary)',
    textAlign: 'center', padding: '2px', wordBreak: 'break-all',
  },
  rowText: { display: 'flex', flexDirection: 'column', gap: '1px', minWidth: 0, flex: '1 1 auto' },
  rowTitle: { fontSize: '11px', color: 'var(--dsw-alias-label-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  rowMeta: { fontSize: '9.5px', color: 'var(--dsw-alias-label-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  currentTag: {
    flex: '0 0 auto', fontSize: '9px', color: 'var(--dsw-alias-link)',
    border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '999px', padding: '0 4px',
  },
  emptyList: { fontSize: '10.5px', color: 'var(--dsw-alias-label-secondary)', padding: '4px 2px' },
  loadMore: {
    flex: '0 0 auto', alignSelf: 'flex-start', height: '21px', padding: '0 6px', fontSize: '10.5px',
    color: 'var(--dsw-alias-link)', background: 'transparent',
    border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '4px', cursor: 'pointer',
  },
  figStage: { display: 'flex', flexDirection: 'column', width: '100%', height: '100%', minHeight: 0 },
  imageArea: {
    position: 'relative', flex: '1 1 auto', minHeight: 0, overflow: 'hidden',
    touchAction: 'none', userSelect: 'none',
  },
  img: {
    position: 'absolute', left: '50%', top: '50%', maxWidth: 'none', maxHeight: 'none',
    transformOrigin: 'center center', pointerEvents: 'none', userSelect: 'none',
  },
  zoomBadge: {
    position: 'absolute', right: '5px', bottom: '5px', fontSize: '9.5px', padding: '0 4px',
    borderRadius: '3px', color: 'var(--dsw-alias-label-secondary)',
    background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l2)',
    pointerEvents: 'none',
  },
  controls: {
    display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px', padding: '4px 5px',
    borderTop: '1px solid var(--dsw-alias-border-l2)', flex: '0 0 auto',
  },
  ctrlBtn: {
    height: '21px', padding: '0 6px', fontSize: '10.5px', color: 'var(--dsw-alias-label-primary)',
    background: 'transparent', border: '1px solid var(--dsw-alias-border-l2)',
    borderRadius: '4px', cursor: 'pointer',
  },
  ctrlPct: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', marginLeft: 'auto', fontVariantNumeric: 'tabular-nums' },
  caption: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0, flex: '1 1 120px' },
  thumbRow: { display: 'flex', gap: '4px', overflowX: 'auto', padding: '4px 5px', borderTop: '1px solid var(--dsw-alias-border-l2)', flex: '0 0 auto' },
  thumbBtn: {
    flex: '0 0 auto', width: '38px', height: '34px', padding: '2px', borderRadius: '4px',
    border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-1)', cursor: 'pointer',
  },
  thumbBtnActive: { borderColor: 'var(--dsw-alias-link)', boxShadow: '0 0 0 1px var(--dsw-alias-link)' },
  thumbBtnImg: { width: '100%', height: '100%', objectFit: 'contain', display: 'block' },
  gridShell: { flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', padding: '6px' },
  grid: { flex: '1 1 auto', minHeight: 0, display: 'grid', gap: '6px', gridAutoRows: 'minmax(0, 1fr)' },
  gridCell: {
    minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'stretch',
    padding: '3px', gap: '3px', borderRadius: '4px', cursor: 'pointer',
    border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-1)', color: 'inherit',
  },
  gridCellImgWrap: { flex: '1 1 auto', minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  gridCellImg: { maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', objectFit: 'contain', display: 'block' },
  gridCellCaption: { flex: '0 0 auto', fontSize: '9.5px', color: 'var(--dsw-alias-label-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  gridPlaceholder: { minHeight: 0, borderRadius: '4px', border: '1px dashed var(--dsw-alias-border-l2)' },
  menuWrap: { display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'flex-start', flex: '0 0 auto' },
  menu: { fontSize: '10.5px', color: 'var(--dsw-alias-label-primary)', position: 'relative' },
  menuSummary: {
    cursor: 'pointer', userSelect: 'none', padding: '2px 7px', borderRadius: '4px',
    border: '1px solid var(--dsw-alias-border-l2)', color: 'var(--dsw-alias-link)', fontSize: '10.5px',
    listStyle: 'none',
  },
  menuBody: {
    position: 'absolute', zIndex: 5, left: 0, top: '25px', width: '236px', maxHeight: '280px', overflowY: 'auto',
    padding: '7px', borderRadius: '5px', border: '1px solid var(--dsw-alias-border-l2)',
    background: 'var(--dsw-alias-bg-layer-1)', boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
    display: 'flex', flexDirection: 'column', gap: '6px',
  },
  menuService: {
    display: 'flex', flexDirection: 'column', gap: '3px', paddingBottom: '5px',
    borderBottom: '1px solid var(--dsw-alias-border-l2)',
  },
  menuServiceMuted: {
    fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', lineHeight: 1.35,
  },
  menuServiceTitle: { fontSize: '10.5px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)' },
  field: { display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '2px' },
  fieldLabel: { fontSize: '9.5px', color: 'var(--dsw-alias-label-secondary)' },
  input: {
    width: '100%', boxSizing: 'border-box', height: '22px', fontSize: '10.5px',
    padding: '0 4px', color: 'var(--dsw-alias-label-primary)', background: 'transparent',
    border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '4px',
  },
  rangeRow: { display: 'flex', alignItems: 'center', gap: '4px' },
  range: { flex: '1 1 auto', minWidth: 0, accentColor: 'var(--dsw-alias-link)' },
  formActions: { display: 'flex', alignItems: 'center', gap: '5px', marginTop: '3px' },
  formError: { fontSize: '10px', color: 'var(--dsw-alias-label-error)', lineHeight: 1.35, wordBreak: 'break-word' },
  applied: { fontSize: '10px', color: 'var(--dsw-alias-state-success-primary)' },
  iconTag: { fontSize: '9px', color: 'var(--dsw-alias-label-secondary)', padding: '1px 4px', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '3px' },
}

const itemKind = (item) => item?.kind ?? 'result'
const shortHash = (hash) => String(hash ?? '').replace(/^sha256:/, '').slice(0, 10)
const isFigure = (item) => item && (item.kind === 'image' || item.kind === 'figure_group')
const isSelectableAvailable = (item) => (isFigure(item) || item?.kind === 'native_view') && (item.state === 'ok' || item.state === 'accepted')
const kindGlyph = (item) => {
  if (item.kind === 'native_view') return '∿'
  if (item.kind === 'image') return '▣'
  if (item.kind === 'figure_group') return '▦'
  return '◇'
}
const pubIdOf = (item) => (item.publicationRef ? String(item.publicationRef).split('/').pop() : null)
const viewIdForVersion = (publicationRef, version) => {
  const id = publicationRef ? String(publicationRef).split('/').pop() : null
  return id ? `${id}-v${version}` : null
}
const summarySortVersions = (versions) => versions.slice().sort((a, b) => (b.version ?? 0) - (a.version ?? 0))

function sourceLine(item, t) {
  if (isFigure(item)) {
    const refs = Array.isArray(item.sourceRefs) ? item.sourceRefs : []
    return refs.length ? `${t('source')}: ${refs.join(', ')}` : t('unlinked')
  }
  const parts = []
  if (item?.sourceLabel) parts.push(item.sourceLabel)
  if (item?.sourceVersion) parts.push(item.sourceVersion)
  if (!parts.length) return t('unlinked')
  return `${t('source')}: ${parts.join(' · ')}`
}

function stateLabel(item, t) {
  if (!item) return t('state.loading')
  if (item.kind === 'result') return t('resultBadge')
  return t(`state.${item.state ?? 'unavailable'}`)
}

function chipStyle(item) {
  if (item?.kind === 'result') return { ...S.chip, ...S.chipInfo }
  if (item?.state === 'ok') return { ...S.chip, ...S.chipOk }
  if (item?.state === 'failed') return { ...S.chip, ...S.chipFail }
  if (item?.state === 'accepted') return { ...S.chip, ...S.chipWait }
  return { ...S.chip, ...S.chipInfo }
}

/* --------------------------------------------------------------- field UI */

function FieldControl({ field, value, onChange, disabled }) {
  if (field.type === 'boolean') {
    return h('label', { style: S.field },
      h('span', { style: S.fieldLabel }, field.label),
      h('input', { type: 'checkbox', checked: !!value, disabled, onChange: (event) => onChange(event.target.checked) }))
  }
  if (Array.isArray(field.enum) && field.enum.length) {
    return h('label', { style: S.field },
      h('span', { style: S.fieldLabel }, field.label),
      h('select', { style: S.input, value: String(value), disabled, onChange: (event) => onChange(field.enum.find((x) => String(x) === event.target.value) ?? event.target.value) },
        field.enum.map((option) => h('option', { key: String(option), value: String(option) }, String(option)))))
  }
  if (field.type === 'number' || field.type === 'integer') {
    const hasRange = field.minimum !== undefined && field.maximum !== undefined
    const step = field.type === 'integer' ? 1 : 0.5
    if (hasRange) {
      return h('label', { style: S.field },
        h('span', { style: S.fieldLabel }, `${field.label} (${typeof value === 'number' ? Number(value.toFixed(2)) : value})`),
        h('div', { style: S.rangeRow },
          h('input', {
            type: 'range', style: S.range, min: field.minimum, max: field.maximum, step, value: Number(value),
            disabled, onChange: (event) => onChange(Number(event.target.value)),
          })))
    }
    return h('label', { style: S.field },
      h('span', { style: S.fieldLabel }, field.label),
      h('input', {
        type: 'number', style: S.input, value: Number.isFinite(Number(value)) ? Number(value) : '', disabled,
        min: field.minimum, max: field.maximum, step: field.type === 'integer' ? 1 : 'any',
        onChange: (event) => onChange(event.target.value === '' ? '' : Number(event.target.value)),
      }))
  }
  return h('label', { style: S.field },
    h('span', { style: S.fieldLabel }, field.label),
    h('input', {
      type: 'text', style: S.input, value: value === undefined ? '' : String(value), disabled,
      onChange: (event) => onChange(event.target.value),
    }))
}

function ServiceForm({ service, inputRef, existingParams, onApplied, t }) {
  const fields = useMemo(() => AccCore.schemaFields(service.parameters), [service])
  const [values, setValues] = useState(() => AccCore.initialFieldValues(service.parameters, existingParams))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [applied, setApplied] = useState('')
  const submit = async () => {
    if (busy) return
    setBusy(true); setError(''); setApplied('')
    const params = AccCore.paramsFromFieldValues(service.parameters, values)
    const response = await AccCore.postJson('/acc/api/invoke', {
      serviceId: service.id, version: service.version, inputRef, params,
    })
    setBusy(false)
    if (response && response.ok) {
      setApplied(t('formApplied'))
      if (typeof onApplied === 'function') onApplied(response)
    } else {
      const err = response?.error ?? {}
      setError(`${err.code ?? 'SERVICE_FAILED'}: ${err.message ?? ''}`.trim())
    }
  }
  return h('div', { style: S.menuService, 'data-acc-service-form': `${service.id}@${service.version}` },
    h('span', { style: S.menuServiceTitle }, `${service.title} · ${service.id}@${service.version}`),
    fields.length === 0
      ? h('span', { style: S.menuServiceMuted }, t('formNoParams'))
      : fields.map((field) => h(FieldControl, {
        key: field.key, field, value: values[field.key], disabled: busy,
        onChange: (value) => setValues((prev) => ({ ...prev, [field.key]: value })),
      })),
    h('div', { style: S.formActions },
      h('button', { type: 'button', style: S.button, disabled: busy, onClick: submit, 'data-acc-apply-service': `${service.id}@${service.version}` },
        busy ? t('action.working') : t('action.apply'))),
    applied ? h('span', { style: S.applied }, applied) : null,
    error ? h('span', { style: S.formError, 'data-acc-service-error': '' }, error) : null)
}

function ServiceMenu({ kind, services, inputRef, existing, onApplied, t }) {
  const installed = (services ?? []).filter((service) => service.kind === kind && service.enabled !== false)
  if (installed.length === 0) return null
  if (kind === 'processor' && !installed.some((service) => service.available)) return null
  return h('details', { style: S.menu, 'data-acc-service-menu': kind },
    h('summary', { style: S.menuSummary }, kind === 'renderer' ? t('action.show') : t('action.postprocess')),
    h('div', { style: S.menuBody },
      installed.map((service) => {
        if (!service.available) {
          return h('div', { key: `${service.id}@${service.version}`, style: S.menuService, 'data-acc-service-unavailable': `${service.id}@${service.version}` },
            h('span', { style: S.menuServiceTitle }, `${service.title} · ${service.id}@${service.version}`),
            h('span', { style: S.menuServiceMuted }, `${service.reason ?? 'CAPABILITY_MISMATCH'}: ${service.reasonMessage ?? t('serviceUnavailable')}`))
        }
        const match = existing && existing.service && existing.service.id === service.id && existing.service.version === service.version
        return h(ServiceForm, {
          key: `${service.id}@${service.version}`,
          service, inputRef, existingParams: match ? existing.params : undefined, onApplied, t,
        })
      })))
}

/* ----------------------------------------------------------- figure stage */

function FigureStage({ detail, wide, view, setView, subIndex, setSubIndex, singleMode, setSingleMode, t }) {
  const figures = Array.isArray(detail.figures) ? detail.figures : []
  const count = figures.length
  const safeIndex = Math.min(Math.max(0, subIndex), Math.max(0, count - 1))
  const figure = figures[safeIndex]
  const gridMode = detail.kind === 'figure_group' && wide && !singleMode && count > 0
  const areaRef = useRef(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [broken, setBroken] = useState(false)
  const [dragging, setDragging] = useState(false)
  const dragRef = useRef(null)
  const latestRef = useRef({ view, base: 1 })
  const base = figure ? AccCore.fitScale(figure.width, figure.height, box.w, box.h) : 1
  latestRef.current = { view, base, setView }

  useEffect(() => {
    if (gridMode) return undefined
    const el = areaRef.current
    if (!el) return undefined
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [gridMode, detail.id, count])

  useEffect(() => { setBroken(false) }, [figure?.originalUrl])

  useEffect(() => {
    if (gridMode) return undefined
    const el = areaRef.current
    if (!el) return undefined
    const onWheel = (event) => {
      event.preventDefault()
      const cur = latestRef.current
      const rect = el.getBoundingClientRect()
      const px = event.clientX - rect.left - rect.width / 2
      const py = event.clientY - rect.top - rect.height / 2
      const current = cur.view.mode === 'fit' ? cur.base : cur.view.scale
      if (!(current > 0)) return
      const factor = Math.exp(-event.deltaY * 0.0015)
      const nextScale = AccCore.clamp(
        current * factor,
        Math.max(cur.base * 0.1, 0.01),
        Math.max(cur.base * 32, 20),
      )
      const ratio = nextScale / current
      cur.setView({
        mode: 'manual', scale: nextScale,
        panX: cur.view.panX * ratio + px * (1 - ratio),
        panY: cur.view.panY * ratio + py * (1 - ratio),
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [gridMode, detail.id, figure?.originalUrl])

  if (!count) return h('div', { style: { ...S.noticeSolid, ...S.noticeErr }, 'data-acc-error': 'FIGURE_GROUP_EMPTY' }, t('groupsEmpty'))
  if (detail.state !== 'ok') {
    const err = detail.error ?? { code: 'ASSET_MISSING' }
    return h('div', { style: { ...S.noticeSolid, ...S.noticeErr }, 'data-acc-error': err.code }, `${err.code}: ${err.message ?? t('assetMissing')}`)
  }

  const zoomTo = (nextScale, anchorX = 0, anchorY = 0) => {
    const cur = view.mode === 'fit' ? base : view.scale
    if (!(cur > 0)) return
    const clamped = AccCore.clamp(nextScale, Math.max(base * 0.1, 0.01), Math.max(base * 32, 20))
    const ratio = clamped / cur
    setView({
      mode: 'manual', scale: clamped,
      panX: view.panX * ratio + anchorX * (1 - ratio),
      panY: view.panY * ratio + anchorY * (1 - ratio),
    })
  }
  const shownScale = view.mode === 'fit' ? base : view.scale
  const pct = Math.round(shownScale * 100)

  if (gridMode) {
    const columns = AccCore.clamp(Number(detail.columns) || 2, 1, 4)
    const empties = (columns - (count % columns)) % columns
    const cells = figures.map((item, index) => h('button', {
      key: item.index ?? index, type: 'button',
      style: index === safeIndex
        ? { ...S.gridCell, borderColor: 'var(--dsw-alias-link)', boxShadow: '0 0 0 1px var(--dsw-alias-link)' }
        : S.gridCell,
      'data-acc-grid-cell': index, 'data-acc-grid-active': index === safeIndex ? 'true' : undefined,
      title: item.title || `${t('position')} ${index + 1}`,
      onClick: () => {
        if (index !== safeIndex) {
          setView({ mode: 'fit', scale: 1, panX: 0, panY: 0 })
        }
        setSubIndex(index)
        setSingleMode(true)
      },
    },
      h('span', { style: S.gridCellImgWrap },
        h('img', {
          src: item.thumbnailUrl, alt: item.title || '', draggable: false, style: S.gridCellImg,
          onError: (event) => { event.currentTarget.style.visibility = 'hidden' },
        })),
      h('span', { style: S.gridCellCaption }, `${index + 1} / ${count}${item.title ? ` · ${item.title}` : ''}`)))
    const placeholders = Array.from({ length: empties }, (_, index) => h('div', { key: `empty-${index}`, style: S.gridPlaceholder, 'aria-hidden': true }))
    return h('div', { style: S.gridShell, 'data-acc-group-grid': '', 'data-acc-columns': String(columns) },
      h('div', { style: { ...S.grid, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } }, [...cells, ...placeholders]))
  }

  const onPointerDown = (event) => {
    if (event.button !== undefined && event.button !== 0) return
    if (!figure) return
    dragRef.current = {
      x: event.clientX, y: event.clientY, panX: view.panX, panY: view.panY,
      scale: view.mode === 'fit' ? base : view.scale,
    }
    setDragging(true)
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* pointer capture is optional */ }
  }
  const onPointerMove = (event) => {
    const drag = dragRef.current
    if (!drag) return
    setView({
      mode: 'manual', scale: drag.scale,
      panX: drag.panX + (event.clientX - drag.x),
      panY: drag.panY + (event.clientY - drag.y),
    })
  }
  const onPointerUp = (event) => {
    dragRef.current = null
    setDragging(false)
    try { event?.currentTarget?.releasePointerCapture?.(event.pointerId) } catch { /* optional */ }
  }
  const resetFit = () => setView({ mode: 'fit', scale: 1, panX: 0, panY: 0 })

  return h('div', { style: S.figStage, 'data-acc-figure-stage': true },
    h('div', {
      ref: areaRef, style: { ...S.imageArea, cursor: dragging ? 'grabbing' : 'grab' },
      'data-acc-image-area': true,
      onDoubleClick: resetFit, onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp,
    },
      broken
        ? h('div', { style: { ...S.notice, color: 'var(--dsw-alias-label-error)' }, 'data-acc-image-error': '' }, t('imageUnavailable'))
        : h('img', {
          src: figure.originalUrl, alt: figure.title || '', draggable: false,
          'data-acc-image': true,
          style: {
            ...S.img, width: `${figure.width}px`, height: `${figure.height}px`,
            transform: `translate(calc(-50% + ${view.panX}px), calc(-50% + ${view.panY}px)) scale(${shownScale})`,
          },
          onError: () => setBroken(true),
        }),
      h('span', { style: S.zoomBadge }, `${pct}%`)),
    count > 1 ? h('div', { style: S.thumbRow, 'data-acc-thumbs': '' },
      figures.map((item, index) => h('button', {
        key: item.index ?? index, type: 'button',
        style: index === safeIndex ? { ...S.thumbBtn, ...S.thumbBtnActive } : S.thumbBtn,
        title: item.title || `${t('position')} ${index + 1}`,
        'data-acc-group-thumb': index, 'aria-pressed': index === safeIndex,
        onClick: () => {
          if (index !== safeIndex) resetFit()
          setSubIndex(index)
        },
      }, h('img', {
        src: item.thumbnailUrl, alt: '', draggable: false, style: S.thumbBtnImg,
        onError: (event) => { event.currentTarget.style.visibility = 'hidden' },
      })))) : null,
    h('div', { style: S.controls, 'data-acc-image-controls': '' },
      detail.kind === 'figure_group' && wide && singleMode
        ? h('button', { type: 'button', style: S.ctrlBtn, onClick: () => setSingleMode(false), 'data-acc-back-to-group': '' }, t('action.backToGroup'))
        : null,
      h('button', { type: 'button', style: S.ctrlBtn, title: t('action.zoomOut'), onClick: () => zoomTo(shownScale / 1.25), 'data-acc-zoom-out': '' }, '−'),
      h('button', { type: 'button', style: S.ctrlBtn, onClick: resetFit, 'data-acc-fit': '' }, t('action.fit')),
      h('button', { type: 'button', style: S.ctrlBtn, onClick: () => setView({ mode: 'manual', scale: 1, panX: 0, panY: 0 }), 'data-acc-original': '' }, t('action.original')),
      h('button', { type: 'button', style: S.ctrlBtn, title: t('action.zoomIn'), onClick: () => zoomTo(shownScale * 1.25), 'data-acc-zoom-in': '' }, '+'),
      h('span', { style: S.caption },
        count > 1
          ? `${t('position')} ${safeIndex + 1} / ${count}${figure.title ? ` · ${figure.title}` : ''}`
          : (figure.title || '')),
      h('span', { style: S.ctrlPct }, `${pct}%`)))
}

/* ----------------------------------------------------------- native canvas */

function NativeCanvas({ payload, resetToken, onCursor, t }) {
  const canvasRef = useRef(null)
  const geomRef = useRef(null)
  const payloadRef = useRef(payload)
  const viewRef = useRef({ zoom: 1, panX: 0, panY: 0 })
  const dragRef = useRef(null)
  const [drawError, setDrawError] = useState('')
  payloadRef.current = payload
  const repaint = useCallback(() => {
    try {
      geomRef.current = AccCore.paint(canvasRef.current, payloadRef.current, viewRef.current)
      setDrawError('')
    } catch (error) {
      geomRef.current = null
      setDrawError(error instanceof Error ? error.message : String(error))
    }
  }, [])

  useEffect(() => { repaint() }, [payload, repaint])
  useEffect(() => {
    if (resetToken === 0) return
    viewRef.current = { zoom: 1, panX: 0, panY: 0 }
    onCursor('')
    repaint()
  }, [resetToken, onCursor, repaint])
  useEffect(() => {
    const el = canvasRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => repaint())
    observer.observe(el)
    return () => observer.disconnect()
  }, [repaint])
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const onDown = (event) => {
      if (!payloadRef.current) return
      dragRef.current = { x: event.clientX, y: event.clientY, panX: viewRef.current.panX, panY: viewRef.current.panY }
      canvas.style.cursor = 'grabbing'
      try { canvas.setPointerCapture(event.pointerId) } catch { /* optional */ }
    }
    const onMove = (event) => {
      const dragging = dragRef.current
      if (dragging) {
        viewRef.current.panX = dragging.panX + (event.clientX - dragging.x)
        viewRef.current.panY = dragging.panY + (event.clientY - dragging.y)
        repaint()
        return
      }
      if (!payloadRef.current) return
      const rect = canvas.getBoundingClientRect()
      onCursor(AccCore.probe(payloadRef.current, geomRef.current, event.clientX - rect.left, event.clientY - rect.top))
    }
    const onUp = () => {
      dragRef.current = null
      canvas.style.cursor = 'grab'
    }
    const onWheel = (event) => {
      if (!payloadRef.current) return
      event.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const mx = event.clientX - rect.left
      const my = event.clientY - rect.top
      const g = geomRef.current
      if (!g) return
      const [wx, wy] = g.unproject(mx, my)
      const factor = Math.exp(-event.deltaY * 0.0016)
      viewRef.current.zoom = AccCore.clamp(viewRef.current.zoom * factor, 0.2, 200)
      const next = AccCore.buildGeometry(payloadRef.current, canvas.clientWidth, canvas.clientHeight, viewRef.current)
      const [px, py] = next.project(wx, wy)
      viewRef.current.panX += mx - px
      viewRef.current.panY += my - py
      repaint()
    }
    const onLeave = () => onCursor('')
    const onDouble = () => {
      viewRef.current = { zoom: 1, panX: 0, panY: 0 }
      onCursor('')
      repaint()
    }
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)
    canvas.addEventListener('pointerleave', onLeave)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    canvas.addEventListener('dblclick', onDouble)
    return () => {
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('dblclick', onDouble)
    }
  }, [onCursor, repaint])

  return h('div', { style: S.canvasWrap },
    h('canvas', { ref: canvasRef, style: S.canvas, 'data-acc-canvas': '' }),
    drawError
      ? h('div', { style: S.drawErr, 'data-acc-draw-error': drawError }, `DRAW_FAILED: ${drawError}`)
      : null)
}

/* ------------------------------------------------------------- list view */

function ResultList({ items, pinnedItem, selectedId, total, nextOffset, loadingMore, onSelect, onLoadMore, t }) {
  const { groups, order } = useMemo(() => {
    const map = new Map()
    const seq = []
    const add = (item) => {
      if (!item) return
      let key
      if (isFigure(item)) key = `pub:${item.publicationRef}`
      else key = `item:${item.id}`
      if (!map.has(key)) {
        map.set(key, { key, figure: isFigure(item), publicationRef: item.publicationRef ?? null, items: [] })
        seq.push(key)
      }
      const group = map.get(key)
      if (!group.items.some((x) => x.id === item.id)) group.items.push(item)
    }
    for (const item of items) add(item)
    if (pinnedItem && !items.some((item) => item.id === pinnedItem.id)) {
      add(pinnedItem)
      const key = isFigure(pinnedItem) ? `pub:${pinnedItem.publicationRef}` : `item:${pinnedItem.id}`
      const index = seq.indexOf(key)
      if (index > 0) { seq.splice(index, 1); seq.unshift(key) }
    }
    for (const group of map.values()) {
      if (group.figure) group.items = summarySortVersions(group.items)
    }
    return { groups: map, order: seq }
  }, [items, pinnedItem])

  if (order.length === 0) {
    return h('div', { style: S.emptyList, 'data-acc-list-empty': '' }, t('list.empty'))
  }
  return h('div', { style: S.listScroll, 'data-acc-list': '' },
    order.map((key) => {
      const group = groups.get(key)
      const head = group.figure ? summarySortVersions(group.items)[0] : group.items[0]
      return h('div', { key, style: S.group, 'data-acc-group': group.figure ? group.publicationRef : head.id },
        group.figure && group.items.length > 1
          ? h('div', { style: S.groupHead },
            h('span', { style: S.groupTitle, title: head.title }, head.title),
            h('span', { style: S.chip }, t(`kind.${head.kind}`)))
          : null,
        group.items.map((item) => {
          const active = item.id === selectedId
          const figure = isFigure(item)
          const fig = figure && item.figures?.[0]
          const meta = figure
            ? `v${item.version}${item.version === item.latestVersion ? ` · ${t('latest')}` : ''} · ${sourceLine(item, t)}`
            : `${t(`kind.${item.kind}`)} · ${item.state === 'failed' ? (item.error?.code ?? t('state.failed')) : stateLabel(item, t)} · ${sourceLine(item, t)}`
          return h('button', {
            key: item.id, type: 'button',
            style: active ? { ...S.row, ...S.rowActive } : S.row,
            'data-acc-list-row': item.id, 'data-acc-row-kind': item.kind,
            'data-acc-selected': active ? 'true' : undefined,
            title: item.title ?? '',
            onClick: () => onSelect(item.id),
          },
            h('span', { style: S.thumbBox, 'data-acc-thumb': item.id },
              fig && fig.thumbnailUrl
                ? h('img', {
                  src: fig.thumbnailUrl, alt: '', draggable: false, style: S.thumbImg, 'data-acc-list-thumb': '',
                  onError: (event) => { event.currentTarget.style.visibility = 'hidden' },
                })
                : h('span', { style: S.glyph }, figure ? kindGlyph(item) : item.kind === 'native_view' ? t('kind.native_view') : t('resultBadge'))),
            h('span', { style: S.rowText },
              h('span', { style: S.rowTitle }, item.title || item.id),
              h('span', { style: S.rowMeta }, meta)),
            active ? h('span', { style: S.currentTag }, t('list.currentTag')) : null)
        }))
    }),
    nextOffset !== null && nextOffset !== undefined && items.length < total
      ? h('button', { type: 'button', style: S.loadMore, disabled: loadingMore, onClick: onLoadMore, 'data-acc-load-more': '' },
        loadingMore ? t('action.loadingMore') : t('action.loadMore'))
      : null)
}

/* ------------------------------------------------------------------ pane */

function AccPane() {
  const t = useT()
  const [recent, setRecent] = useState([])
  const [older, setOlder] = useState([])
  const [nextOffset, setNextOffset] = useState(null)
  const [total, setTotal] = useState(0)
  const [selectedId, setSelectedId] = useState(null)
  const [detail, setDetail] = useState(null)
  const [payload, setPayload] = useState(null)
  const [payloadFor, setPayloadFor] = useState(null)
  const [services, setServices] = useState(null)
  const [servicesFor, setServicesFor] = useState(null)
  const [online, setOnline] = useState(true)
  const [newCount, setNewCount] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [cursor, setCursor] = useState('')
  const [resetToken, setResetToken] = useState(0)
  const [refreshTick, setRefreshTick] = useState(0)
  const [reloadToken, setReloadToken] = useState(0)
  const [width, setWidth] = useState(360)
  const [subIndex, setSubIndex] = useState(0)
  const [imageView, setImageView] = useState({ mode: 'fit', scale: 1, panX: 0, panY: 0 })
  const [singleMode, setSingleMode] = useState(false)
  const [activePubRef, setActivePubRef] = useState(null)
  const rootRef = useRef(null)
  const knownRef = useRef(new Set())
  const initializedRef = useRef(false)
  const initialSelectionDoneRef = useRef(false)
  const loadedOlderRef = useRef(false)
  const selectedRef = useRef(null)
  const activePubRefRef = useRef(null)
  const visualRef = useRef(new Map())

  const merged = useMemo(() => {
    const out = []
    const seen = new Set()
    for (const item of [...recent, ...older]) {
      if (seen.has(item.id)) continue
      seen.add(item.id)
      out.push(item)
    }
    return out
  }, [recent, older])

  const selectedListSummary = merged.find((item) => item.id === selectedId) ?? null
  const summarySeenRef = useRef({ id: null, key: '' })

  const wide = width >= WIDE_BREAKPOINT

  const selectId = useCallback((id) => {
    selectedRef.current = id
    initialSelectionDoneRef.current = true
    setSelectedId(id)
    setNewCount(0)
  }, [])

  useEffect(() => {
    const el = rootRef.current
    if (!el) return undefined
    const measure = () => setWidth(el.clientWidth)
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let alive = true
    const load = async () => {
      const body = await AccCore.getJson('/acc/api/results?limit=8&offset=0')
      if (!alive) return
      if (!body || body.ok !== true) {
        setOnline(false)
        return
      }
      setOnline(true)
      const list = Array.isArray(body.results) ? body.results : []
      const fresh = list.filter((item) => !knownRef.current.has(item.id) && item.id !== selectedRef.current)
      for (const item of list) knownRef.current.add(item.id)
      setRecent(list)
      setTotal(typeof body.total === 'number' ? body.total : list.length)
      const first = !initializedRef.current
      initializedRef.current = true
      if (!loadedOlderRef.current) setNextOffset(body.nextOffset ?? null)
      let selectedNow = false
      if (!initialSelectionDoneRef.current && list.length > 0 && !selectedRef.current) {
        const pick = list.find(isSelectableAvailable) ?? list.find((item) => item.kind !== 'result') ?? list[0]
        if (pick) {
          initialSelectionDoneRef.current = true
          selectedRef.current = pick.id
          setSelectedId(pick.id)
          selectedNow = true
        }
      }
      if (selectedNow) setNewCount(0)
      else if (!first && fresh.length > 0) setNewCount((count) => count + fresh.length)
    }
    load()
    const timer = setInterval(load, POLL_MS)
    return () => { alive = false; clearInterval(timer) }
  }, [reloadToken])

  const loadMore = useCallback(async () => {
    if (loadingMore || nextOffset === null || nextOffset === undefined) return
    setLoadingMore(true)
    const body = await AccCore.getJson(`/acc/api/results?limit=8&offset=${encodeURIComponent(nextOffset)}`)
    if (body && body.ok === true) {
      const incoming = Array.isArray(body.results) ? body.results : []
      for (const item of incoming) knownRef.current.add(item.id)
      loadedOlderRef.current = true
      setOlder((prev) => {
        const seen = new Set(prev.map((item) => item.id))
        const out = prev.slice()
        for (const item of incoming) if (!seen.has(item.id)) { seen.add(item.id); out.push(item) }
        return out
      })
      setNextOffset(body.nextOffset ?? null)
      setTotal(typeof body.total === 'number' ? body.total : total)
    }
    setLoadingMore(false)
  }, [loadingMore, nextOffset, total])

  // A selected item that drops out of the latest page keeps its loaded detail;
  // only an in-place summary change (for example accepted → ok) triggers a reload.
  useEffect(() => {
    if (!selectedListSummary) return
    const key = `${selectedListSummary.state ?? ''}|${selectedListSummary.finishedAt ?? ''}|${selectedListSummary.latestVersion ?? ''}|${selectedListSummary.error?.code ?? ''}`
    if (summarySeenRef.current.id === selectedId && summarySeenRef.current.key !== key) {
      setRefreshTick((n) => n + 1)
    }
    summarySeenRef.current = { id: selectedId, key }
  }, [selectedId, selectedListSummary])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null); setPayload(null); setPayloadFor(null)
      return undefined
    }
    let alive = true
    setDetail(null)
    setPayload(null)
    setPayloadFor(null)
    setServices(null)
    setServicesFor(null)
    setCursor('')
    ;(async () => {
      const body = await AccCore.getJson(`/acc/api/result/${encodeURIComponent(selectedId)}`)
      if (!alive) return
      const item = body && body.ok === true ? body.result : null
      if (!item) {
        const err = body?.error ?? { code: 'RESULT_UNAVAILABLE', message: t('resultUnavailable') }
        setDetail({ id: selectedId, kind: 'result', state: 'failed', title: '', error: err, unavailable: true, createdAt: '' })
        return
      }
      if (item.kind === 'native_view' && item.state === 'ok') {
        const data = await AccCore.getJson(`/acc/api/result/${encodeURIComponent(selectedId)}/data`)
        if (!alive) return
        setPayload(data && (data.model === 'grid' || data.model === 'points') ? data : null)
        setPayloadFor(item.id)
      }
      if (!alive) return
      setDetail(item)
    })()
    return () => { alive = false }
  }, [selectedId, refreshTick, t])

  useEffect(() => {
    if (!detail || detail.id !== selectedId || detail.kind !== 'native_view' || detail.state !== 'ok' || !detail.resultRef) {
      setServices(null)
      setServicesFor(null)
      return undefined
    }
    let alive = true
    ;(async () => {
      const body = await AccCore.getJson(`/acc/api/services?inputRef=${encodeURIComponent(detail.resultRef)}`)
      if (!alive) return
      if (body && body.ok === true) {
        setServices(Array.isArray(body.services) ? body.services : [])
        setServicesFor(detail.id)
      } else {
        setServices(null); setServicesFor(null)
      }
    })()
    return () => { alive = false }
  }, [detail?.id, detail?.resultRef, detail?.state, selectedId, refreshTick])

  // A new publication gets its remembered zoom/subfigure/tab state; version
  // switches within the same publication keep the live state untouched.
  useEffect(() => {
    if (!detail || detail.id !== selectedId) return
    if (isFigure(detail)) {
      if (activePubRefRef.current !== detail.publicationRef) {
        activePubRefRef.current = detail.publicationRef
        setActivePubRef(detail.publicationRef)
        const stored = visualRef.current.get(detail.publicationRef) ?? {
          subIndex: 0, imageView: { mode: 'fit', scale: 1, panX: 0, panY: 0 }, singleMode: false,
        }
        setSubIndex(Math.max(0, Math.min(stored.subIndex, Math.max(0, (detail.figureCount ?? 1) - 1))))
        setImageView(stored.imageView)
        setSingleMode(!!stored.singleMode)
      }
    } else if (activePubRefRef.current !== null) {
      activePubRefRef.current = null
      setActivePubRef(null)
      setCursor('')
    }
  }, [detail, selectedId])

  useEffect(() => {
    if (!activePubRef) return
    visualRef.current.set(activePubRef, { subIndex, imageView, singleMode })
  }, [activePubRef, subIndex, imageView, singleMode])

  const display = detail && detail.id === selectedId ? detail : null
  const displayFigures = display && isFigure(display) ? (display.figures ?? []) : []
  const safeSubIndex = Math.min(Math.max(0, subIndex), Math.max(0, displayFigures.length - 1))
  const displayPubId = display && isFigure(display) ? pubIdOf(display) : null
  const effectiveLatest = display && isFigure(display)
    ? Math.max(
      Number(display.latestVersion) || Number(display.version) || 1,
      ...merged.filter((item) => item.publicationRef === display.publicationRef)
        .map((item) => Number(item.latestVersion) || Number(item.version) || 1),
    )
    : 0

  const resetView = useCallback(() => {
    if (display && isFigure(display)) {
      setImageView({ mode: 'fit', scale: 1, panX: 0, panY: 0 })
    } else if (display && display.kind === 'native_view') {
      setResetToken((n) => n + 1)
    }
  }, [display])

  const refresh = useCallback(() => {
    setReloadToken((n) => n + 1)
    setRefreshTick((n) => n + 1)
  }, [])

  const handleApplied = useCallback((response) => {
    const target = response.viewId ?? response.resultId ?? null
    setReloadToken((n) => n + 1)
    if (target) selectId(target)
  }, [selectId])

  const sourceLabel = display
    ? (isFigure(display) ? sourceLine(display, t) : (display.sourceLabel
      ? `${t('source')}: ${display.sourceLabel} · ${display.sourceVersion ?? ''}${display.sourceHash ? ` · ${shortHash(display.sourceHash)}` : ''}`
      : sourceLine(display, t)))
    : ''

  const warnings = Array.isArray(display?.warnings) ? display.warnings : []
  const facts = display && display.kind === 'native_view' ? AccCore.factEntries(display.readings) : []
  const rendererServices = servicesFor === display?.id && Array.isArray(services) ? services : null
  const detailService = display ? { service: display.renderer, params: display.rendererParams } : null

  let stage = null
  if (!display) {
    if (selectedId) stage = h('div', { style: S.notice, 'data-acc-notice': '' }, t('loading'))
    else stage = h('div', { style: { ...S.noticeSolid }, 'data-acc-empty': '' }, online ? t('empty') : t('offline'))
  } else if (display.unavailable || display.kind === 'result') {
    const err = display.error
    stage = h('div', { style: { ...S.noticeSolid, ...(err ? S.noticeErr : null) }, 'data-acc-result-notice': '' },
      err ? `${err.code}: ${err.message}` : t('noPreview'))
  } else if (display.kind === 'native_view') {
    if (display.state === 'accepted') {
      stage = h('div', { style: S.notice, 'data-acc-notice': '' }, t('pending'))
    } else if (display.state === 'failed') {
      const err = display.error ?? { code: 'RENDER_FAILED', message: '' }
      stage = h('div', { style: { ...S.noticeSolid, ...S.noticeErr }, 'data-acc-error': err.code }, `${err.code}: ${err.message}`)
    } else if (payloadFor === display.id && payload) {
      stage = h(NativeCanvas, {
        key: `${display.id}:${display.finishedAt ?? ''}:${display.renderer?.id ?? ''}:${display.renderer?.version ?? ''}`,
        payload, resetToken, onCursor: setCursor, t,
      })
    } else if (payloadFor === display.id) {
      stage = h('div', { style: { ...S.noticeSolid, ...S.noticeErr }, 'data-acc-error': 'DATA_UNAVAILABLE' }, t('dataUnavailable'))
    } else {
      stage = h('div', { style: S.notice, 'data-acc-notice': '' }, t('loading'))
    }
  } else if (isFigure(display)) {
    if (display.state !== 'ok') {
      const err = display.error ?? { code: 'ASSET_MISSING', message: t('assetMissing') }
      stage = h('div', { style: { ...S.noticeSolid, ...S.noticeErr }, 'data-acc-error': err.code }, `${err.code}: ${err.message ?? t('assetMissing')}`)
    } else {
      stage = h(FigureStage, {
        detail: display, wide, view: imageView, setView: setImageView,
        subIndex, setSubIndex, singleMode, setSingleMode, t,
      })
    }
  }

  const hint = display && isFigure(display) ? t('imageHint') : (display && display.kind === 'native_view' && display.state === 'ok' ? (cursor || t('hint')) : '')
  const pinnedItem = display && isFigure(display) && !merged.some((item) => item.id === display.id) ? display : null
  const detailTitle = display ? display.title : (selectedId ? t('loading') : t('pane.title'))

  return h('div', { ref: rootRef, style: S.root, 'data-acc-pane': '', 'data-acc-wide': wide ? 'true' : 'false', 'data-acc-selected-id': selectedId ?? '', 'data-acc-online': online ? 'true' : 'false' },
    h('div', { style: S.header },
      h('div', { style: S.titleRow },
        h('span', { style: S.title, title: detailTitle, 'data-acc-title': '' }, detailTitle),
        display ? h('span', { style: { ...S.chip, ...(isFigure(display) ? S.chipInfo : {}) }, 'data-acc-kind': display.kind }, t(`kind.${display.kind}`)) : null,
        display ? h('span', { style: chipStyle(display), 'data-acc-state': display.state ?? '' }, stateLabel(display, t)) : null,
        display && isFigure(display) && effectiveLatest > display.version
          ? h('span', { style: { ...S.chip, ...S.chipWait }, 'data-acc-newer-version': String(effectiveLatest) },
            `${t('newerVersionPrefix')}${effectiveLatest}${t('newerVersionSuffix')}`)
          : null),
      h('div', { style: S.subMeta, 'data-acc-meta': '' },
        display && isFigure(display)
          ? h('span', {}, `${t('version')} v${display.version}${display.version === effectiveLatest ? ` · ${t('latest')}` : ''}${display.type === 'figure_group' ? ` · ${t('position')} ${safeSubIndex + 1} / ${displayFigures.length}` : ''}`)
          : null,
        display && display.kind === 'native_view' ? h('span', {}, display.preset ? `${display.preset}` : (display.renderer ? `${display.renderer.id}@${display.renderer.version}` : '')) : null,
        sourceLabel ? h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }, title: sourceLabel, 'data-acc-source': display?.id ?? '' }, sourceLabel) : null),
      display && isFigure(display) && effectiveLatest > 1 && displayPubId
        ? h('div', { style: S.versionRow, 'data-acc-versions': displayPublicationKey(display) },
          h('span', {}, `${t('version')}:`),
          Array.from({ length: effectiveLatest }, (_, index) => index + 1).map((versionNumber) => {
            const active = versionNumber === display.version
            return h('button', {
              key: versionNumber, type: 'button',
              style: active ? { ...S.versionChip, ...S.versionChipActive } : S.versionChip,
              'data-acc-version-chip': String(versionNumber), 'aria-pressed': active,
              title: `${t('version')} v${versionNumber}${versionNumber === effectiveLatest ? ` · ${t('latest')}` : ''}`,
              onClick: () => { if (!active) selectId(`${displayPubId}-v${versionNumber}`) },
            }, `v${versionNumber}${versionNumber === effectiveLatest ? ` · ${t('latest')}` : ''}`)
          }))
        : null,
      display && display.kind === 'native_view' && rendererServices
        ? h('div', { style: S.menuWrap },
          h(ServiceMenu, {
            kind: 'renderer', services: rendererServices, inputRef: display.resultRef,
            existing: detailService, onApplied: handleApplied, t,
          }),
          h(ServiceMenu, {
            kind: 'processor', services: rendererServices, inputRef: display.resultRef,
            existing: null, onApplied: handleApplied, t,
          }))
        : null,
      h('div', { style: S.toolbar },
        h('button', { type: 'button', style: S.button, onClick: resetView, disabled: !display }, t('action.reset')),
        h('button', { type: 'button', style: S.button, onClick: refresh }, t('action.refresh')),
        display
          ? h('button', {
            type: 'button', style: S.linkBtn,
            onClick: () => { window.open(`/acc/view?id=${encodeURIComponent(display.id)}`, '_blank', 'noopener') },
          }, `${t('action.open')} ↗`)
          : null)),
    !online ? h('div', { style: S.offlineBanner, 'data-acc-offline': '' }, t('offline')) : null,
    newCount > 0
      ? h('button', { type: 'button', style: S.newNotice, onClick: () => setNewCount(0), 'data-acc-new-notice': String(newCount) },
        `${t('newNoticePrefix')}${newCount}${t('newNoticeSuffix')}`)
      : null,
    h('div', { style: S.stage, 'data-acc-stage': '' }, stage),
    hint ? h('div', { style: S.hint, 'data-acc-cursor': '' }, hint) : null,
    facts.length > 0
      ? h('div', { style: S.facts, 'data-acc-facts': '' },
        facts.flatMap(([key, value]) => [
          h('span', { key: `${key}-k`, style: S.factKey }, key),
          h('span', { key: `${key}-v`, style: S.factVal }, AccCore.fmtFact(value)),
        ]))
      : null,
    warnings.length > 0
      ? h('div', { style: S.warn, 'data-acc-warn': '' }, `${t('warnings')}: ${warnings.join(' · ')}`)
      : null,
    display && display.kind === 'native_view' && display.state === 'ok' && display.sourceRef
      ? h('div', { style: S.source, title: `${display.sourceRef} ${display.sourceVersion ?? ''} ${display.sourceHash ?? ''}` }, `${t('source')}: ${display.sourceRef} · ${display.sourceVersion ?? ''} · ${shortHash(display.sourceHash)}`)
      : null,
    h('div', { style: S.listWrap, 'data-acc-list-wrap': '' },
      h('div', { style: S.listHead },
        h('span', { style: S.listTitle }, t('list.title')),
        h('span', {}, `${t('list.countPrefix')}${total || merged.length}`),
        h('span', { style: { marginLeft: 'auto' } }, `${merged.length} / ${total || merged.length}`)),
      h(ResultList, {
        items: merged, pinnedItem, selectedId, total: Math.max(total, merged.length),
        nextOffset, loadingMore, onSelect: selectId, onLoadMore: loadMore, t,
      })))
}

function displayPublicationKey(display) {
  return display?.publicationRef ?? ''
}

const accClientModule = {
  inject: ['slots', 'locale', 'sidebarRightTabs'],
  apply(ctx) {
    ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'acc-frontend: dictionaries')
    const t = ctx.locale.bind(NS)
    translate = t

    // Stage one: the type itself. No `patterns`, so it is a page type opened
    // by kind; one guide entry puts a card on the start page the reader can
    // pick. Nothing opens automatically.
    ctx.effect(() => ctx.sidebarRightTabs.register({
      id: TYPE_ID,
      kind: KIND,
      priority: 'extension',
      title: () => t('tab.title'),
      guide: [{
        id: 'open',
        order: 15,
        title: () => t('guide.title'),
        description: () => t('guide.description'),
      }],
    }), 'acc-frontend: tab type')

    // Stage two: the body, under the type's own id.
    ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
      name: 'sidebar.right.pane.tab',
      key: TYPE_ID,
      locale: NS,
      inject: () => ({}),
    }, AccPane)), 'acc-frontend: tab body')
  },
}
