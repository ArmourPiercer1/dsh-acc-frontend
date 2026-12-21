/**
 * Accelerator frontend host plugin.
 *
 * Tools and HTTP routes are thin transports over `lib/backend.js`. The same
 * service catalog and invocation path serves the legacy `acc_show` tool, the
 * generic `acc_services` / `acc_invoke` tools, the browser UI and its
 * independent viewer page. No route accepts a machine path or caller identity
 * from arguments; source and artifact roots come only from plugin config.
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { AccError, lossless } from './lib/errors.js'
import { MODULE_VERSION, createAccBackend } from './lib/backend.js'

export const name = 'acc-frontend'
/**
 * Only `tools` is required so headless profiles can call acc_show and the
 * service tools. `webServer` is optional via ctx.inject below.
 */
export const inject = ['tools']

const PACKAGE_DIR = dirname(fileURLToPath(import.meta.url))
const PACKAGE_FILE = join(PACKAGE_DIR, 'index.js')
const VIEWER_FILE = join(PACKAGE_DIR, 'viewer', 'index.html')
const MAX_JSON_BODY = 64 * 1024

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}

function errorResponse(status, code, message, hint) {
  return jsonResponse({
    ok: false,
    error: { code, message, ...(hint === undefined ? {} : { hint }) },
  }, status)
}

function writeNodeJson(res, body, status = 200) {
  if (res.writableEnded) return
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  })
  res.end(JSON.stringify(body))
}

/** Read a bounded JSON body from a node:http IncomingMessage (handler routes). */
async function readNodeJson(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_JSON_BODY) throw new AccError('REQUEST_TOO_LARGE', 'The request body exceeds the 64 KiB JSON limit.')
    chunks.push(chunk)
  }
  if (size === 0) throw new AccError('REQUEST_INVALID', 'A JSON request body is required.')
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch {
    throw new AccError('REQUEST_INVALID', 'The request body is not valid JSON.')
  }
}

function moduleIdentity() {
  let bytes = null
  let digest = 'sha256:unavailable'
  let mtime = null
  try {
    const file = readFileSync(PACKAGE_FILE)
    bytes = file.length
    digest = `sha256:${createHash('sha256').update(file).digest('hex')}`
    mtime = statSync(PACKAGE_FILE).mtime.toISOString()
  } catch { /* the loaded module is still identified by its version */ }
  return { bytes, digest, mtime }
}

export function apply(ctx, config = {}) {
  const log = (level, message) => {
    const sink = ctx.logger?.[level] ?? (level === 'error' ? console.error : console.log)
    try { sink.call(ctx.logger ?? console, `[acc-frontend] ${message}`) } catch { /* logging must not fail startup */ }
  }
  let backend
  try {
    backend = createAccBackend(config, { log })
  } catch (error) {
    // Configuration or state-store failure must not take down unrelated tools;
    // the built-in services still need a backend, so this is a startup error.
    log('error', `accelerator backend failed to start: ${error?.code ?? 'INTERNAL_ERROR'}`)
    throw error
  }
  let webServed = false

  const scrubForHttp = (error) => backend.sanitizeError(error)

  /* -------------------------------------------------------------- viewer */

  function viewerHtml(id) {
    let html
    try { html = readFileSync(VIEWER_FILE, 'utf8') } catch {
      throw new AccError('VIEWER_UNAVAILABLE', 'The viewer asset is missing from the plugin.')
    }
    if (!html.includes('__ACC_RESULT_ID__')) throw new AccError('VIEWER_UNAVAILABLE', 'The viewer asset has no result placeholder.')
    return html.replace('__ACC_RESULT_ID__', id)
  }

  /* ------------------------------------------------------------ HTTP API */

  async function readJsonBody(request) {
    if (!request.body) throw new AccError('REQUEST_INVALID', 'A JSON request body is required.')
    const length = Number.parseInt(request.headers.get('content-length') ?? '', 10)
    if (Number.isFinite(length) && length > MAX_JSON_BODY) throw new AccError('REQUEST_TOO_LARGE', 'The request body exceeds the 64 KiB JSON limit.')
    let bytes
    try { bytes = Buffer.from(await request.arrayBuffer()) } catch { throw new AccError('REQUEST_INVALID', 'The request body could not be read.') }
    if (bytes.length > MAX_JSON_BODY) throw new AccError('REQUEST_TOO_LARGE', 'The request body exceeds the 64 KiB JSON limit.')
    try { return JSON.parse(bytes.toString('utf8')) } catch { throw new AccError('REQUEST_INVALID', 'The request body is not valid JSON.') }
  }

  async function handleApi(request, _peer) {
    try {
      const url = new URL(request.url)
      const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname
      const method = (request.method || 'GET').toUpperCase()

      if (path === '/acc/api/self') {
        if (method !== 'GET') return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use GET for /acc/api/self.')
        const identity = moduleIdentity()
        return jsonResponse({
          ok: true,
          ...backend.selfReport({ webServed }),
          moduleBytes: identity.bytes,
          moduleDigest: identity.digest,
          moduleMtime: identity.mtime,
        })
      }

      if (path === '/acc/api/results') {
        if (method !== 'GET') return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use GET for /acc/api/results.')
        const page = backend.listItems({
          limit: url.searchParams.get('limit') ?? undefined,
          offset: url.searchParams.get('offset') ?? undefined,
        })
        return jsonResponse({ ok: true, ...page })
      }

      if (path === '/acc/api/services') {
        if (method !== 'GET') return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use GET for /acc/api/services.')
        const inputRef = url.searchParams.get('inputRef')
        const payload = backend.accServices(inputRef === null || inputRef === '' ? undefined : { inputRef })
        return jsonResponse(payload, payload.ok ? 200 : 400)
      }

      if (path === '/acc/api/invoke') {
        if (method !== 'POST') return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use POST for /acc/api/invoke.')
        let body
        try { body = await readJsonBody(request) } catch (error) {
          const safe = scrubForHttp(error)
          return errorResponse(400, safe.code, safe.message, safe.hint)
        }
        const payload = await backend.accInvoke(body, { origin: 'web' })
        return jsonResponse(payload, 200)
      }

      const assetMatch = /^\/acc\/api\/assets\/(pub-\d+)\/v(\d+)\/(\d+)\/(original|thumb)$/.exec(path)
      if (assetMatch) {
        if (method !== 'GET') return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use GET for figure assets.')
        try {
          const asset = backend.getAsset({
            publication: assetMatch[1],
            version: assetMatch[2],
            index: assetMatch[3],
            variant: assetMatch[4],
          })
          return new Response(asset.bytes, {
            status: 200,
            headers: {
              'content-type': 'image/png',
              'content-length': String(asset.bytes.length),
              'cache-control': 'no-store',
              'x-content-type-options': 'nosniff',
            },
          })
        } catch (error) {
          const safe = scrubForHttp(error)
          const status = safe.code === 'ASSET_MISSING' ? 410 : (['ASSET_NOT_FOUND', 'PUBLICATION_NOT_FOUND'].includes(safe.code) ? 404 : 500)
          return errorResponse(status, safe.code, safe.message, safe.hint)
        }
      }

      const resultMatch = /^\/acc\/api\/result\/([A-Za-z0-9_-]+)(\/data)?$/.exec(path)
      if (resultMatch) {
        if (method !== 'GET') return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use GET for result details and data.')
        const id = resultMatch[1]
        if (resultMatch[2]) {
          try {
            const data = backend.getViewData(id)
            return jsonResponse(data)
          } catch (error) {
            const safe = scrubForHttp(error)
            const status = safe.code === 'RESULT_NOT_FOUND' ? 404 : (safe.code === 'RESULT_NOT_READY' ? 409 : (safe.code === 'NOT_A_NATIVE_VIEW' ? 404 : 500))
            return errorResponse(status, safe.code, safe.message, safe.hint)
          }
        }
        const item = backend.getItem(id)
        if (!item) return errorResponse(404, 'RESULT_NOT_FOUND', 'No such result id.')
        return jsonResponse({ ok: true, result: item })
      }

      return errorResponse(404, 'NOT_FOUND', 'Unknown acc API route.')
    } catch (error) {
      const safe = scrubForHttp(error)
      return errorResponse(500, safe.code, safe.message, safe.hint)
    }
  }

  async function handleViewer(request) {
    try {
      const url = new URL(request.url)
      const id = url.searchParams.get('id') ?? ''
      if (!/^[A-Za-z0-9_-]+$/.test(id)) return errorResponse(400, 'VIEW_ID_INVALID', 'The view needs ?id=<result>, where the id uses letters, digits, dash or underscore.')
      if (!backend.getItem(id)) return errorResponse(404, 'RESULT_NOT_FOUND', 'No such result or figure version.')
      const body = viewerHtml(id)
      return new Response(body, {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
        },
      })
    } catch (error) {
      const safe = scrubForHttp(error)
      const status = safe.code === 'VIEWER_UNAVAILABLE' ? 500 : 500
      return errorResponse(status, safe.code, safe.message, safe.hint)
    }
  }

  function registerRoutes(webServer) {
    webServed = true
    // DSH resource routes answer GET/HEAD only; the browser's renderer apply
    // action posts to /acc/api/invoke, so that exact path is a handler route.
    webServer.register({
      kind: 'exact',
      path: '/acc/api/invoke',
      async handler(req, res, _peer) {
        try {
          if ((req.method || 'GET').toUpperCase() !== 'POST') {
            writeNodeJson(res, { ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Use POST for /acc/api/invoke.' } }, 405)
            return
          }
          let body
          try { body = await readNodeJson(req) } catch (error) {
            const safe = scrubForHttp(error)
            writeNodeJson(res, { ok: false, error: { code: safe.code, message: safe.message, ...(safe.hint ? { hint: safe.hint } : {}) } }, 400)
            return
          }
          const payload = await backend.accInvoke(body, { origin: 'web' })
          writeNodeJson(res, payload, 200)
        } catch (error) {
          const safe = scrubForHttp(error)
          writeNodeJson(res, { ok: false, error: { code: safe.code, message: safe.message, ...(safe.hint ? { hint: safe.hint } : {}) } }, 500)
        }
      },
    })
    webServer.register({
      kind: 'prefix',
      path: '/acc/api',
      async resource(request, peer) { return handleApi(request, peer) },
    })
    webServer.register({
      kind: 'prefix',
      path: '/acc/view',
      async resource(request) { return handleViewer(request) },
    })
  }

  /* ---------------------------------------------------------------- tools */

  ctx.tools.register({
    name: 'acc_show',
    description:
      'Show an authorized accelerator-physics result in the DSH interaction view. '
      + 'Compatibility presets map onto services: warpx_field_slice → field.slice + plot.heatmap, '
      + 'gpt_screen_xy → screen.xy + plot.scatter. '
      + 'It returns a pinned viewRef, logical source version and digest, title, readings and warnings; '
      + 'the human opens the page from the DSH result entry `open` route. '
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
          description: 'Legacy compatibility preset mapped to a registered processor and renderer.',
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
    async execute(args, exec) {
      return lossless(await backend.accShow(args, exec))
    },
  })

  ctx.tools.register({
    name: 'acc_services',
    description:
      'List installed accelerator services (processors for post-processing and renderers for display) with '
      + 'their exact ids, versions, input capabilities, parameter JSON schemas and availability for an input. '
      + 'Pass an inputRef (acc://<root>/sources/<id>/v<version> or acc://results/res-<n>) to see which services '
      + 'apply; installed services that need another input are returned as unavailable with the reason. '
      + 'It never returns handler code.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        inputRef: {
          type: 'string',
          description: 'Optional logical source reference or result reference (acc://results/res-<n>).',
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          ok: { type: 'boolean' },
          state: { type: 'string' },
          inputRef: { type: 'string' },
          services: { type: 'array' },
          error: { type: 'object' },
        },
        required: ['ok', 'state'],
      },
      render: (_args, value) => {
        if (!value.ok) {
          return [{ type: 'text', text: `acc_services failed: ${value.error?.code ?? 'SERVICE_QUERY_FAILED'} — ${value.error?.message ?? ''}`.trim() }]
        }
        const lines = ['acc_services: installed accelerator services']
        if (value.inputRef) lines.push(`input: ${value.inputRef} [${(value.input?.capabilities ?? []).join(', ')}]`)
        const ready = value.services.filter((service) => service.available)
        const blocked = value.services.filter((service) => !service.available)
        if (ready.length) lines.push(`available: ${ready.map((s) => `${s.id}@${s.version}`).join(', ')}`)
        for (const service of value.services) {
          const status = service.available ? 'available' : `unavailable (${service.reason}: ${service.reasonMessage})`
          const params = Object.keys(service.parameters?.properties ?? {})
          lines.push(`- ${service.id}@${service.version} [${service.kind}] ${service.title} — ${status}${params.length ? `; params: ${params.join(', ')}` : ''}`)
        }
        if (blocked.length && ready.length === 0) lines.push('nothing is available for this input yet.')
        return [{ type: 'text', text: lines.join('\n') }]
      },
    },
    async execute(args, exec) {
      return lossless(await backend.accServices(args, exec))
    },
  })

  ctx.tools.register({
    name: 'acc_invoke',
    description:
      'Invoke one installed accelerator service by exact id and version on an authorized inputRef. '
      + 'Processors create a new immutable Result; renderers create a View for an existing Result and apply '
      + 'their parameter schema. Input availability and capabilities are rechecked at call time; a '
      + 'processor without an available renderer keeps its Result and reports that it cannot be previewed. '
      + 'Parameters come from the service descriptor schema; never pass file paths or code.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['serviceId', 'version', 'inputRef'],
      properties: {
        serviceId: { type: 'string', description: 'Exact service id from acc_services, for example plot.scatter.' },
        version: { type: 'string', description: 'Exact semantic version from acc_services, for example 1.0.0.' },
        inputRef: {
          type: 'string',
          description: 'Source reference or result reference accepted by the service.',
        },
        params: { type: 'object', description: 'Parameters matching the service JSON schema. Omit optional fields to use defaults.' },
      },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          ok: { type: 'boolean' },
          state: { type: 'string' },
          kind: { type: 'string' },
          service: { type: 'object' },
          inputRef: { type: 'string' },
          resultRef: { type: 'string' },
          viewRef: { type: 'string' },
          preview: { type: 'string' },
          title: { type: 'string' },
          error: { type: 'object' },
        },
        required: ['ok', 'state'],
      },
      render: (_args, value) => {
        if (!value.ok) {
          return [{ type: 'text', text: `acc_invoke failed: ${value.error?.code ?? 'SERVICE_FAILED'} — ${value.error?.message ?? ''}`.trim() }]
        }
        const lines = [`acc_invoke ${value.kind}: ${value.service?.id}@${value.service?.version} — ${value.title ?? ''}`.trim()]
        if (value.resultRef) lines.push(`resultRef: ${value.resultRef}`)
        if (value.viewRef) lines.push(`viewRef: ${value.viewRef}`)
        if (value.preview === 'unavailable') lines.push('preview: 已生成，当前无法预览（没有可用展示服务）')
        if (value.previewError) lines.push(`previewError: ${value.previewError.code} — ${value.previewError.message}`)
        if (value.warnings?.length) lines.push(`warnings: ${value.warnings.join(' | ')}`)
        return [{ type: 'text', text: lines.join('\n') }]
      },
    },
    async execute(args, exec) {
      return lossless(await backend.accInvoke(args, exec))
    },
  })

  ctx.tools.register({
    name: 'acc_publish',
    description:
      'Publish one generated PNG or an ordered group of PNGs as an immutable, versioned accelerator figure. '
      + 'Pass a requestId, type (image or figure_group), title, and artifactRef (image) or figures + optional '
      + 'layout.columns (figure_group). artifactRef must be an allowed artifact://<root>/<relative path> reference '
      + 'to a PNG under the configured artifact root; it is not a path, URL or caller identity. To revise a '
      + 'publication, pass a new requestId plus publicationRef and expectedVersionRef; content must have the same '
      + 'type. A successful first publish returns stable publicationRef, immutable versionRef and a viewRef. '
      + 'Same workspace, caller and requestId with the same content returns the original result; different '
      + 'content conflicts. PNGs are actually decoded, bounded, stored as controlled originals with generated '
      + 'thumbnails, and committed atomically per group.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['requestId', 'type', 'title'],
      properties: {
        requestId: { type: 'string', description: 'Publisher-chosen idempotency key (letters, digits, . _ : -).' },
        type: { type: 'string', enum: ['image', 'figure_group'], description: 'A single image or an ordered figure group.' },
        title: { type: 'string', description: 'User-facing title of this publication.' },
        artifactRef: { type: 'string', description: 'artifact://<root>/<relative path>.png for a single image.' },
        sourceRefs: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional declared logical source references that link this figure to runs.',
        },
        layout: {
          type: 'object',
          additionalProperties: false,
          properties: {
            columns: { type: 'integer', minimum: 1, maximum: 4, description: 'Grid columns for a figure group. Default 2.' },
          },
          description: 'Layout for a figure group.',
        },
        figures: {
          type: 'array',
          description: 'Ordered figures for a figure_group.',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['title', 'artifactRef'],
            properties: {
              title: { type: 'string' },
              artifactRef: { type: 'string' },
            },
          },
        },
        publicationRef: { type: 'string', description: 'Existing publication reference when revising a figure.' },
        expectedVersionRef: { type: 'string', description: 'Latest version reference the revision is based on.' },
      },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          ok: { type: 'boolean' },
          state: { type: 'string' },
          publicationRef: { type: 'string' },
          versionRef: { type: 'string' },
          viewRef: { type: 'string' },
          title: { type: 'string' },
          figureCount: { type: 'integer' },
          columns: { type: 'integer' },
          version: { type: 'integer' },
          warnings: { type: 'array', items: { type: 'string' } },
          error: { type: 'object' },
        },
        required: ['ok', 'state'],
      },
      render: (_args, value) => {
        if (!value.ok) {
          const lines = [`acc_publish failed: ${value.error?.code ?? 'PUBLISH_FAILED'} — ${value.error?.message ?? ''}`.trim()]
          if (value.error?.hint) lines.push(`hint: ${value.error.hint}`)
          return [{ type: 'text', text: lines.join('\n') }]
        }
        const lines = [`published ${value.type === 'figure_group' ? 'figure group' : 'image'}: ${value.title}`]
        lines.push(`publicationRef: ${value.publicationRef}`)
        lines.push(`versionRef: ${value.versionRef} (v${value.version}${value.deduplicated ? ', idempotent replay' : ''})`)
        lines.push(`viewRef: ${value.viewRef}`)
        lines.push(`figures: ${value.figureCount}${value.type === 'figure_group' ? ` in ${value.columns} column(s)` : ''}`)
        if (value.sourceRefs?.length) lines.push(`sources: ${value.sourceRefs.join(', ')}`)
        if (value.warnings?.length) lines.push(`warnings: ${value.warnings.join(' | ')}`)
        if (webServed) lines.push(`open: /acc/view?id=${value.viewRef.split('/').pop()}`)
        return [{ type: 'text', text: lines.join('\n') }]
      },
    },
    async execute(args, exec) {
      return lossless(await backend.accPublish(args, exec))
    },
  })

  ctx.inject(['webServer'], (webCtx) => {
    registerRoutes(webCtx.webServer)
  })

  ctx.effect(() => {
    const where = webServed ? 'view /acc/view?id=<result>' : 'no web server in this profile, so results carry no openable page'
    log('info', `ready: ${backend.selfReport().services.length} service(s); ${where}; python ${existsSync(backend.config.python) ? 'found' : 'missing'}; store ${backend.store() ? 'ready' : 'unavailable'}`)
    return () => { backend.dispose() }
  })
}

export { createAccBackend } from './lib/backend.js'
export { MODULE_VERSION }
