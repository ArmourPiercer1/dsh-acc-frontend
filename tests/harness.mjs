/**
 * Local host-side harness for the acc-frontend plugin.
 *
 * It loads `plugin/index.js` with a stand-in Cordis context, exposes the
 * registered `webServer` routes over a real `node:http` server, and exercises
 * the tool and the read routes. It proves the adapter logic and the renderer
 * integration on this machine; it is NOT evidence of a real DSH installation —
 * that evidence comes from calling `acc_show` in a live DSH session.
 *
 * Run: node tests/harness.mjs
 */
import http from 'node:http'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const manifest = JSON.parse(readFileSync(join(REPO, 'plugin', 'package.json'), 'utf8'))
const { apply } = await import(join(REPO, 'plugin', 'index.js'))

const tools = []
const routes = []
const disposers = []
const ctx = {
  tools: { register: (definition) => { tools.push(definition); return () => {} } },
  webServer: { register: (route) => { routes.push(route); return () => {} } },
  // Same shape as the host's optional-service helper: run the callback now when
  // every named service is already mounted.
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
const harnessState = mkdtempSync(join(tmpdir(), 'acc-harness-state-'))
apply(ctx, {
  dataRoot: '.',
  stateDir: harnessState,
  sources: [
    { id: 'warpx-output', kind: 'warpx_plotfile', version: '1', path: 'runs/warpx-demo/diags/field000001' },
    { id: 'gpt-output', kind: 'gpt_gdf', version: '1', path: 'samples/gpt-drift/demo.gdf' },
  ],
})

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  let best
  for (const route of routes) {
    if (route.kind === 'exact' && url.pathname === route.path) best = route
    if (route.kind === 'prefix' && (url.pathname === route.path || url.pathname.startsWith(route.path + '/'))) {
      if (!best || route.path.length > best.path.length) best = route
    }
  }
  if (!best) {
    res.writeHead(404).end('no route')
    return
  }
  const response = await best.resource(new Request(url, { method: req.method, headers: req.headers }))
  res.writeHead(response.status, Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
})

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}`
const tool = tools[0]

const failures = []
const check = (condition, label, detail) => {
  if (condition) {
    console.log(`  ok   ${label}`)
    return
  }
  failures.push(label)
  console.log(`  FAIL ${label}${detail === undefined ? '' : ` — ${String(detail).slice(0, 300)}`}`)
}
const ABSOLUTE_PATH = /\/(?:home|mnt|tmp|usr|opt|var|root)\//
const noPaths = (value) => !ABSOLUTE_PATH.test(JSON.stringify(value))

console.log(`plugin: ${manifest.name}; tool: ${tool.name}; routes: ${routes.map((r) => r.path).join(', ')}`)

console.log('\n[1] WarpX field slice')
const slice = await tool.execute({
  sourceRef: 'acc://demo/sources/warpx-output/v1',
  preset: 'warpx_field_slice',
  field: 'Ez',
  plane: 'y',
  position: { value: 0, unit: 'um' },
})
check(['accepted', 'ok'].includes(slice.state), 'initial state is accepted or ok', slice.state)
check(slice.viewRef.startsWith('acc://views/'), 'viewRef is logical', slice.viewRef)
check(slice.sourceHash.startsWith('sha256:'), 'source is pinned by digest', slice.sourceHash)
check(slice.sourceVersion === 'v1', 'source version reported', slice.sourceVersion)
check(noPaths(slice), 'no machine path in the tool result')
check(JSON.stringify(JSON.parse(JSON.stringify(slice))) === JSON.stringify(slice),
  'the tool result is lossless JSON (the host rejects anything else)',
  Object.entries(slice).filter(([, v]) => v === undefined).map(([k]) => k).join(' '))

let sliceSettled = slice
for (let i = 0; i < 120 && sliceSettled.state !== 'ok' && sliceSettled.state !== 'failed'; i += 1) {
  await new Promise((r) => setTimeout(r, 500))
  sliceSettled = (await (await fetch(`${base}/acc/api/result/${slice.id}`)).json()).result
}
check(sliceSettled.state === 'ok', 'first frame reached ok', sliceSettled.error)
check(sliceSettled.title.includes('Ez'), 'title names the field', sliceSettled.title)
check(typeof sliceSettled.readings.field_min === 'number' && sliceSettled.readings.field_min < 0,
  'readings carry the signed field range', JSON.stringify(sliceSettled.readings).slice(0, 200))
check(sliceSettled.warnings.some((w) => w.startsWith('PLANE_SNAPPED')), 'plane snapping is reported as a warning',
  JSON.stringify(sliceSettled.warnings))

const dataResponse = await fetch(`${base}/acc/api/result/${slice.id}/data`)
const data = await dataResponse.json()
check(dataResponse.status === 200, 'payload route answers 200', dataResponse.status)
check(data.model === 'grid' && data.plane.axis === 'y', 'payload is a y-plane grid', `${data.model}/${data.plane?.axis}`)
check(data.shape[0] === 96 && data.shape[1] === 96, 'slice is 96x96 cells', JSON.stringify(data.shape))
check(data.axis.horizontal === 'x' && data.axis.vertical === 'z', 'axes are x (horizontal) and z (vertical)',
  JSON.stringify(data.axis))
check(Math.abs(data.extent[0] - -1.2e-5) < 1e-12 && Math.abs(data.extent[1] - 1.2e-5) < 1e-12,
  'extent is the physical -12..12 um span', JSON.stringify(data.extent))
check(data.unit === 'V/m' && data.values.length === 96, 'payload carries the field unit and values', data.unit)

console.log('\n[1b] plane alias from the design example')
const aliasCall = await tool.execute({
  sourceRef: 'acc://demo/sources/warpx-output/v1',
  preset: 'warpx_field_slice',
  field: 'Ez',
  plane: 'xz',
  position: { value: 0, unit: 'um' },
})
check(['accepted', 'ok'].includes(aliasCall.state), 'plane name xz is accepted', JSON.stringify(aliasCall.error))
let aliasSettled = aliasCall
for (let i = 0; i < 120 && aliasSettled.state !== 'ok' && aliasSettled.state !== 'failed'; i += 1) {
  await new Promise((r) => setTimeout(r, 500))
  aliasSettled = (await (await fetch(`${base}/acc/api/result/${aliasCall.id}`)).json()).result
}
check(aliasSettled.state === 'ok', 'plane xz reaches ok', aliasSettled.error)
const aliasData = await (await fetch(`${base}/acc/api/result/${aliasCall.id}/data`)).json()
check(aliasData.plane.axis === 'y' && aliasData.axis.horizontal === 'x' && aliasData.axis.vertical === 'z',
  'plane xz resolves to the y-constant plane cutting x and z', JSON.stringify(aliasData.plane))

console.log('\n[2] GPT screen spot')
const spot = await tool.execute({ sourceRef: 'acc://demo/sources/gpt-output/v1', preset: 'gpt_screen_xy' })
check(['accepted', 'ok'].includes(spot.state), 'initial state is accepted or ok', spot.state)
let spotSettled = spot
for (let i = 0; i < 60 && spotSettled.state !== 'ok' && spotSettled.state !== 'failed'; i += 1) {
  await new Promise((r) => setTimeout(r, 400))
  spotSettled = (await (await fetch(`${base}/acc/api/result/${spot.id}`)).json()).result
}
check(spotSettled.state === 'ok', 'screen spot reached ok', spotSettled.error)
const spotData = await (await fetch(`${base}/acc/api/result/${spot.id}/data`)).json()
check(spotData.model === 'points' && spotData.points.length === 5000, 'payload has 5000 screen points',
  `${spotData.model}/${spotData.points?.length}`)
check(spotData.counts.valid === 5000 && spotData.counts.excluded === 0, 'valid/excluded counts are explicit',
  JSON.stringify(spotData.counts))
check(spotData.axis.horizontal_unit === 'um', 'screen axes declare micrometres', JSON.stringify(spotData.axis))

console.log('\n[3] authorization and contract refusals')
const refusals = [
  [{ sourceRef: '/etc/passwd', preset: 'warpx_field_slice' }, 'SOURCE_REF_INVALID'],
  [{ sourceRef: 'acc://demo/sources/nope/v1', preset: 'warpx_field_slice' }, 'SOURCE_NOT_AUTHORIZED'],
  [{ sourceRef: 'acc://other/sources/warpx-output/v1', preset: 'warpx_field_slice' }, 'SOURCE_NOT_AUTHORIZED'],
  [{ sourceRef: 'acc://demo/sources/warpx-output/v9', preset: 'warpx_field_slice' }, 'SOURCE_VERSION_UNKNOWN'],
  [{ sourceRef: 'acc://demo/sources/gpt-output/v1', preset: 'warpx_field_slice' }, 'PRESET_SOURCE_MISMATCH'],
  [{ sourceRef: 'acc://demo/sources/warpx-output/v1', preset: 'field_volume' }, 'PRESET_NOT_SUPPORTED'],
  [{ sourceRef: 'acc://demo/sources/warpx-output/v1', preset: 'warpx_field_slice', plane: 'w' }, 'PLANE_INVALID'],
  [{ sourceRef: 'acc://demo/sources/warpx-output/v1', preset: 'warpx_field_slice', field: '../evil' }, 'FIELD_INVALID'],
]
for (const [args, code] of refusals) {
  const outcome = await tool.execute(args)
  check(outcome.state === 'failed' && outcome.error?.code === code, `refuses ${code}`, JSON.stringify(outcome.error))
  check(noPaths(outcome), `refusal ${code} leaks no machine path`, JSON.stringify(outcome.error))
}

console.log('\n[4] interaction page')
const view = await fetch(`${base}/acc/view?id=${slice.id}`)
const html = await view.text()
check(view.status === 200, 'view route answers 200', view.status)
check(view.headers.get('content-type')?.startsWith('text/html'), 'view is served as HTML',
  view.headers.get('content-type'))
check(html.includes(`const RESULT_ID = '${slice.id}'`), 'viewer is bound to the result id')
check(!html.includes('__ACC_RESULT_ID__'), 'viewer placeholder is substituted')
check((await fetch(`${base}/acc/view?id=../../etc`)).status === 400, 'view rejects a malformed id')
check((await fetch(`${base}/acc/view?id=r-9999`)).status === 404, 'view rejects an unknown id')

console.log('\n[5] result registry')
const list = await (await fetch(`${base}/acc/api/results?limit=20`)).json()
check(list.ok === true && list.results.length >= 2, 'registry lists the results', list.results?.length)
const sequence = list.results.map((item) => Number.parseInt(item.id.slice(2), 10))
check(sequence.every((value, index) => index === 0 || sequence[index - 1] > value),
  'registry is newest first (refusals included)', JSON.stringify(sequence))
check(list.results.some((item) => item.id === spot.id && item.state === 'ok'), 'the screen spot result is listed',
  list.results.map((item) => `${item.id}:${item.state}`).join(' '))
check(noPaths(list), 'registry leaks no machine path')

console.log('\n[6] build self-report')
// A running host holds the module it imported at boot; this route is the only
// way to tell a reload apart from a stale process that still serves old code.
const self = await (await fetch(`${base}/acc/api/self`)).json()
check(self.ok === true && self.module === 'acc-frontend', 'self route names the adapter', self.module)
check(typeof self.version === 'string' && self.version.length > 0, 'self route reports a module version', self.version)
check(/^sha256:[0-9a-f]{64}$/.test(self.moduleDigest), 'self route digests the module file on disk', self.moduleDigest)
check(self.routes.includes('/acc/api/self') && self.routes.includes('/acc/view'),
  'self route lists the route set the loaded module serves', self.routes?.join(' '))
check(noPaths(self), 'self report leaks no machine path')

console.log('\n[7] a profile with no web server')
{
  // The tool must not depend on the web server: a headless profile has none, and
  // a module-level `inject` entry is a *required* dependency.
  const bareTools = []
  const bareCtx = {
    tools: { register: (definition) => { bareTools.push(definition); return () => {} } },
    inject: (names, callback) => {
      for (const name of names) if (bareCtx[name] === undefined) return () => {}
      return callback(bareCtx) ?? (() => {})
    },
    effect: (fn) => { fn(); return () => {} },
    logger: { info: () => {}, warn: () => {}, error: () => {} },
  }
  apply(bareCtx, { dataRoot: '.', stateDir: join(harnessState, 'bare'), sources: [] })
  check(bareTools.some((tool) => tool.name === 'acc_show'), 'acc_show registers without a web server',
    bareTools.map((tool) => tool.name).join(' '))
  const rendered = await bareTools[0].output.render({}, {
    id: 'r-99', state: 'ok', viewRef: 'acc://views/r-99', title: 't', sourceRef: 'acc://demo/sources/x/v1',
    sourceVersion: 'v1', sourceHash: 'sha256:0', preset: 'warpx_field_slice', warnings: [], createdAt: 'now',
  })
  check(rendered[0].text.includes('no web server'), 'the result states that nothing is openable',
    rendered[0].text.split('\n').slice(0, 3).join(' / '))
}

console.log('\n[8] web client placement')
{
  // The client half must be a resident Sidebar page tab (an interactive view the
  // reader opens on demand), not an independent page and not an auto-opened
  // panel. These are static contract checks; live rendering is in 70-delivery.
  const client = readFileSync(join(REPO, 'plugin', 'client.js'), 'utf8')
  check(manifest.dsh?.client?.platform === 'web', 'manifest declares a web client', JSON.stringify(manifest.dsh?.client))
  const edges = manifest.dsh?.client?.inject ?? []
  check(edges.includes('@deepseek-ai/dsh-client-ui-sidebar-right'),
    'manifest edges in the right Sidebar package', edges.join(' '))
  check(client.includes('ctx.sidebarRightTabs.register('),
    'client registers the tab type (stage one)')
  check(client.includes("name: 'sidebar.right.pane.tab'"),
    'client registers the tab body (stage two)')
  check(client.includes("const KIND = 'acc'"), 'the tab kind is the stable `acc` kind')
  check(client.includes('guide: [{'), 'the type offers a guide entry the reader can pick')
  check(!client.includes('openTab('), 'the GUI never opens itself (opt-in only)')
  check(client.includes('data-acc-canvas'), 'the body draws into a canvas GUI')
  check(client.includes('addEventListener(\'wheel\''), 'the GUI supports wheel zoom')
  check(client.includes('dblclick'), 'the GUI supports double-click reset')
  check(!client.includes('--dsh-'), 'client uses only shell theme tokens (--dsw-*)',
    (client.match(/--dsh-[a-z-]+/g) ?? []).join(' '))
  check(client.includes('--dsw-alias-label-primary'), 'client reads the shell label token')
  check(!/https?:\/\//.test(client), 'client hardcodes no absolute URL')
  check(!/iframe/.test(client), 'client embeds no iframe')
  check(!/(^|[^.\w])\/(home|Users|tmp|etc)\//.test(client), 'client carries no machine path')
  check(client.includes('ctx.locale.register(NS, { zh, en })'), 'client registers its dictionaries')
  // Both presets carry their bounds differently: a grid publishes `extent`, a
  // screen spot publishes the same bounds as `range`. The body must read both,
  // and a failed frame must surface instead of leaving an empty pane.
  check(client.includes('payload.extent ?? payload.range'), 'client reads grid extent and spot range bounds')
  check(client.includes("'data-acc-draw-error'"), 'client surfaces a failed frame instead of a blank pane')
  // putImageData ignores the canvas transform: on a 2x screen a CSS-pixel raster
  // lands at half size in the corner. The raster must be built in device pixels
  // and blitted, so the shell's dpr scaling stays correct.
  check(client.includes('drawImage(raster') && client.includes('g.boxW * dpr'),
    'client blits a device-pixel raster (HiDPI)')
}

for (const dispose of disposers) dispose()
server.close()
try { rmSync(harnessState, { recursive: true, force: true }) } catch { /* best-effort cleanup */ }

console.log(`\n${failures.length === 0 ? 'PASS' : `FAIL (${failures.length})`}`)
if (failures.length > 0) {
  for (const failure of failures) console.log(` - ${failure}`)
  process.exitCode = 1
}
