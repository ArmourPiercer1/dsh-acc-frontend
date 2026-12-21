/**
 * Backend and adapter tests for R6:
 *   - shared service registry, exact versions, parameter schemas and dynamic providers
 *   - persistence of disabled exact services and counters across a restart
 *   - immutable figure publishing, idempotency, conflicts, revisions, groups and assets
 *   - HTTP routes and tool registration through the host plugin
 *
 * Synthetic PNGs are generated with the demo Pillow environment for this test.
 * A fake host proves the adapter and browser routes on this machine; it is not
 * evidence of a live DSH installation (that stays in the delivery record).
 *
 * Run: node tests/r6-backend.mjs
 */
import http from 'node:http'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import {
  existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync,
  unlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const PY = process.env.DSH_ACC_PYTHON || join(REPO, '.tools', 'envs', 'demo', 'bin', 'python')
const RUN = join(REPO, 'runs', 'scratch', `r6-test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
const ART = join(RUN, 'artifacts')
mkdirSync(ART, { recursive: true })
const ART_REL = `runs/scratch/${RUN.split('/').pop()}/artifacts`

const probe = spawnSync(PY, ['-c', 'from PIL import Image; print("pillow")'], { encoding: 'utf8' })
if (probe.status !== 0) {
  console.error(`r6-backend needs Pillow via ${PY}: ${probe.stderr || probe.stdout}`)
  process.exit(2)
}

const fixtureScript = `
from PIL import Image, ImageDraw
import sys, os
d = sys.argv[1]
def make(name, w, h, bg, fg):
    im = Image.new('RGB', (w, h), bg)
    dr = ImageDraw.Draw(im)
    dr.rectangle([w*0.2, h*0.2, w*0.8, h*0.8], fill=fg, outline=(255,255,255), width=2)
    dr.line([w*0.2, h*0.2, w*0.8, h*0.8], fill=(0,0,0), width=1)
    im.save(os.path.join(d, name))
make('blue.png', 240, 180, (20, 60, 140), (80, 170, 230))
make('green.png', 160, 120, (20, 100, 60), (100, 230, 140))
make('red.png', 120, 90, (120, 30, 30), (240, 110, 90))
make('wide.png', 300, 100, (50, 50, 50), (200, 200, 200))
`
const made = spawnSync(PY, ['-', ART], { input: fixtureScript, encoding: 'utf8' })
if (made.status !== 0) { console.error(made.stderr || made.stdout); process.exit(2) }
const bluePath = join(ART, 'blue.png')
const greenPath = join(ART, 'green.png')
const blueBytes = readFileSync(bluePath)
const greenBytes = readFileSync(greenPath)
const redBytes = readFileSync(join(ART, 'red.png'))
const truncatedBytes = blueBytes.subarray(0, Math.min(blueBytes.length, 61))
writeFileSync(join(ART, 'truncated.png'), truncatedBytes)
writeFileSync(join(ART, 'fake.png'), '<html><body>not a png</body></html>')
writeFileSync(join(ART, 'corrupt.png'), Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]))
const outside = join(RUN, 'outside.png')
writeFileSync(outside, blueBytes)
try { symlinkSync(outside, join(ART, 'link-out.png')) } catch { /* optional symlink on this platform */ }

const { createAccBackend } = await import(join(REPO, 'plugin', 'lib', 'backend.js'))
const { ServiceRegistry } = await import(join(REPO, 'plugin', 'lib', 'service-registry.js'))
const { AccError } = await import(join(REPO, 'plugin', 'lib', 'errors.js'))

const failures = []
const check = (condition, label, detail) => {
  if (condition) { console.log(`  ok   ${label}`); return }
  failures.push(label)
  console.log(`  FAIL ${label}${detail === undefined ? '' : ` — ${String(detail).slice(0, 350)}`}`)
}
const codeOf = (result) => result?.error?.code ?? result?.error?.code ?? result?.code
const expectFailure = (result, code, label) => check(result?.ok === false && codeOf(result) === code, `${label} → ${code}`, JSON.stringify(result))
const expectReject = async (fn, code, label) => {
  try { await fn(); check(false, `${label} → ${code}`, 'resolved instead of rejecting') }
  catch (error) { check(error instanceof AccError && error.code === code, `${label} → ${code}`, `${error?.code}: ${error?.message}`) }
}
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const strict = (text) => !/\/(?:home|mnt|tmp|usr|opt|var|root)\/[^\s"']*/.test(text)

const baseConfig = (overrides = {}) => ({
  dataRoot: REPO,
  rootAlias: 'demo',
  python: PY,
  artifactRoot: ART_REL,
  sources: [
    { id: 'warpx-output', kind: 'warpx_plotfile', version: '1', path: 'runs/warpx-demo/diags/field000001' },
    { id: 'gpt-output', kind: 'gpt_gdf', version: '1', path: 'samples/gpt-drift/demo.gdf' },
  ],
  approvedProviders: ['acc.builtin', 'test.provider'],
  ...overrides,
})
const WARPX = 'acc://demo/sources/warpx-output/v1'
const GPT = 'acc://demo/sources/gpt-output/v1'
const waitForView = async (backend, viewId, timeoutMs = 30000) => {
  const until = Date.now() + timeoutMs
  while (Date.now() < until) {
    const item = backend.getItem(viewId)
    if (item && item.state !== 'accepted') return item
    await new Promise((r) => setTimeout(r, 60))
  }
  throw new Error(`timeout waiting for ${viewId}`)
}

let backendSeq = 0
const nextState = () => join(RUN, `state-${++backendSeq}`)

/* ------------------------------------------------------ 1. service registry */
console.log('\n[1] service registry: descriptors, schemas, lifecycle')
{
  const reg = new ServiceRegistry()
  const baseDesc = {
    id: 'test.echo', version: '1.0.0', providerId: 'test.provider', kind: 'processor',
    title: 'Echo', accepts: ['table'], output: 'table',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        label: { type: 'string', title: 'Label', default: 'ok', pattern: '^[a-z]{1,8}$' },
        value: { type: 'number', minimum: 0, maximum: 10, default: 2 },
      },
    },
  }
  const invalid = (mutate, label) => {
    const desc = structuredClone(baseDesc)
    mutate(desc)
    let threw = null
    try { reg.register(desc, () => ({ type: 'table', data: {} })) } catch (error) { threw = error }
    check(threw instanceof AccError && threw.code === 'SERVICE_DESCRIPTOR_INVALID', label, threw?.code)
  }
  invalid((d) => { d.version = '1' }, 'rejects non-exact version')
  invalid((d) => { d.kind = 'script' }, 'rejects unknown service kind')
  invalid((d) => { d.accepts = [] }, 'rejects empty input capability list')
  invalid((d) => { d.parameters.properties.bad = { type: 'object', 'x-unknown': true, properties: {} } }, 'rejects unknown schema keyword')
  invalid((d) => { d.parameters.properties.bad = { type: 'string', default: () => 'x' } }, 'rejects function in descriptor')
  invalid((d) => { d.kind = 'renderer'; d.output = 'view'; d.defaultRenderer = { id: 'test.echo', version: '1.0.0' } }, 'rejects defaultRenderer on renderer')
  let threw = null
  try { reg.register(baseDesc, null) } catch (error) { threw = error }
  check(threw?.code === 'SERVICE_DESCRIPTOR_INVALID', 'requires a trusted handler function')

  let received = null
  const dispose = reg.register(baseDesc, ({ params }) => { received = params; return { type: 'table', title: 'Echo', data: { value: params.value } } })
  const input = { capabilities: ['table'] }
  const out = await reg.invoke('test.echo', '1.0.0', input, {})
  check(out.params.value === 2 && out.params.label === 'ok', 'applies schema defaults', JSON.stringify(out.params))
  check(received && received.value === 2, 'handler receives normalized params')
  await expectReject(() => reg.invoke('test.echo', '1.0.0', input, { value: 11 }), 'PARAMS_INVALID', 'rejects out-of-range number')
  await expectReject(() => reg.invoke('test.echo', '1.0.0', input, { extra: true }), 'PARAMS_INVALID', 'rejects unknown parameter')
  await expectReject(() => reg.invoke('test.echo', '1.0.0', input, { label: 'Bad!' }), 'PARAMS_INVALID', 'rejects pattern mismatch')
  await expectReject(() => reg.invoke('test.echo', '1.0.0', { capabilities: ['points'] }, {}), 'CAPABILITY_MISMATCH', 'rejects mismatched input capability')
  await expectReject(() => reg.invoke('test.echo', '2.0.0', input, {}), 'SERVICE_VERSION_UNAVAILABLE', 'rejects a different exact version')
  await expectReject(() => reg.invoke('test.missing', '1.0.0', input, {}), 'SERVICE_NOT_FOUND', 'rejects an unknown service')
  let dup = null
  try { reg.register(baseDesc, () => ({ type: 'table', data: {} })) } catch (error) { dup = error }
  check(dup?.code === 'SERVICE_CONFLICT', 'rejects duplicate id@version while registered', dup?.code)
  dispose()
  const reg2 = new ServiceRegistry()
  reg2.register({ ...baseDesc, id: 'test.bad', output: 'table' }, () => ({ type: 'grid', data: {} }))
  await expectReject(() => reg2.invoke('test.bad', '1.0.0', input, {}), 'SERVICE_OUTPUT_INVALID', 'rejects handler output of wrong type')

  let release
  const slowReg = new ServiceRegistry()
  const disposeSlow = slowReg.register({ ...baseDesc, id: 'test.slow' }, () => new Promise((resolve) => { release = resolve }))
  const pending = slowReg.invoke('test.slow', '1.0.0', input, {})
  await new Promise((r) => setTimeout(r, 10))
  disposeSlow()
  release({ type: 'table', data: {} })
  await expectReject(() => pending, 'SERVICE_REVOKED', 'rejects a call whose provider was disposed mid-flight')
  const again = slowReg.register({ ...baseDesc, id: 'test.slow' }, () => ({ type: 'table', data: {} }))
  check(typeof again === 'function', 'same exact version can be re-registered after dispose')
  again()
}

/* ------------------------------------------- 2. builtin services + legacy */
const serviceState = nextState()
let backend = createAccBackend(baseConfig({ stateDir: serviceState }))
console.log('\n[2] builtin catalog, generic invocation and compatibility presets')
{
  const warpxServices = backend.accServices({ inputRef: WARPX })
  check(warpxServices.ok, 'accServices resolves a logical source')
  const byKey = Object.fromEntries(warpxServices.services.map((s) => [`${s.id}@${s.version}`, s]))
  check(byKey['field.slice@1.0.0']?.kind === 'processor' && byKey['field.slice@1.0.0'].available === true, 'field.slice is available for a field grid input')
  check(byKey['screen.xy@1.0.0']?.available === false && byKey['screen.xy@1.0.0'].reason === 'CAPABILITY_MISMATCH', 'screen.xy is installed but unavailable for a field grid, with reason')
  check(byKey['plot.heatmap@1.0.0']?.available === false, 'renderers do not accept a raw source input')
  check(!JSON.stringify(warpxServices).includes('handler'), 'service listing never exposes handlers')
  check(strict(JSON.stringify(warpxServices)), 'service listing carries no machine path')

  const noInput = backend.accServices({})
  check(noInput.ok && noInput.services.every((s) => s.available === false && s.reason === 'INPUT_REQUIRED'), 'accServices without input lists every installed entry with INPUT_REQUIRED')
  expectFailure(backend.accServices({ inputRef: 'not-a-ref' }), 'INPUT_REF_INVALID', 'accServices rejects a path-like input ref')

  const slice = await backend.accInvoke({ serviceId: 'field.slice', version: '1.0.0', inputRef: WARPX, params: { plane: 'xz', field: 'Ez' } })
  check(slice.ok && slice.kind === 'processor' && slice.preview === 'available' && /^acc:\/\/views\/r-\d+$/.test(slice.viewRef), 'processor invocation auto-uses its default renderer', JSON.stringify(slice))
  check(slice.warnings.some((w) => w.startsWith('PLANE_SNAPPED')), 'processor warnings survive invocation')
  const gridView = backend.getViewData(slice.viewId)
  check(gridView?.model === 'grid' && gridView.shape[0] === 96 && gridView.axis?.horizontal === 'x', 'default renderer exposes the grid payload')
  expectFailure(await backend.accInvoke({ serviceId: 'plot.scatter', version: '1.0.0', inputRef: slice.resultRef, params: {} }), 'CAPABILITY_MISMATCH', 'scatter renderer rejects a grid result')
  expectFailure(await backend.accInvoke({ serviceId: 'plot.heatmap', version: '9.9.9', inputRef: slice.resultRef, params: {} }), 'SERVICE_VERSION_UNAVAILABLE', 'exact version is required')
  expectFailure(await backend.accInvoke({ serviceId: 'field.slice', version: '1.0.0', inputRef: WARPX, params: { plane: 'q' } }), 'PARAMS_INVALID', 'processor params are validated from schema')
  expectFailure(await backend.accInvoke({ serviceId: 'plot.heatmap', version: '1.0.0', inputRef: WARPX, params: {} }), 'CAPABILITY_MISMATCH', 'renderer rejects a raw source input')

  const gpt = await backend.accInvoke({ serviceId: 'screen.xy', version: '1.0.0', inputRef: GPT, params: {} })
  check(gpt.ok && gpt.preview === 'available', 'screen.xy runs on a GPT source')
  const spots = backend.getViewData(gpt.viewId)
  check(spots?.model === 'points' && spots.points.length === 5000, 'scatter default renders points payload')
  const reRender = await backend.accInvoke({ serviceId: 'plot.scatter', version: '1.0.0', inputRef: gpt.resultRef, params: { pointSize: 6 } })
  check(reRender.ok && reRender.kind === 'renderer' && reRender.viewRef !== gpt.viewRef, 'renderer invocation creates a new View for an existing Result')
  check(backend.getViewData(reRender.viewId).pointSize === 6, 'renderer parameters are stored in the View payload')
  expectFailure(await backend.accInvoke({ serviceId: 'plot.scatter', version: '1.0.0', inputRef: gpt.resultRef, params: { pointSize: 20 } }), 'PARAMS_INVALID', 'renderer parameter bounds are enforced')

  const legacy = await backend.accShow({ sourceRef: WARPX, preset: 'warpx_field_slice', field: 'Ez', plane: 'y' })
  const settled = await waitForView(backend, legacy.id)
  check(settled.state === 'ok' && settled.title.includes('Ez') && settled.resultRef?.startsWith('acc://results/res-'), 'legacy acc_show maps through the catalog and preserves fields')
  check(settled.warnings.some((w) => w.startsWith('PLANE_SNAPPED')), 'legacy acc_show keeps plane-snapping warning')
  const refusal = await backend.accShow({ sourceRef: 'acc://demo/sources/not-there/v1', preset: 'gpt_screen_xy' })
  check(refusal.state === 'failed' && refusal.error.code === 'SOURCE_NOT_AUTHORIZED', 'legacy refusal keeps typed error')

  backend.setServiceEnabled('screen.xy', '1.0.0', false)
  const disabledShow = await backend.accShow({ sourceRef: GPT, preset: 'gpt_screen_xy' })
  const disabledSettled = await waitForView(backend, disabledShow.id)
  check(disabledSettled.state === 'failed' && disabledSettled.error.code === 'SERVICE_DISABLED', 'disabled service refuses legacy preset')
  const disabledServices = backend.accServices({ inputRef: GPT })
  const screenEntry = disabledServices.services.find((s) => s.id === 'screen.xy')
  check(screenEntry.enabled === false && screenEntry.available === false && screenEntry.reason === 'SERVICE_DISABLED', 'disabled service reports reason')
  backend.setServiceEnabled('screen.xy', '1.0.0', true)
}

/* ----------------------------------------- 3. dynamic providers + restart */
console.log('\n[3] dynamic provider registration, menus, unregister and persisted disable')
let testProviderDispose = null
{
  const makeTableDesc = {
    id: 'test.make-table', version: '1.0.0', kind: 'processor', title: 'Synthetic table', accepts: ['field.grid'], output: 'table',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
  }
  const renameDesc = {
    id: 'test.rename-columns', version: '1.0.0', kind: 'processor', title: 'Rename table columns', accepts: ['table'], output: 'table',
    defaultRenderer: { id: 'test.table.scatter', version: '1.0.0' },
    parameters: { type: 'object', additionalProperties: false, properties: { prefix: { type: 'string', title: '列前缀', default: 'c_', pattern: '^[a-z_]{1,8}$' } } },
  }
  const tableRendererDesc = {
    id: 'test.table.scatter', version: '1.0.0', kind: 'renderer', title: 'Table scatter (existing painter)', accepts: ['table'], output: 'view',
    parameters: { type: 'object', additionalProperties: false, properties: { pointSize: { type: 'number', title: '点径', minimum: 1, maximum: 12, default: 3 } } },
  }
  const makeTableHandler = ({ input }) => {
    // This is a test-only synthetic source result; it reuses the normal catalog.
    void input
    return { type: 'table', title: 'Synthetic table', data: { model: 'table', columns: ['x', 'y'], rows: [[1, 2], [3, 4]] }, readings: { rows: 2 }, warnings: [] }
  }
  const renameHandler = ({ input, params }) => {
    const data = input.result.data
    return {
      type: 'table', title: `${params.prefix}table`,
      data: { model: 'table', columns: data.columns.map((column) => `${params.prefix}${column}`), rows: data.rows },
      readings: { rows: data.rows.length }, warnings: [],
    }
  }
  const tableScatterHandler = ({ input, params }) => {
    const rows = input.result.data.rows
    const points = rows.map(([x, y]) => [x, y])
    const xs = points.map((p) => p[0])
    const ys = points.map((p) => p[1])
    return {
      title: input.result.title,
      payload: {
        model: 'points', points, range: [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1],
        axis: { horizontal: 'x', vertical: 'y' }, counts: { valid: points.length, total: points.length, excluded: 0 },
        pointSize: params.pointSize, screen: { ref: 'synthetic-table', position_m: 0 },
      },
    }
  }
  const definitions = [
    { descriptor: makeTableDesc, handler: makeTableHandler },
    { descriptor: renameDesc, handler: renameHandler },
    { descriptor: tableRendererDesc, handler: tableScatterHandler },
  ]
  const noApproval = createAccBackend(baseConfig({ stateDir: nextState(), approvedProviders: ['acc.builtin'] }))
  let thrown = null
  try { noApproval.registerProvider('test.provider', definitions) } catch (error) { thrown = error }
  check(thrown?.code === 'PROVIDER_NOT_APPROVED', 'unapproved provider cannot bind services', thrown?.code)
  noApproval.dispose()

  testProviderDispose = backend.registerProvider('test.provider', definitions)
  let duplicate = null
  try { backend.registerProvider('test.provider', definitions) } catch (error) { duplicate = error }
  check(duplicate?.code === 'SERVICE_CONFLICT', 'duplicate runtime provider registration is refused', duplicate?.code)

  const tableRun = await backend.accInvoke({ serviceId: 'test.make-table', version: '1.0.0', inputRef: WARPX, params: {} })
  check(tableRun.ok && tableRun.preview === 'unavailable' && tableRun.previewError?.code === 'PREVIEW_UNAVAILABLE', 'processor without renderer keeps its Result and reports no preview', JSON.stringify(tableRun))
  const tableRef = tableRun.resultRef
  const servicesForTable = backend.accServices({ inputRef: tableRef })
  const serviceMap = Object.fromEntries(servicesForTable.services.map((s) => [`${s.id}@${s.version}`, s]))
  check(serviceMap['test.rename-columns@1.0.0']?.available === true && serviceMap['test.table.scatter@1.0.0']?.available === true, 'dynamic services enter the catalog by declared capabilities')
  check(serviceMap['plot.heatmap@1.0.0']?.available === false && serviceMap['field.slice@1.0.0']?.available === false, 'unrelated installed services explain missing input')
  check(serviceMap['test.rename-columns@1.0.0']?.providerId === 'test.provider', 'descriptor preserves provider identity')
  const standaloneItem = backend.getItem(tableRun.resultId)
  check(standaloneItem?.kind === 'result' && standaloneItem.preview === 'unavailable' && standaloneItem.message.includes('已生成，当前无法预览'), 'unrendered Result is listed with preview-unavailable label')

  const renamed = await backend.accInvoke({ serviceId: 'test.rename-columns', version: '1.0.0', inputRef: tableRef, params: { prefix: 'ren_' } })
  check(renamed.ok && renamed.preview === 'available' && renamed.renderer?.id === 'test.table.scatter', 'dynamic processor auto-uses its declared default renderer', JSON.stringify(renamed))
  const renamedView = backend.getItem(renamed.viewId)
  const renamedPayload = backend.getViewData(renamed.viewId)
  check(renamedView.kind === 'native_view' && renamedView.processor?.id === 'test.rename-columns' && renamedView.renderer?.id === 'test.table.scatter', 'new View pins processor and renderer versions')
  check(renamedPayload.model === 'points' && renamedPayload.points.length === 2 && renamedView.title === 'ren_table', 'test renderer reuses the existing points painter payload')
  check(backend.accServices({ inputRef: renamed.resultRef }).services.find((s) => s.id === 'plot.scatter')?.available === false, 'renamed table result still is not a points result')

  testProviderDispose()
  testProviderDispose = null
  check(backend.getItem(renamed.viewId)?.state === 'ok' && backend.getViewData(renamed.viewId).points.length === 2, 'disposing a provider keeps already-created Views readable')
  expectFailure(await backend.accInvoke({ serviceId: 'test.make-table', version: '1.0.0', inputRef: WARPX, params: {} }), 'SERVICE_NOT_FOUND', 'disposed provider refuses new calls')
  const afterUnregister = backend.accServices({ inputRef: tableRef })
  check(!afterUnregister.services.some((s) => s.id.startsWith('test.')), 'uninstalled provider services leave the menu entirely')

  testProviderDispose = backend.registerProvider('test.provider', definitions)
  backend.setServiceEnabled('test.rename-columns', '1.0.0', false)
  expectFailure(await backend.accInvoke({ serviceId: 'test.rename-columns', version: '1.0.0', inputRef: tableRef, params: {} }), 'SERVICE_DISABLED', 'disabled exact service refuses invocation')
  testProviderDispose()
  testProviderDispose = null

  // Restart: disabled exact service persists and must be re-enabled explicitly.
  backend.dispose()
  backend = createAccBackend(baseConfig({ stateDir: serviceState }))
  testProviderDispose = backend.registerProvider('test.provider', definitions)
  check(backend.registry.get('test.rename-columns', '1.0.0')?.enabled === false, 'explicitly disabled exact version stays disabled after restart')
  const tableAgain = await backend.accInvoke({ serviceId: 'test.make-table', version: '1.0.0', inputRef: WARPX, params: {} })
  check(tableAgain.ok, 'remaining provider service still works after restart')
  expectFailure(await backend.accInvoke({ serviceId: 'test.rename-columns', version: '1.0.0', inputRef: tableAgain.resultRef, params: {} }), 'SERVICE_DISABLED', 'disabled service still refused after restart')
  backend.setServiceEnabled('test.rename-columns', '1.0.0', true)
  const renameEnabled = await backend.accInvoke({ serviceId: 'test.rename-columns', version: '1.0.0', inputRef: tableAgain.resultRef, params: {} })
  check(renameEnabled.ok && renameEnabled.preview === 'available', 'explicit re-enable restores the service')
}

/* ------------------------------------------------- 4. publishing contract */
console.log('\n[4] figure publishing: immutability, idempotency and groups')
const pubState = nextState()
let pubBackend = createAccBackend(baseConfig({ stateDir: pubState }))
const pubStateDir = pubState
{
  const first = await pubBackend.accPublish({
    requestId: 'req-img-1', type: 'image', title: 'Spot image',
    artifactRef: 'artifact://demo/blue.png', sourceRefs: [WARPX],
  })
  check(first.ok && first.state === 'ok' && first.publicationRef === 'acc://publications/pub-1' && first.versionRef === 'acc://publications/pub-1/v1', 'first publish returns stable publicationRef/versionRef', JSON.stringify(first))
  check(first.viewRef === 'acc://views/pub-1-v1' && first.figureCount === 1 && first.columns === 1 && first.warnings.length === 1, 'first publish returns a viewRef, figure count and declared-source warning')
  check(first.sourceRefs?.[0] === WARPX, 'source references are canonicalized')
  check(pubBackend.listItems({ limit: 8 }).total === 1, 'published item enters the unified result list')
  const pubItem = pubBackend.getItem('pub-1-v1')
  check(pubItem?.kind === 'image' && pubItem.state === 'ok' && pubItem.version === 1 && pubItem.latestVersion === 1 && pubItem.figures.length === 1, 'versioned item describes the image and version')
  check(pubItem.thumbnailUrl === '/acc/api/assets/pub-1/v1/0/thumb' && pubItem.originalUrl === '/acc/api/assets/pub-1/v1/0/original', 'asset URLs are server-relative logical routes')
  check(pubItem.figures[0].width === 240 && pubItem.figures[0].height === 180 && pubItem.figures[0].thumbWidth <= 240, 'decoded dimensions and thumbnails are recorded')
  check(!Object.hasOwn(pubItem, 'readings'), 'static images do not publish fabricated readings')
  const originalAsset = pubBackend.getAsset({ publication: 'pub-1', version: 1, index: 0, variant: 'original' })
  check(originalAsset.bytes.equals(blueBytes) && originalAsset.sha256 === sha(blueBytes), 'stored original matches the authorized artifact bytes')
  const thumbAsset = pubBackend.getAsset({ publication: 'pub-1', version: 1, index: 0, variant: 'thumb' })
  check(thumbAsset.bytes.length > 0 && thumbAsset.bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'thumbnail is a real PNG')

  const replay = await pubBackend.accPublish({ requestId: 'req-img-1', type: 'image', title: 'Spot image', artifactRef: 'artifact://demo/blue.png', sourceRefs: [WARPX] })
  check(replay.ok && replay.deduplicated === true && replay.versionRef === first.versionRef && pubBackend.listItems({ limit: 8 }).total === 1, 'same requestId + same content is idempotent')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-img-1', type: 'image', title: 'Different title', artifactRef: 'artifact://demo/blue.png', sourceRefs: [WARPX] }), 'REQUEST_CONFLICT', 'same requestId with different content conflicts')

  // The published content stays fixed when the source artifact changes later.
  writeFileSync(bluePath, greenBytes)
  check(pubBackend.getAsset({ publication: 'pub-1', version: 1, index: 0, variant: 'original' }).bytes.equals(blueBytes), 'content version is immutable when the source file changes')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-img-1', type: 'image', title: 'Spot image', artifactRef: 'artifact://demo/blue.png', sourceRefs: [WARPX] }), 'REQUEST_CONFLICT', 'retry with changed artifact bytes conflicts')
  writeFileSync(bluePath, blueBytes)

  const sameTitle = await pubBackend.accPublish({ requestId: 'req-img-same-title', type: 'image', title: 'Spot image', artifactRef: 'artifact://demo/blue.png', sourceRefs: [WARPX] })
  check(sameTitle.ok && sameTitle.publicationRef !== first.publicationRef && sameTitle.publicationRef === 'acc://publications/pub-2', 'same title with a new requestId creates a new publication instead of overwriting')
  check(pubBackend.getItem('pub-1-v1').title === 'Spot image' && pubBackend.listItems({ limit: 8 }).total === 2, 'original publication remains untiled unchanged')

  const rev = await pubBackend.accPublish({
    requestId: 'req-img-2', type: 'image', title: 'Spot image v2',
    artifactRef: 'artifact://demo/green.png', sourceRefs: [WARPX],
    publicationRef: first.publicationRef, expectedVersionRef: first.versionRef,
  })
  check(rev.ok && rev.publicationRef === first.publicationRef && rev.versionRef === 'acc://publications/pub-1/v2' && rev.viewRef === 'acc://views/pub-1-v2' && rev.version === 2 && rev.latestVersion === 2, 'revision appends an immutable version with a new viewRef', JSON.stringify(rev))
  const v1 = pubBackend.getItem('pub-1-v1')
  const v2 = pubBackend.getItem('pub-1-v2')
  check(v1.title === 'Spot image' && v1.version === 1 && v1.latestVersion === 2 && v1.isLatest === false, 'old version keeps its content and reports latestVersion')
  check(v2.title === 'Spot image v2' && v2.isLatest === true && v2.sourceRefs[0] === WARPX, 'new version carries its own title and source')
  check(pubBackend.getAsset({ publication: 'pub-1', version: 1, index: 0, variant: 'original' }).bytes.equals(blueBytes) && pubBackend.getAsset({ publication: 'pub-1', version: 2, index: 0, variant: 'original' }).bytes.equals(greenBytes), 'each version keeps its own original bytes')
  const replayV1 = await pubBackend.accPublish({ requestId: 'req-img-1', type: 'image', title: 'Spot image', artifactRef: 'artifact://demo/blue.png', sourceRefs: [WARPX] })
  check(replayV1.ok && replayV1.versionRef === 'acc://publications/pub-1/v1' && replayV1.deduplicated === true, 'original idempotency key still returns v1 after a newer version exists')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-img-3', type: 'image', title: 'stale', artifactRef: 'artifact://demo/green.png', sourceRefs: [WARPX], publicationRef: first.publicationRef, expectedVersionRef: first.versionRef }), 'VERSION_CONFLICT', 'stale expectedVersionRef rejects a revision')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-rev-type', type: 'figure_group', title: 'wrong class', publicationRef: first.publicationRef, expectedVersionRef: rev.versionRef, figures: [{ title: 'x', artifactRef: 'artifact://demo/blue.png' }] }), 'REVISION_TYPE_MISMATCH', 'revision must keep publication type')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-rev-missing', type: 'image', title: 'x', artifactRef: 'artifact://demo/blue.png', publicationRef: first.publicationRef }), 'REVISION_INVALID', 'revision requires expectedVersionRef')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-rev-unknown', type: 'image', title: 'x', artifactRef: 'artifact://demo/blue.png', publicationRef: 'acc://publications/pub-99', expectedVersionRef: 'acc://publications/pub-99/v1' }), 'PUBLICATION_NOT_FOUND', 'revision requires an existing publication')

  const group = await pubBackend.accPublish({
    requestId: 'req-grp-1', type: 'figure_group', title: 'Panels',
    figures: [
      { title: 'Panel Blue', artifactRef: 'artifact://demo/blue.png' },
      { title: 'Panel Green', artifactRef: 'artifact://demo/green.png' },
      { title: 'Panel Red', artifactRef: 'artifact://demo/red.png' },
    ],
    sourceRefs: [],
  })
  check(group.ok && group.publicationRef === 'acc://publications/pub-3' && group.figureCount === 3 && group.columns === 2 && group.warnings.some((w) => w.includes('未关联运行')), 'figure group defaults to 2 columns with unlinked warning', JSON.stringify(group))
  const groupItem = pubBackend.getItem('pub-3-v1')
  check(groupItem?.kind === 'figure_group' && groupItem.figures.length === 3 && groupItem.figures[0].title === 'Panel Blue' && groupItem.figures[1].title === 'Panel Green' && groupItem.figures[2].title === 'Panel Red', 'figure group preserves ordered titles')
  check(pubBackend.getAsset({ publication: 'pub-3', version: 1, index: 0, variant: 'original' }).bytes.equals(blueBytes)
    && pubBackend.getAsset({ publication: 'pub-3', version: 1, index: 1, variant: 'original' }).bytes.equals(greenBytes)
    && pubBackend.getAsset({ publication: 'pub-3', version: 1, index: 2, variant: 'original' }).bytes.equals(redBytes), 'group versions keep each figure original')
  const group3 = await pubBackend.accPublish({
    requestId: 'req-grp-2', type: 'figure_group', title: 'Wide panels', layout: { columns: 3 },
    figures: [{ title: 'A', artifactRef: 'artifact://demo/wide.png' }],
  })
  check(group3.ok && group3.columns === 3 && group3.figureCount === 1, 'declared column count is stored with the group')

  expectFailure(await pubBackend.accPublish({ requestId: 'req-empty', type: 'figure_group', title: 'Empty', figures: [] }), 'FIGURE_GROUP_EMPTY', 'empty group is refused')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-cols0', type: 'figure_group', title: 'Bad', layout: { columns: 0 }, figures: [{ title: 'A', artifactRef: 'artifact://demo/blue.png' }] }), 'COLUMNS_INVALID', 'columns below 1 refused')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-cols5', type: 'figure_group', title: 'Bad', layout: { columns: 5 }, figures: [{ title: 'A', artifactRef: 'artifact://demo/blue.png' }] }), 'COLUMNS_INVALID', 'columns above 4 refused')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-cols-frac', type: 'figure_group', title: 'Bad', layout: { columns: 1.5 }, figures: [{ title: 'A', artifactRef: 'artifact://demo/blue.png' }] }), 'COLUMNS_INVALID', 'non-integer columns refused')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-layout-extra', type: 'figure_group', title: 'Bad', layout: { columns: 2, extra: 1 }, figures: [{ title: 'A', artifactRef: 'artifact://demo/blue.png' }] }), 'LAYOUT_INVALID', 'unknown layout field refused')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-both', type: 'image', title: 'Bad', artifactRef: 'artifact://demo/blue.png', figures: [{ title: 'A', artifactRef: 'artifact://demo/blue.png' }] }), 'REQUEST_INVALID', 'image with figures refused')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-img-layout', type: 'image', title: 'Bad', artifactRef: 'artifact://demo/blue.png', layout: { columns: 2 } }), 'LAYOUT_INVALID', 'image with layout refused')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-grp-artifact', type: 'figure_group', title: 'Bad', artifactRef: 'artifact://demo/blue.png', figures: [{ title: 'A', artifactRef: 'artifact://demo/blue.png' }] }), 'REQUEST_INVALID', 'figure group with top-level artifactRef refused')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-fig-title', type: 'figure_group', title: 'Bad', figures: [{ title: '', artifactRef: 'artifact://demo/blue.png' }] }), 'FIGURE_INVALID', 'empty figure title refused')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-too-many', type: 'figure_group', title: 'Bad', figures: Array.from({ length: 17 }, (_, i) => ({ title: `F${i}`, artifactRef: 'artifact://demo/blue.png' })) }), 'LIMIT_EXCEEDED', 'figure count limit enforced')
  expectFailure(await pubBackend.accPublish({ requestId: 'bad id', type: 'image', title: 'Bad', artifactRef: 'artifact://demo/blue.png' }), 'REQUEST_ID_INVALID', 'invalid requestId refused')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-title', type: 'image', title: '   ', artifactRef: 'artifact://demo/blue.png' }), 'TITLE_INVALID', 'empty title refused')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-unknown', type: 'image', title: 'Bad', artifactRef: 'artifact://demo/blue.png', path: 'x' }), 'REQUEST_INVALID', 'unknown publish field refused')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-sources', type: 'image', title: 'Bad', artifactRef: 'artifact://demo/blue.png', sourceRefs: ['x'] }), 'SOURCE_REF_INVALID', 'invalid source reference refused')
  expectFailure(await pubBackend.accPublish({ requestId: 'req-src-many', type: 'image', title: 'Bad', artifactRef: 'artifact://demo/blue.png', sourceRefs: Array.from({ length: 17 }, () => WARPX) }), 'SOURCE_REFS_INVALID', 'source reference count limit enforced')

  const badRefFailures = [
    ['blue.png', 'ARTIFACT_REF_INVALID', 'plain path refused'],
    ['artifact://other/blue.png', 'ARTIFACT_NOT_AUTHORIZED', 'other artifact root refused'],
    ['artifact://demo/../blue.png', 'ARTIFACT_REF_INVALID', 'parent traversal refused'],
    ['artifact://demo//etc/passwd', 'ARTIFACT_REF_INVALID', 'absolute segment refused'],
    ['file:///etc/passwd', 'ARTIFACT_REF_INVALID', 'file URL refused'],
    ['artifact://demo/missing.png', 'ARTIFACT_UNAVAILABLE', 'missing artifact refused'],
    ['artifact://demo/fake.png', 'ARTIFACT_TYPE_INVALID', 'HTML masquerading as PNG refused'],
    ['artifact://demo/corrupt.png', 'IMAGE_DECODE_FAILED', 'broken PNG header refused'],
    ['artifact://demo/truncated.png', 'IMAGE_DECODE_FAILED', 'truncated PNG fails real decode'],
  ]
  for (let i = 0; i < badRefFailures.length; i += 1) {
    const [ref, code, label] = badRefFailures[i]
    const res = await pubBackend.accPublish({ requestId: `req-bad-art-${i}`, type: 'image', title: 'Bad', artifactRef: ref })
    expectFailure(res, code, label)
    check(strict(JSON.stringify(res)), `bad artifact error carries no machine path (${label})`, JSON.stringify(res))
  }
  if (existsSync(join(ART, 'link-out.png'))) {
    expectFailure(await pubBackend.accPublish({ requestId: 'req-link', type: 'image', title: 'Link', artifactRef: 'artifact://demo/link-out.png' }), 'ARTIFACT_NOT_AUTHORIZED', 'symlink escaping artifact root refused')
  }

  const beforeAtomic = pubBackend.listItems({ limit: 50 })
  const blobsBefore = readdirSync(join(pubStateDir, 'blobs')).length
  const atomicFail = await pubBackend.accPublish({
    requestId: 'req-grp-atomic', type: 'figure_group', title: 'Half group',
    figures: [
      { title: 'Good', artifactRef: 'artifact://demo/blue.png' },
      { title: 'Broken', artifactRef: 'artifact://demo/truncated.png' },
      { title: 'Also good', artifactRef: 'artifact://demo/green.png' },
    ],
  })
  expectFailure(atomicFail, 'IMAGE_DECODE_FAILED', 'one bad figure rejects a group')
  check(atomicFail.error.message.includes('图 2') && atomicFail.error.message.includes('Broken'), 'group failure names the failing subfigure', atomicFail.error.message)
  check(pubBackend.listItems({ limit: 50 }).total === beforeAtomic.total, 'failed group publishes no partial version')
  check(readdirSync(join(pubStateDir, 'blobs')).length === blobsBefore, 'failed group leaves no new blobs')
  check(pubBackend.getItem('pub-1-v2')?.state === 'ok', 'previous versions stay available after a failed group')
  const retryAtomic = await pubBackend.accPublish({
    requestId: 'req-grp-atomic', type: 'figure_group', title: 'Half group',
    figures: [
      { title: 'Good', artifactRef: 'artifact://demo/blue.png' },
      { title: 'Also good', artifactRef: 'artifact://demo/green.png' },
    ],
  })
  check(retryAtomic.ok && retryAtomic.figureCount === 2, 'failed requestId can be retried with valid content')

  const beforeLimit = pubBackend.listItems({ limit: 50 }).total
  const missingPub = await pubBackend.accPublish({ requestId: 'req-missing-asset', type: 'image', title: 'To lose', artifactRef: 'artifact://demo/red.png' })
  check(missingPub.ok, 'publication prepared for missing-asset test')
  const missingItem = pubBackend.getItem(missingPub.viewRef.split('/').pop())
  const missingSha = missingItem.figures[0].sha256
  unlinkSync(join(pubStateDir, 'blobs', `${missingSha}.png`))
  const missingAfter = pubBackend.getItem(missingItem.id)
  check(missingAfter.state === 'unavailable' && missingAfter.error?.code === 'ASSET_MISSING', 'missing stored original marks the version unavailable')
  let missingError = null
  try { pubBackend.getAsset({ publication: missingPub.publicationRef.split('/').pop(), version: 1, index: 0, variant: 'original' }) } catch (error) { missingError = error }
  check(missingError?.code === 'ASSET_MISSING', 'asset route backend reports missing content instead of falling back')
  check(pubBackend.listItems({ limit: 50 }).total === beforeLimit + 1, 'unavailable version stays in the list with an explicit state')
  void groupItem; void v1; void v2
}

/* --------------------------------------- 5. restart persistence + limits */
console.log('\n[5] restart persistence, page limits and binary asset faults')
{
  const before = pubBackend.listItems({ limit: 50 })
  const firstPub = pubBackend.getItem('pub-1-v1')
  pubBackend.dispose()
  pubBackend = createAccBackend(baseConfig({ stateDir: pubState }))
  const after = pubBackend.listItems({ limit: 50 })
  check(after.total === before.total, 'publication catalog survives restart')
  check(pubBackend.getItem('pub-1-v1')?.title === firstPub.title && pubBackend.getAsset({ publication: 'pub-1', version: 1, index: 0, variant: 'original' }).bytes.equals(blueBytes), 'historical versions and assets survive restart')
  const replayAfterRestart = await pubBackend.accPublish({ requestId: 'req-img-1', type: 'image', title: 'Spot image', artifactRef: 'artifact://demo/blue.png', sourceRefs: [WARPX] })
  check(replayAfterRestart.ok && replayAfterRestart.versionRef === 'acc://publications/pub-1/v1' && replayAfterRestart.deduplicated === true, 'idempotency record survives restart')
  const newAfterRestart = await pubBackend.accPublish({ requestId: 'req-after-restart', type: 'image', title: 'After restart', artifactRef: 'artifact://demo/wide.png' })
  check(newAfterRestart.ok && newAfterRestart.publicationRef !== 'acc://publications/pub-1' && newAfterRestart.publicationRef !== 'acc://publications/pub-2', 'publication ids continue after restart', newAfterRestart.publicationRef)

  const paged = pubBackend.listItems({ limit: 2, offset: 0 })
  const page2 = pubBackend.listItems({ limit: 2, offset: 2 })
  check(paged.results.length === 2 && page2.results.length === 2 && paged.nextOffset === 2 && page2.results[0].id !== paged.results[0].id, 'list supports limit/offset pagination', JSON.stringify({ nextOffset: paged.nextOffset, total: paged.total }))
  check(pubBackend.listItems({ limit: 500 }).results.length <= pubBackend.config.limits.maxListItemPage, 'list limit is bounded')

  // Native ids also advance and never collide with stale native ids after restart.
  const nativeA = await pubBackend.accShow({ sourceRef: GPT, preset: 'gpt_screen_xy' })
  const viewA = await waitForView(pubBackend, nativeA.id)
  check(viewA.state === 'ok', 'native render works after restart')
  const nativeCounter = Number(viewA.id.replace('r-', ''))
  const beforeNativeCount = readFileSync(join(pubState, 'state.json'), 'utf8')
  pubBackend.dispose()
  pubBackend = createAccBackend(baseConfig({ stateDir: pubState }))
  check(pubBackend.getItem(viewA.id) === null, 'in-memory native views do not resurrect after restart')
  const nativeB = await pubBackend.accShow({ sourceRef: GPT, preset: 'gpt_screen_xy' })
  check(Number(nativeB.id.replace('r-', '')) > nativeCounter, 'native view counter persists across restart', `${nativeB.id} vs ${viewA.id}`)
  check(beforeNativeCount.includes(`"view": ${nativeCounter}`), 'persisted view counter was written')
  const viewB = await waitForView(pubBackend, nativeB.id)
  check(viewB.state === 'ok' && viewB.id !== viewA.id, 'new native view receives a fresh id')
  pubBackend.dispose()

  // Limits backend.
  const limited = createAccBackend(baseConfig({ stateDir: nextState(), limits: { maxImageBytes: 180 } }))
  expectFailure(await limited.accPublish({ requestId: 'lim-bytes', type: 'image', title: 'Too heavy', artifactRef: 'artifact://demo/blue.png' }), 'IMAGE_TOO_LARGE', 'per-image byte limit refused')
  limited.dispose()
  const sideLimited = createAccBackend(baseConfig({ stateDir: nextState(), limits: { maxImageSide: 100 } }))
  expectFailure(await sideLimited.accPublish({ requestId: 'lim-side', type: 'image', title: 'Too wide', artifactRef: 'artifact://demo/blue.png' }), 'IMAGE_DIMENSIONS_INVALID', 'PNG side limit refused')
  sideLimited.dispose()
  const groupLimited = createAccBackend(baseConfig({ stateDir: nextState(), limits: { maxGroupBytes: 300 } }))
  expectFailure(await groupLimited.accPublish({ requestId: 'lim-group', type: 'figure_group', title: 'Too heavy', figures: [{ title: 'A', artifactRef: 'artifact://demo/blue.png' }, { title: 'B', artifactRef: 'artifact://demo/green.png' }] }), 'LIMIT_EXCEEDED', 'group total byte limit refused')
  groupLimited.dispose()
}

/* --------------------------------------------- 6. plugin tools + HTTP API */
console.log('\n[6] host plugin tools, HTTP routes and viewer binding')
{
  const tools = new Map()
  const routes = []
  const disposers = []
  const httpState = nextState()
  const ctx = {
    tools: { register: (definition) => { tools.set(definition.name, definition); return () => {} } },
    webServer: { register: (route) => { routes.push(route); return () => {} } },
    inject: (names, callback) => {
      const scope = {}
      for (const name of names) {
        if (ctx[name] === undefined) return () => {}
        scope[name] = ctx[name]
      }
      const dispose = callback(scope)
      return typeof dispose === 'function' ? dispose : () => {}
    },
    effect: (fn) => { const dispose = fn(); if (typeof dispose === 'function') disposers.push(dispose); return () => {} },
    logger: { info: () => {}, warn: () => {}, error: () => {} },
  }
  const { apply: applyPlugin } = await import(join(REPO, 'plugin', 'index.js'))
  applyPlugin(ctx, baseConfig({ stateDir: httpState, dataRoot: REPO }))
  check(['acc_show', 'acc_services', 'acc_invoke', 'acc_publish'].every((name) => tools.has(name)), 'host plugin registers acc_show, acc_services, acc_invoke and acc_publish')
  check(tools.get('acc_show').name === 'acc_show' && tools.get('acc_show').parameters.required.includes('preset'), 'acc_show keeps its legacy tool schema')
  check(tools.get('acc_publish').parameters.required.includes('requestId') && tools.get('acc_invoke').parameters.required.includes('version'), 'new tools require exact version/request identity')
  check(routes.every((route) => route.auth === undefined), 'routes rely on host default authorization (no anonymous override)')
  check(!JSON.stringify([...tools.values()].map((tool) => ({ name: tool.name, description: tool.description }))).match(/absolute path|file:\/\//), 'tool descriptions never invite arbitrary paths')
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1')
      let best
      for (const route of routes) {
        if (route.kind === 'exact' && url.pathname === route.path) best = route
        if (route.kind === 'prefix' && (url.pathname === route.path || url.pathname.startsWith(route.path + '/'))) {
          if (!best || route.path.length > best.path.length) best = route
        }
      }
      if (!best) { res.writeHead(404).end('no route'); return }
      if ('handler' in best && typeof best.handler === 'function') { await best.handler(req, res, undefined); return }
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const body = Buffer.concat(chunks)
      const headers = new Headers()
      for (const [key, value] of Object.entries(req.headers)) {
        if (['host', 'connection', 'content-length', 'transfer-encoding'].includes(key)) continue
        headers.set(key, Array.isArray(value) ? value.join(', ') : value)
      }
      const request = new Request(url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body })
      const response = await best.resource(request, undefined)
      res.writeHead(response.status, Object.fromEntries(response.headers.entries()))
      res.end(Buffer.from(await response.arrayBuffer()))
    } catch (error) { res.writeHead(500).end(String(error?.stack ?? error)) }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  const get = async (path) => { const res = await fetch(base + path); const text = await res.text(); let json = null; try { json = JSON.parse(text) } catch { /* binary or HTML */ } return { res, text, json } }
  const self = await get('/acc/api/self')
  check(self.json?.ok && self.json.routes.includes('/acc/api/services') && self.json.routes.includes('/acc/api/invoke') && self.json.routes.includes('/acc/api/assets/:publication/v:version/:index/:variant'), 'self report lists the new routes')
  check(self.json?.services?.length === 4 && strict(self.text), 'self report describes services without paths')
  const servicesHttp = await get(`/acc/api/services?inputRef=${encodeURIComponent(WARPX)}`)
  check(servicesHttp.res.status === 200 && servicesHttp.json?.ok && servicesHttp.json.services.some((s) => s.id === 'field.slice' && s.available), 'GET services returns catalog for an input')
  const badServices = await get('/acc/api/services?inputRef=not-a-ref')
  check(badServices.res.status === 400 && badServices.json?.ok === false && badServices.json.error.code === 'INPUT_REF_INVALID', 'invalid inputRef on services returns typed 400')

  const invokeRes = await fetch(base + '/acc/api/invoke', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ serviceId: 'field.slice', version: '1.0.0', inputRef: WARPX, params: { plane: 'y' } }),
  })
  const invoked = await invokeRes.json()
  check(invokeRes.status === 200 && invoked.ok === true && invoked.viewRef.startsWith('acc://views/'), 'POST invoke creates a view through the shared path', JSON.stringify(invoked).slice(0, 200))
  const def = await get(`/acc/api/result/${invoked.viewId}`)
  check(def.json?.ok && def.json.result.kind === 'native_view', 'result detail exposes the native view item')
  const dataRes = await get(`/acc/api/result/${invoked.viewId}/data`)
  check(dataRes.res.status === 200 && dataRes.json?.model === 'grid', 'native payload route returns the view data')
  const getInvoke = await fetch(base + '/acc/api/invoke')
  check(getInvoke.status === 405, 'GET invoke is rejected with 405')
  const badJson = await fetch(base + '/acc/api/invoke', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' })
  check(badJson.status === 400, 'malformed invoke JSON returns 400')
  const badInvoke = await fetch(base + '/acc/api/invoke', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ serviceId: 'field.slice', version: '1.0.0', inputRef: WARPX, params: { plane: 'q' } }) })
  const badInvokeJson = await badInvoke.json()
  check(badInvoke.status === 200 && badInvokeJson.ok === false && badInvokeJson.error.code === 'PARAMS_INVALID', 'typed invocation failure is returned as JSON')

  const publishTool = await tools.get('acc_publish').execute({
    requestId: 'http-img-1', type: 'image', title: 'HTTP figure', artifactRef: 'artifact://demo/blue.png', sourceRefs: [WARPX],
  })
  check(publishTool.ok && publishTool.viewRef === 'acc://views/pub-1-v1', 'acc_publish tool executes the publication path')
  const list = await get('/acc/api/results?limit=1&offset=0')
  check(list.json?.ok && list.json.results.length === 1 && list.json.total >= 2 && list.json.nextOffset === 1, 'results list supports pagination fields')
  const item = await get('/acc/api/result/pub-1-v1')
  check(item.json?.ok && item.json.result.kind === 'image' && item.json.result.figures[0].thumbnailUrl, 'result detail returns published version and thumbnail URL')
  const viewer = await get('/acc/view?id=pub-1-v1')
  check(viewer.res.status === 200 && viewer.res.headers.get('content-type')?.includes('text/html') && viewer.text.includes("const RESULT_ID = 'pub-1-v1'") && !viewer.text.includes('__ACC_RESULT_ID__'), 'viewer route binds a published old version id')
  const asset = await fetch(base + '/acc/api/assets/pub-1/v1/0/original')
  const assetBytes = Buffer.from(await asset.arrayBuffer())
  check(asset.status === 200 && asset.headers.get('content-type') === 'image/png' && asset.headers.get('cache-control') === 'no-store' && assetBytes.equals(blueBytes), 'asset route serves the immutable original with no-store')
  const thumb = await fetch(base + '/acc/api/assets/pub-1/v1/0/thumb')
  const thumbBytes = Buffer.from(await thumb.arrayBuffer())
  check(thumb.status === 200 && thumbBytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'asset route serves the generated thumbnail')
  const missingAsset = await get('/acc/api/assets/pub-1/v1/99/original')
  check(missingAsset.res.status === 404 && missingAsset.json?.error?.code === 'ASSET_NOT_FOUND', 'unknown asset index returns 404 ASSET_NOT_FOUND')
  const figureData = await get('/acc/api/result/pub-1-v1/data')
  check(figureData.res.status === 404 && figureData.json?.error?.code === 'NOT_A_NATIVE_VIEW', 'figure versions do not expose a native data payload')
  const viewBad = await get('/acc/view?id=../secret')
  check(viewBad.res.status === 400, 'viewer rejects a malformed id')
  const viewUnknown = await get('/acc/view?id=r-99999')
  check(viewUnknown.res.status === 404, 'viewer rejects an unknown id')
  const resultPage = await tools.get('acc_invoke').execute({ serviceId: 'screen.xy', version: '1.0.0', inputRef: GPT, params: {} })
  check(resultPage.ok, 'acc_invoke tool runs as a host tool')
  const publishToolFailure = await tools.get('acc_publish').execute({ requestId: 'http-bad', type: 'image', title: 'Bad', artifactRef: 'artifact://demo/fake.png' })
  check(publishToolFailure.ok === false && publishToolFailure.error.code === 'ARTIFACT_TYPE_INVALID' && strict(JSON.stringify(publishToolFailure)), 'acc_publish tool returns typed path-free failure')
  for (const dispose of disposers) { try { dispose() } catch { /* ignore */ } }
  await new Promise((resolve) => server.close(resolve))
}

try { rmSync(RUN, { recursive: true, force: true }) } catch { /* best-effort test cleanup */ }
console.log(`\n${failures.length === 0 ? 'PASS' : `FAIL (${failures.length})`}`)
if (failures.length > 0) {
  for (const failure of failures) console.log(` - ${failure}`)
  process.exitCode = 1
}
