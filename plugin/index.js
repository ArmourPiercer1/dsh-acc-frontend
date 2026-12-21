/**
 * acc-frontend — DSH host plugin.
 *
 * One DSH adapter with a single agent tool (`acc_show`) and two authorized
 * read routes:
 *   - `/acc/view?id=<result>`   the interaction page (independent page, not embedded)
 *   - `/acc/api/self`           the build this process actually loaded
 *   - `/acc/api/results`        the result registry the client dock reads
 *   - `/acc/api/result/<id>/data` the canonical view payload
 *
 * Design rules honored here (see docs/design/70-delivery.md):
 *   - the tool accepts only a logical `sourceRef`, never a file path;
 *   - every read resolves the authorized source, checks it stays under
 *     `dataRoot`, and pins the bytes it read with a sha256 digest;
 *   - failures are typed and never carry a machine path;
 *   - the tool returns `accepted` at call time and `ok` once the first frame
 *     payload exists.
 *
 * The plugin only uses Node built-ins, so a locally installed directory needs
 * no dependency installation.
 */
import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, sep, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'acc-frontend'
/**
 * Only `tools` is required: `acc_show` must exist in any profile that can call
 * tools, including one with no HTTP surface. `webServer` is taken optionally
 * with `ctx.inject` below, because a module-level entry is a *required*
 * dependency and gating the whole plugin on it left `acc_show` unregistered in
 * a headless profile.
 */
export const inject = ['tools']

const PACKAGE_DIR = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = dirname(PACKAGE_DIR)
const RENDER_SCRIPT = join(PACKAGE_DIR, 'render', 'render_source.py')
const VIEWER_FILE = join(PACKAGE_DIR, 'viewer', 'index.html')

const PRESETS = {
  warpx_field_slice: { kind: 'warpx_plotfile', model: 'grid' },
  gpt_screen_xy: { kind: 'gpt_gdf', model: 'points' },
}
const PRESET_FOR_KIND = {
  warpx_plotfile: 'warpx_field_slice',
  gpt_gdf: 'gpt_screen_xy',
}
const UNITS = { m: 1, mm: 1e-3, um: 1e-6 }
/** The design examples name the plane by its two axes; both spellings are accepted. */
const PLANE_ALIASES = { xz: 'y', xy: 'z', yz: 'x', x: 'x', y: 'y', z: 'z' }
const RENDER_TIMEOUT_MS = 120_000
const FIRST_FRAME_GRACE_MS = 1500
/** Bumped with every behavior change that a running process must reload to see. */
const MODULE_VERSION = '2026-12-18.1'

/**
 * Report the build that is live in this process, so a reload can be told apart
 * from a stale server process that still holds an older module instance.
 * The route set itself is part of the answer: an older module cannot serve this.
 */
function selfReport() {
  const file = join(PACKAGE_DIR, 'index.js')
  let bytes = null
  let digest = 'sha256:unavailable'
  let mtime = null
  try {
    bytes = readFileSync(file)
    digest = `sha256:${createHash('sha256').update(bytes).digest('hex')}`
    mtime = statSync(file).mtime.toISOString()
  } catch {
    /* a missing module file is reported, not thrown */
  }
  return {
    module: 'acc-frontend',
    version: MODULE_VERSION,
    routes: ['/acc/api/self', '/acc/api/results', '/acc/api/result/:id', '/acc/view'],
    moduleBytes: bytes?.length ?? null,
    moduleDigest: digest,
    moduleMtime: mtime,
    hasLosslessGuard: true,
  }
}

/** A typed, path-free tool failure. */
class AccError extends Error {
  constructor(code, message, hint) {
    super(message)
    this.name = 'AccError'
    this.code = code
    this.hint = hint
  }
  toJSON() {
    return this.hint === undefined
      ? { code: this.code, message: this.message }
      : { code: this.code, message: this.message, hint: this.hint }
  }
}

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex')

/** Digest a file, or a plotfile directory's Header plus its listed data files. */
function digestSource(absPath) {
  const stat = statSync(absPath)
  if (stat.isFile()) return `sha256:${sha256(readFileSync(absPath))}`
  const parts = []
  for (const entry of readdirSync(absPath, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isFile()) continue
    const file = join(absPath, entry.name)
    const size = statSync(file).size
    parts.push(`${entry.name}:${size}`)
    if (entry.name === 'Header') parts.push(readFileSync(file, 'utf8'))
  }
  for (const level of readdirSync(absPath, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!level.isDirectory()) continue
    for (const entry of readdirSync(join(absPath, level.name), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.isFile()) parts.push(`${level.name}/${entry.name}:${statSync(join(absPath, level.name, entry.name)).size}`)
    }
  }
  return `sha256:${sha256(parts.join('\n'))}`
}

/** Strip any machine path from text that may reach the model or the page. */
function makeScrubber(roots) {
  const absolute = /(?:\/(?:home|mnt|tmp|usr|opt|var|root|data)\/[^\s"'`)\]]*)/g
  return (text) => {
    let out = String(text)
    for (const root of roots) {
      if (root) out = out.split(root).join('<source>')
    }
    out = out.replace(absolute, '<path>')
    out = out.replace(/(?:\b[A-Za-z]:\\[^\s"'`)\]]*)/g, '<path>')
    return out
  }
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

function textError(status, code, message) {
  return jsonResponse({ ok: false, error: { code, message } }, status)
}

/**
 * The host rejects a tool result that cannot survive a JSON round-trip
 * (`value is not lossless JSON`), so undefined members are dropped and
 * non-finite numbers become null before the value leaves the tool.
 */
function lossless(value) {
  if (Array.isArray(value)) return value.map((item) => (item === undefined ? null : lossless(item)))
  if (value !== null && typeof value === 'object') {
    const out = {}
    for (const [key, item] of Object.entries(value)) {
      if (item === undefined) continue
      out[key] = lossless(item)
    }
    return out
  }
  if (typeof value === 'number' && !Number.isFinite(value)) return null
  return value
}

export function apply(ctx, config = {}) {
  const dataRoot = resolve(REPO_ROOT, config.dataRoot ?? '.')
  const rootAlias = config.rootAlias ?? 'demo'
  const python = config.python
    || process.env.DSH_ACC_PYTHON
    || join(REPO_ROOT, '.tools', 'envs', 'demo', 'bin', 'python')
  const sources = new Map()
  for (const source of config.sources ?? []) {
    if (!source || typeof source.id !== 'string' || !PRESET_FOR_KIND[source.kind]) continue
    sources.set(source.id, {
      id: source.id,
      kind: source.kind,
      version: String(source.version ?? '1'),
      path: String(source.path ?? ''),
      label: typeof source.label === 'string' ? source.label : source.id,
    })
  }

/** Every absolute prefix that a scrubber must hide. */
  const roots = [REPO_ROOT, dataRoot, PACKAGE_DIR, tmpdir()]
  const scrub = makeScrubber(roots)

  const results = new Map()
  const order = []
  const children = new Set()
  let counter = 0

  /** Set once a web server shows up; the tool result only offers a link then. */
  let webServed = false

  const publicRecord = (record) => ({
    id: record.id,
    state: record.state,
    viewRef: record.viewRef,
    title: record.title,
    sourceRef: record.sourceRef,
    sourceVersion: record.sourceVersion,
    sourceHash: record.sourceHash,
    sourceLabel: record.sourceLabel,
    preset: record.preset,
    dataModel: record.dataModel,
    readings: record.readings,
    warnings: record.warnings,
    error: record.error,
    createdAt: record.createdAt,
    finishedAt: record.finishedAt,
  })

  const log = (level, message) => {
    const sink = ctx.logger?.[level] ?? (level === 'error' ? console.error : console.log)
    try {
      sink.call(ctx.logger ?? console, `[acc-frontend] ${message}`)
    } catch {
      /* logging must never fail a request */
    }
  }

  /** Resolve a logical sourceRef into an authorized, path-checked source. */
  function resolveSource(sourceRef) {
    const text = typeof sourceRef === 'string' ? sourceRef.trim() : ''
    const match = /^acc:\/\/([^/]+)\/sources\/([^/]+)\/v(\d+)$/.exec(text)
    if (!match) {
      throw new AccError(
        'SOURCE_REF_INVALID',
        'sourceRef must look like acc://<root>/sources/<id>/v<version>; file paths are not accepted.',
        'Use the sourceRef of a configured source, for example acc://demo/sources/warpx-output/v1.',
      )
    }
    const [, alias, id, version] = match
    if (alias !== rootAlias) {
      throw new AccError('SOURCE_NOT_AUTHORIZED', `The source root ${JSON.stringify(alias)} is not configured.`)
    }
    const source = sources.get(id)
    if (!source) throw new AccError('SOURCE_NOT_AUTHORIZED', `The source ${JSON.stringify(id)} is not configured.`)
    if (version !== source.version) {
      throw new AccError(
        'SOURCE_VERSION_UNKNOWN',
        `The source ${JSON.stringify(id)} is pinned at version v${source.version}, not v${version}.`,
      )
    }
    const candidate = resolve(dataRoot, source.path)
    let real
    try {
      real = realpathSync(candidate)
    } catch {
      throw new AccError('SOURCE_UNAVAILABLE', `The source ${JSON.stringify(id)} is not present on this machine.`)
    }
    const realRoot = realpathSync(dataRoot)
    if (real !== realRoot && !real.startsWith(realRoot + sep)) {
      throw new AccError('SOURCE_NOT_AUTHORIZED', `The source ${JSON.stringify(id)} resolves outside the authorized root.`)
    }
    return { ...source, absPath: real }
  }

  function normalizeArgs(args) {
    const preset = args.preset
    if (!Object.hasOwn(PRESETS, preset ?? '')) {
      throw new AccError(
        'PRESET_NOT_SUPPORTED',
        `preset must be one of ${Object.keys(PRESETS).join(', ')}.`,
      )
    }
    const source = resolveSource(args.sourceRef)
    if (source.kind !== PRESETS[preset].kind) {
      throw new AccError(
        'PRESET_SOURCE_MISMATCH',
        `preset ${preset} needs a ${PRESETS[preset].kind} source, but ${source.id} is a ${source.kind} source.`,
      )
    }
    const request = { preset, source, field: undefined, plane: undefined, position: 0, screenRef: '' }
    if (source.kind === 'warpx_plotfile') {
      const field = args.field ?? 'Ez'
      if (typeof field !== 'string' || !/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(field)) {
        throw new AccError('FIELD_INVALID', 'field must be a plain field name such as Ez.')
      }
      const requestedPlane = args.plane ?? 'y'
      const plane = PLANE_ALIASES[requestedPlane]
      if (plane === undefined) {
        throw new AccError('PLANE_INVALID', 'plane must be one of x, y, z (or the plane names xz, xy, yz).')
      }
      let position = 0
      if (args.position !== undefined) {
        if (typeof args.position === 'number') position = args.position
        else if (args.position && typeof args.position === 'object') {
          const unit = args.position.unit ?? 'm'
          if (!Object.hasOwn(UNITS, unit)) throw new AccError('POSITION_INVALID', 'position.unit must be m, mm, or um.')
          const value = args.position.value
          if (typeof value !== 'number' || !Number.isFinite(value)) {
            throw new AccError('POSITION_INVALID', 'position.value must be a finite number.')
          }
          position = value * UNITS[unit]
        } else {
          throw new AccError('POSITION_INVALID', 'position must be a number of metres or { value, unit }.')
        }
      }
      request.field = field
      request.plane = plane
      request.position = position
    } else {
      const screenRef = args.screenRef ?? ''
      if (screenRef !== '' && screenRef !== 'screen-01') {
        throw new AccError('SCREEN_NOT_FOUND', 'The configured GDF declares one screen, addressed as screen-01.')
      }
      request.screenRef = screenRef
    }
    return request
  }

  function renderArgs(request, out) {
    const base = [RENDER_SCRIPT, '--kind', request.source.kind, '--path', request.source.absPath, '--out', out]
    if (request.source.kind === 'warpx_plotfile') {
      return [...base, '--field', request.field, '--plane', request.plane, '--position', String(request.position)]
    }
    return [...base, '--screen', request.screenRef]
  }

  function settle(record, payload) {
    if (record.state === 'ok' || record.state === 'failed') return
    if (payload && payload.ok === true) {
      record.state = 'ok'
      record.payload = payload
      record.title = payload.title ?? record.title
      record.dataModel = payload.model ?? record.dataModel
      record.readings = payload.readings ?? {}
      record.warnings = record.warnings.concat(warningsFor(record.request, payload))
      record.error = undefined
    } else {
      record.state = 'failed'
      const error = payload?.error ?? {}
      record.error = {
        code: typeof error.code === 'string' ? error.code : 'RENDER_FAILED',
        message: scrub(error.message ?? 'The renderer reported no detail.'),
        ...(typeof error.hint === 'string' ? { hint: scrub(error.hint) } : {}),
      }
    }
    record.finishedAt = new Date().toISOString()
  }

  function warningsFor(req, payload) {
    const warnings = []
    if (payload.model === 'grid' && payload.plane) {
      const delta = Math.abs(payload.plane.value - payload.plane.requested)
      if (delta > 1e-12) {
        const g = (v) => Number(v.toPrecision(4))
        warnings.push(
          `PLANE_SNAPPED: the requested ${payload.plane.axis} = ${g(payload.plane.requested)} m became the nearest cell `
          + `centre ${g(payload.plane.value)} m (cell size ${g((payload.extent[1] - payload.extent[0]) / payload.shape[1])} m).`,
        )
      }
    }
    if (payload.model === 'points' && payload.counts?.excluded > 0) {
      warnings.push(`RECORDS_EXCLUDED: ${payload.counts.excluded} screen records had no finite x/y and were excluded.`)
    }
    if (req.source.kind === 'warpx_plotfile' && !payload.readings?.variables?.includes(req.field)) {
      /* the renderer already fails on an unknown field; nothing to add */
    }
    return warnings
  }

  /** Start one detached render and return a promise for its payload. */
  function startRender(record) {
    return new Promise((settlePromise) => {
      const out = join(tmpdir(), `dsh-acc-${record.id}-${process.pid}.json`)
      let child
      try {
        child = spawn(python, renderArgs(record.request, out), {
          env: { ...process.env, DISPLAY: '', PYTHONNOUSERSITE: '1' },
          stdio: ['ignore', 'pipe', 'pipe'],
        })
      } catch (error) {
        settle(record, { ok: false, error: { code: 'RENDERER_UNAVAILABLE', message: `The renderer could not start: ${error.message}` } })
        settlePromise(record)
        return
      }
      children.add(child)
      let stderr = ''
      child.stderr?.setEncoding('utf8')
      child.stderr?.on('data', (chunk) => { stderr = (stderr + chunk).slice(-4000) })
      const timer = setTimeout(() => {
        try { child.kill('SIGKILL') } catch { /* already gone */ }
        settle(record, { ok: false, error: { code: 'RENDER_TIMEOUT', message: 'The renderer exceeded its time budget.' } })
        settlePromise(record)
      }, RENDER_TIMEOUT_MS)
      child.on('error', (error) => {
        clearTimeout(timer)
        children.delete(child)
        settle(record, { ok: false, error: { code: 'RENDERER_UNAVAILABLE', message: `The renderer could not start: ${error.message}` } })
        settlePromise(record)
      })
      child.on('close', (code) => {
        clearTimeout(timer)
        children.delete(child)
        if (record.state === 'failed') {
          settlePromise(record)
          return
        }
        let payload
        try {
          payload = JSON.parse(readFileSync(out, 'utf8'))
        } catch {
          payload = {
            ok: false,
            error: {
              code: 'RENDER_FAILED',
              message: `The renderer exited with code ${code} and wrote no payload. ${stderr || ''}`.trim(),
            },
          }
        }
        settle(record, payload)
        settlePromise(record)
      })
    })
  }

  async function accShow(args) {
    counter += 1
    const id = `r-${counter}`
    const record = {
      id,
      viewRef: `acc://views/${id}`,
      state: 'accepted',
      preset: typeof args?.preset === 'string' ? args.preset : 'unknown',
      sourceRef: typeof args?.sourceRef === 'string' ? args.sourceRef : '',
      sourceVersion: '',
      sourceHash: '',
      sourceLabel: '',
      dataModel: '',
      title: 'acc_show',
      readings: {},
      warnings: [],
      error: undefined,
      createdAt: new Date().toISOString(),
      finishedAt: undefined,
      request: undefined,
      payload: undefined,
    }
    results.set(id, record)
    order.push(id)

    let req
    try {
      req = normalizeArgs(args)
    } catch (error) {
      if (!(error instanceof AccError)) throw error
      // A refusal is a typed outcome the human and the model both see; it is not
      // a renderer failure, so no frame is produced and no path is disclosed.
      record.state = 'failed'
      record.error = { code: error.code, message: scrub(error.message), ...(error.hint ? { hint: scrub(error.hint) } : {}) }
      record.finishedAt = record.createdAt
      log('warn', `refused ${record.sourceRef || '(no sourceRef)'}: ${error.code}`)
      return publicRecord(record)
    }
    record.request = req
    record.sourceRef = `acc://${rootAlias}/sources/${req.source.id}/v${req.source.version}`
    record.sourceVersion = `v${req.source.version}`
    record.sourceLabel = req.source.label
    record.preset = req.preset
    record.dataModel = PRESETS[req.preset].model
    record.title = req.preset === 'warpx_field_slice'
      ? `${req.field} slice, ${req.plane} = ${req.position} m`
      : 'Screen spot'
    try {
      record.sourceHash = digestSource(req.source.absPath)
    } catch {
      record.sourceHash = 'sha256:unavailable'
      record.warnings.push('SOURCE_DIGEST_UNAVAILABLE: the source bytes could not be digested before reading.')
    }

    const done = startRender(record)
    await Promise.race([done, new Promise((r) => setTimeout(r, FIRST_FRAME_GRACE_MS))])
    return publicRecord(record)
  }

  ctx.tools.register({
    name: 'acc_show',
    description:
      'Show an authorized accelerator-physics result in the DSH interaction view. '
      + 'Presets: warpx_field_slice (a WarpX/AMReX plotfile field slice through a constant-coordinate plane) and '
      + 'gpt_screen_xy (a GPT GDF screen spot in the screen x-y plane). '
      + 'It returns a viewRef, the pinned source version and digest, the figure title, key readings and warnings; '
      + 'the human opens the interaction page from the DSH result entry `open` route. '
      + 'Only configured logical sources are accepted; it never takes a file path.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['sourceRef', 'preset'],
      properties: {
        sourceRef: {
          type: 'string',
          description: 'Logical source such as acc://demo/sources/warpx-output/v1.',
        },
        preset: {
          type: 'string',
          enum: ['warpx_field_slice', 'gpt_screen_xy'],
          description: 'Which authorized view to render.',
        },
        field: { type: 'string', description: 'WarpX field name, for example Ez. Default Ez.' },
        plane: {
          type: 'string',
          enum: ['x', 'y', 'z', 'xz', 'xy', 'yz'],
          description: 'Slice plane: the constant axis (x, y, z) or the plane name (xz, xy, yz). Default y = the xz plane.',
        },
        position: {
          type: 'object',
          additionalProperties: false,
          properties: {
            value: { type: 'number', description: 'Plane coordinate.' },
            unit: { type: 'string', enum: ['m', 'mm', 'um'], description: 'Unit of value. Default m.' },
          },
          required: ['value'],
          description: 'Plane coordinate as a number of metres, or { value, unit }.',
        },
        screenRef: { type: 'string', description: 'Screen address inside the GDF. Default screen-01.' },
      },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          state: { type: 'string', enum: ['accepted', 'ok', 'failed'] },
          viewRef: { type: 'string' },
          title: { type: 'string' },
          sourceRef: { type: 'string' },
          sourceVersion: { type: 'string' },
          sourceHash: { type: 'string' },
          sourceLabel: { type: 'string' },
          preset: { type: 'string' },
          dataModel: { type: 'string' },
          readings: { type: 'object' },
          warnings: { type: 'array', items: { type: 'string' } },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              hint: { type: 'string' },
            },
            required: ['code', 'message'],
          },
          createdAt: { type: 'string' },
          finishedAt: { type: 'string' },
        },
        required: ['id', 'state', 'viewRef', 'title', 'sourceRef', 'sourceVersion', 'sourceHash', 'preset', 'warnings', 'createdAt'],
      },
      render: (_args, value) => {
        const lines = []
        if (value.state === 'failed') {
          lines.push(`acc_show failed: ${value.error?.code ?? 'RENDER_FAILED'} — ${value.error?.message ?? ''}`.trim())
          if (value.error?.hint) lines.push(`hint: ${value.error.hint}`)
          lines.push(`viewRef: ${value.viewRef} (no frame)`)
          return [{ type: 'text', text: lines.join('\n') }]
        }
        const stateText = value.state === 'ok' ? 'ok (first frame ready)' : 'accepted (first frame rendering)'
        lines.push(`${stateText} — ${value.title}`)
        lines.push(`viewRef: ${value.viewRef}`)
        if (webServed) lines.push(`open: /acc/view?id=${value.id}`)
        else lines.push('open: unavailable — this profile has no web server')
        lines.push(`source: ${value.sourceRef} (${value.sourceVersion}, ${value.sourceHash.slice(0, 19)}…)`)
        const readings = Object.entries(value.readings ?? {})
          .filter(([, v]) => typeof v === 'number' || typeof v === 'string')
          .slice(0, 8)
          .map(([k, v]) => `${k}=${typeof v === 'number' ? Number(v.toPrecision(6)) : v}`)
        if (readings.length > 0) lines.push(`readings: ${readings.join(', ')}`)
        if (value.warnings.length > 0) lines.push(`warnings: ${value.warnings.join(' | ')}`)
        return [{ type: 'text', text: lines.join('\n') }]
      },
    },
    async execute(args) {
      return lossless(await accShow(args))
    },
  })

  /** Pages and the results API exist only where a web server does. */
  ctx.inject(['webServer'], (webCtx) => {
    registerRoutes(webCtx.webServer)
  })

  function registerRoutes(webServer) {
    webServed = true
    /** The result collection, newest first, with nothing machine-local in it. */
    webServer.register({
      kind: 'prefix',
      path: '/acc/api',
      async resource(request) {
        const url = new URL(request.url)
        const path = url.pathname.replace(/\/+$/, '')
        if (path === '/acc/api/self') {
          // Which build is actually loaded in this process: the route set, a version
          // marker and the digest of the module file on disk. A stale server process
          // either 404s here or reports a module version older than the file.
          return jsonResponse({ ok: true, ...selfReport() })
        }
        if (path === '/acc/api/results') {
          const limit = Math.min(20, Math.max(1, Number.parseInt(url.searchParams.get('limit') ?? '8', 10) || 8))
          const items = order.slice(-limit).reverse().map((id) => publicRecord(results.get(id)))
          return jsonResponse({ ok: true, results: items })
        }
        const match = /^\/acc\/api\/result\/([A-Za-z0-9_-]+)(\/data)?$/.exec(path)
        if (!match) return textError(404, 'NOT_FOUND', 'Unknown acc route.')
        const record = results.get(match[1])
        if (!record) return textError(404, 'RESULT_NOT_FOUND', 'No such result id.')
        if (match[2]) {
          if (!record.payload) return textError(409, 'RESULT_NOT_READY', `Result ${record.id} is ${record.state}.`)
          return jsonResponse(record.payload)
        }
        return jsonResponse({ ok: true, result: publicRecord(record) })
      },
    })

    webServer.register({
      kind: 'prefix',
      path: '/acc/view',
      async resource(request) {
        const url = new URL(request.url)
        const id = url.searchParams.get('id') ?? ''
        if (!/^[A-Za-z0-9_-]+$/.test(id)) return textError(400, 'VIEW_ID_INVALID', 'The view needs ?id=<result>.')
        if (!results.has(id)) return textError(404, 'RESULT_NOT_FOUND', 'No such result id.')
        let html
        try {
          html = readFileSync(VIEWER_FILE, 'utf8')
        } catch {
          return textError(500, 'VIEWER_UNAVAILABLE', 'The viewer asset is missing from the plugin.')
        }
        const body = html.replace('__ACC_RESULT_ID__', id)
        return new Response(body, {
          headers: {
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'no-store',
          },
        })
      },
    })
  }

  ctx.effect(() => {
    const where = webServed ? 'view /acc/view?id=<result>' : 'no web server in this profile, so results carry no openable page'
    log('info', `ready: ${sources.size} authorized source(s); ${where}; python ${existsSync(python) ? 'found' : 'missing'}`)
    return () => {
      for (const child of children) {
        try { child.kill('SIGKILL') } catch { /* already gone */ }
      }
      children.clear()
    }
  })
}
