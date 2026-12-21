/**
 * Serve the plugin's routes with a real result, for a local visual check:
 *   node tests/serve.mjs [port]
 * Prints the interaction-page URL for each demo preset. Nothing is rendered
 * into a PNG here; open the URL in a browser (or headless Chromium) to inspect
 * the page itself.
 */
import http from 'node:http'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const { apply } = await import(join(REPO, 'plugin', 'index.js'))
const manifest = JSON.parse(readFileSync(join(REPO, 'plugin', 'package.json'), 'utf8'))

const tools = []
const routes = []
const ctx = {
  tools: { register: (definition) => { tools.push(definition) } },
  webServer: { register: (route) => { routes.push(route) } },
  effect: (fn) => fn(),
  logger: { info: () => {}, warn: () => {}, error: () => {} },
}
apply(ctx, {
  dataRoot: '.',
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

const port = Number(process.argv[2] ?? 7311)
await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${port}`
const tool = tools[0]

const settle = async (record, timeoutMs = 120_000) => {
  const deadline = Date.now() + timeoutMs
  let current = record
  while (current.state !== 'ok' && current.state !== 'failed' && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 400))
    current = (await (await fetch(`${base}/acc/api/result/${record.id}`)).json()).result
  }
  return current
}

const slice = await settle(await tool.execute({
  sourceRef: 'acc://demo/sources/warpx-output/v1',
  preset: 'warpx_field_slice',
  position: { value: 0, unit: 'um' },
}))
const spot = await settle(await tool.execute({
  sourceRef: 'acc://demo/sources/gpt-output/v1',
  preset: 'gpt_screen_xy',
}))

console.log(`${manifest.name} serving ${base}`)
for (const record of [slice, spot]) {
  console.log(`${record.state.padEnd(6)} ${record.id}  ${record.title}  -> ${base}/acc/view?id=${record.id}`)
}
console.log(`registry: ${base}/acc/api/results`)
