/**
 * Static contract checks for the acc-frontend plugin package.
 *
 * These prove the package wiring a local install depends on — bundle patch,
 * client half, display metadata, and the absence of machine paths or secrets in
 * shipped files — not that a browser renders the dock card.
 *
 * Run: node tests/contract.mjs
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const PLUGIN = join(REPO, 'plugin')
const failures = []
const check = (condition, label, detail) => {
  if (condition) {
    console.log(`  ok   ${label}`)
    return
  }
  failures.push(label)
  console.log(`  FAIL ${label}${detail === undefined ? '' : ` — ${detail}`}`)
}

const manifest = JSON.parse(readFileSync(join(PLUGIN, 'package.json'), 'utf8'))
const rootManifest = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8'))
console.log(`local package: ${manifest.name}@${manifest.version}`)
console.log(`install package: ${rootManifest.name}@${rootManifest.version}`)

check(manifest.type === 'module', 'package is an ES module')
check(manifest.main === 'index.js', 'main points at the host entry', manifest.main)
check(manifest.exports?.['./client'] === './client.js', 'exports["./client"] is declared')
check(manifest.exports?.['./package.json'] === './package.json', 'exports["./package.json"] is declared')
check(manifest.dsh?.bundle?.patch === './cordis.patch.yml', 'dsh.bundle.patch is declared')
check(manifest.dsh?.client?.platform === 'web', 'dsh.client.platform is web')
check(typeof manifest.engines?.dsh === 'string', 'engines.dsh declares a compatible range', manifest.engines?.dsh)
check(manifest.dsh?.manifestVersion === 1, 'manifest format version is 1')
try {
  execFileSync(process.execPath, [join(PLUGIN, 'build-web.mjs'), '--check'], { stdio: 'pipe' })
  check(true, 'generated client and viewer bundles are up to date with plugin/web sources')
} catch (error) {
  check(false, 'generated client and viewer bundles are up to date with plugin/web sources', String(error?.stderr ?? error).slice(0, 160))
}
// Root package: the installable GitHub bundle (`dsh plugin add github:...`).
check(rootManifest.name === 'dsh-acc-frontend', 'root package name is the product bundle name', rootManifest.name)
check(rootManifest.private !== true, 'root package is installable (not private)')
check(rootManifest.type === 'module', 'root package is an ES module')
check(rootManifest.main === './plugin/index.js', 'root main points at the shared host entry', rootManifest.main)
check(rootManifest.exports?.['.'] === './plugin/index.js', 'root exports "." is declared')
check(rootManifest.exports?.['./client'] === './client.js', 'root exports "./client" is declared')
check(rootManifest.exports?.['./package.json'] === './package.json', 'root exports "./package.json" is declared')
check(typeof rootManifest.exports?.['./locale/*.json'] === 'string', 'root exports locale resources')
check(rootManifest.dsh?.bundle?.patch === './cordis.patch.yml', 'root dsh.bundle.patch is declared')
check(rootManifest.dsh?.client?.platform === 'web' && rootManifest.dsh?.client?.immediately === true,
  'root client half is declared for web and immediate load')
check(typeof rootManifest.engines?.dsh === 'string', 'root engines.dsh declares a compatible range', rootManifest.engines?.dsh)
check(rootManifest.dsh?.manifestVersion === 1, 'root manifest format version is 1')
check(Array.isArray(rootManifest.files) && ['client.js', 'cordis.patch.yml', 'locale', 'plugin/index.js', 'plugin/lib', 'plugin/render/image_tool.py', 'plugin/render/render_source.py', 'plugin/viewer', 'plugin/icon.svg', 'plugin/docs', 'plugin/README.md', 'samples/gpt-drift/demo.gdf'].every((entry) => rootManifest.files.includes(entry)),
  'root package files cover runtime, metadata and bundled demo source', JSON.stringify(rootManifest.files))
const rootPatch = readFileSync(join(REPO, 'cordis.patch.yml'), 'utf8')
check(rootPatch.includes(`name: '${rootManifest.name}'`), 'root patch inserts this package', rootPatch.slice(0, 140))
check(!/name:\s*['\"]?\/|name:\s*['\"]?[A-Za-z]:\\/.test(rootPatch), 'root patch names no absolute module path')
for (const sourcePath of [...rootPatch.matchAll(/^\s+path:\s*([^\s#]+)\s*$/gm)].map((m) => m[1])) {
  check(!sourcePath.startsWith('/') && !sourcePath.includes('..') && existsSync(join(REPO, sourcePath)),
    `root source path stays in the package: ${sourcePath}`)
}
const rootClient = readFileSync(join(REPO, 'client.js'), 'utf8')
check(rootClient.includes('window.__ModuleLoader__.load('), 'root client half registers through the module loader')
check(rootClient.includes(`id: '${rootManifest.name}'`), 'root client bundle id matches the package name')
check(rootClient !== readFileSync(join(PLUGIN, 'client.js'), 'utf8'), 'root and local packages ship distinct module ids')
const rootIcon = rootManifest.icon
check(typeof rootIcon === 'string' && !rootIcon.startsWith('/') && existsSync(join(REPO, rootIcon)), 'root icon points at a packaged file')
for (const language of ['en', 'zh']) {
  const localeFile = join(REPO, 'locale', `${language}.json`)
  const locale = JSON.parse(readFileSync(localeFile, 'utf8'))
  check(typeof locale.meta?.title === 'string' && typeof locale.meta?.description === 'string',
    `root locale ${language} carries display metadata`)
  const detail = locale.meta?.detail
  check(typeof detail === 'string' && !detail.startsWith('/') && !detail.includes('..') && detail.includes('/') && existsSync(join(REPO, detail)),
    `root locale ${language} detail stays inside the package`, detail)
}

const hostEntry = readFileSync(join(PLUGIN, 'index.js'), 'utf8')
check(hostEntry.includes("export const inject = ['tools']"), 'host entry declares the required tools injection (no webServer requirement)')
check(hostEntry.includes('/acc/api/invoke') && hostEntry.includes("kind: 'exact'"), 'browser invoke is registered as a POST-capable handler route')

const patch = readFileSync(join(PLUGIN, 'cordis.patch.yml'), 'utf8')
check(patch.includes(`name: '${manifest.name}'`), 'patch inserts this package', patch.slice(0, 120))
check(!/name:\s*['"]?\/|name:\s*['"]?[A-Za-z]:\\/.test(patch), 'patch names no absolute module path')

const client = readFileSync(join(PLUGIN, 'client.js'), 'utf8')
check(client.includes('window.__ModuleLoader__.load('), 'client half registers through the module loader')
check(client.includes(`id: '${manifest.name}'`), 'client bundle id matches the package name')
check(client.includes("name: 'sidebar.right.pane.tab'"),
  'client registers the Sidebar page-tab body seat')
check(client.includes('ctx.sidebarRightTabs.register('),
  'client registers a Sidebar tab type in stage one')
check(client.includes("kind: KIND") && client.includes("const KIND = 'acc'"),
  'the tab type kind is the stable `acc` kind')
check(!client.includes("'conversation.session.panel.section'"),
  'the retired Session-panel section placement is gone')
check(!client.includes("'conversation.composer.dock'"),
  'the retired composer-dock placement is gone')
check(!client.includes('openTab('), 'nothing opens the tab automatically (opt-in only)')
check(client.includes("inject: ['slots', 'locale', 'sidebarRightTabs']"),
  'client injects slots, locale and the tab-type registry')

const viewer = readFileSync(join(PLUGIN, 'viewer', 'index.html'), 'utf8')
check(viewer.includes('__ACC_RESULT_ID__'), 'viewer keeps its id placeholder')
check(!/<script[^>]+src=|<link[^>]+href=|https?:\/\//i.test(viewer), 'viewer loads no external asset')
check(!/iframe/i.test(viewer), 'viewer is not embedded through an iframe')

for (const language of ['en', 'zh']) {
  const locale = JSON.parse(readFileSync(join(PLUGIN, 'locale', `${language}.json`), 'utf8'))
  check(typeof locale.meta?.title === 'string' && typeof locale.meta?.description === 'string',
    `locale ${language} carries display metadata`)
}

const absolute = /\/(?:home|mnt)\/[^\s"'`]*/g
const shipped = []
const walk = (directory) => {
  for (const entry of readdirSync(directory)) {
    if (entry === 'node_modules' || entry === '__pycache__') continue
    const file = join(directory, entry)
    if (statSync(file).isDirectory()) walk(file)
    else if (/\.(js|mjs|json|yml|md|html|py|svg)$/.test(entry)) shipped.push(file)
  }
}
walk(PLUGIN)
const leaks = shipped.flatMap((file) => {
  const text = readFileSync(file, 'utf8')
  const hits = text.match(absolute) ?? []
  return hits.filter((hit) => !hit.startsWith('/home/user/snap')).map((hit) => `${relative(REPO, file)}: ${hit}`)
})
check(leaks.length === 0, 'shipped files carry no absolute machine path', leaks.slice(0, 4).join(' | '))

for (const [file, pattern] of [
  ['index.js', /\bdsf_[A-Za-z0-9]{8,}|sk-[A-Za-z0-9]{16,}/],
  ['client.js', /\bdsf_[A-Za-z0-9]{8,}|sk-[A-Za-z0-9]{16,}/],
]) {
  const text = readFileSync(join(PLUGIN, file), 'utf8')
  check(!pattern.test(text), `${file} carries no credential-shaped string`)
}

console.log(`\n${failures.length === 0 ? 'PASS' : `FAIL (${failures.length})`}`)
if (failures.length > 0) process.exitCode = 1
