/**
 * Accelerator result backend: shared service catalog, immutable native results
 * and views, and versioned published figures.
 *
 * The backend is transport-neutral. The host plugin registers tools and HTTP
 * routes over this object; tests construct it directly (and for a second
 * "restart" over the same state directory). Nothing here trusts a path or an
 * identity supplied in arguments: sources and artifact roots come from config,
 * handlers are bound in-process, and errors are scrubbed before leaving.
 */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync,
  statSync, unlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  AccError, asAccError, isJsonSafe, isoNow, lossless, makeScrubber, scrubError,
} from './errors.js'
import {
  BUILTIN_DESCRIPTORS, BUILTIN_PROCESSOR_IDS, BUILTIN_PROVIDER, EMPTY_PARAMS,
  LEGACY_PRESETS, PLANE_ALIASES, PRESET_FOR_SOURCE_KIND, SOURCE_CAPABILITY, UNITS,
  builtinServiceDefinitions, createRenderRunner,
} from './builtins.js'
import { ServiceRegistry } from './service-registry.js'
import { AccStore, sha256Hex } from './store.js'

const LIB_DIR = dirname(fileURLToPath(import.meta.url))
export const PACKAGE_DIR = dirname(LIB_DIR)
export const REPO_ROOT = dirname(PACKAGE_DIR)
export const RENDER_SCRIPT = join(PACKAGE_DIR, 'render', 'render_source.py')
export const IMAGE_TOOL = join(PACKAGE_DIR, 'render', 'image_tool.py')
export const MODULE_VERSION = '2026-12-21.1'
export const FIRST_FRAME_GRACE_MS = 1500
export const IMAGE_TOOL_TIMEOUT_MS = 30_000

export const DEFAULT_LIMITS = Object.freeze({
  maxImageBytes: 16 * 1024 * 1024,
  maxImageSide: 8192,
  maxImagePixels: 33_554_432,
  maxGroupFigures: 16,
  maxGroupBytes: 64 * 1024 * 1024,
  maxSourceRefs: 16,
  maxTitleLength: 200,
  maxFigureTitleLength: 160,
  maxRequestIdLength: 128,
  thumbnailSide: 320,
  maxColumns: 4,
  maxListItemPage: 50,
})

export const ROUTES = [
  '/acc/view',
  '/acc/api/self',
  '/acc/api/results',
  '/acc/api/result/:id',
  '/acc/api/result/:id/data',
  '/acc/api/services',
  '/acc/api/invoke',
  '/acc/api/assets/:publication/v:version/:index/:variant',
]

const SOURCE_KINDS = new Set(Object.keys(PRESET_FOR_SOURCE_KIND))
const PUBLICATION_REF = /^acc:\/\/publications\/(pub-\d+)$/
const VERSION_REF = /^acc:\/\/publications\/(pub-\d+)\/v(\d+)$/
const RESULT_REF = /^acc:\/\/results\/(res-\d+)$/
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex')

/** Digest a file, or a plotfile directory's Header plus its listed data files. */
export function digestSource(absPath) {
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

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function sourceRefOf(alias, source) {
  return `acc://${alias}/sources/${source.id}/v${source.version}`
}

/** Parse a PNG header before handing the bytes to Pillow. */
export function inspectPngHeader(bytes, limits) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 33 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new AccError('ARTIFACT_TYPE_INVALID', 'The artifact is not a PNG image.')
  }
  const length = bytes.readUInt32BE(8)
  const type = bytes.toString('ascii', 12, 16)
  if (length !== 13 || type !== 'IHDR') throw new AccError('IMAGE_DECODE_FAILED', 'The PNG has no valid IHDR chunk.')
  const width = bytes.readUInt32BE(16)
  const height = bytes.readUInt32BE(20)
  if (width <= 0 || height <= 0 || width > limits.maxImageSide || height > limits.maxImageSide || width * height > limits.maxImagePixels) {
    throw new AccError('IMAGE_DIMENSIONS_INVALID', `PNG dimensions ${width}×${height} exceed the allowed ${limits.maxImageSide}px side / ${limits.maxImagePixels} pixel budget.`)
  }
  return { width, height }
}

function clampLimits(config) {
  const limits = { ...DEFAULT_LIMITS }
  const given = isPlainObject(config) ? config : {}
  for (const key of Object.keys(limits)) {
    if (typeof given[key] === 'number' && Number.isFinite(given[key]) && given[key] > 0) limits[key] = Math.floor(given[key])
  }
  limits.thumbnailSide = Math.min(512, Math.max(32, limits.thumbnailSide))
  limits.maxColumns = Math.min(8, Math.max(1, limits.maxColumns))
  limits.maxListItemPage = Math.min(100, Math.max(1, limits.maxListItemPage))
  return limits
}

export function createAccBackend(config = {}, options = {}) {
  const log = options.log ?? (() => {})
  const dataRoot = resolve(REPO_ROOT, config.dataRoot ?? '.')
  const rootAlias = typeof config.rootAlias === 'string' && config.rootAlias ? config.rootAlias : 'demo'
  const bundledPython = join(REPO_ROOT, '.tools', 'envs', 'demo', 'bin', 'python')
  const python = config.python || process.env.DSH_ACC_PYTHON || (existsSync(bundledPython) ? bundledPython : 'python3')
  const stateDir = config.stateDir
    ? (isAbsolute(config.stateDir) ? config.stateDir : resolve(dataRoot, config.stateDir))
    : join(dataRoot, 'runs', 'acc-state')
  const artifactRoot = resolve(dataRoot, config.artifactRoot ?? 'runs/acc-artifacts')
  const artifactAlias = typeof config.artifactAlias === 'string' && config.artifactAlias ? config.artifactAlias : rootAlias
  const limits = clampLimits(config.limits ?? {})
  const scopeId = `${rootAlias}:${dataRoot}`
  const approvedProviders = new Set(['acc.builtin', ...(Array.isArray(config.approvedProviders) ? config.approvedProviders.filter((x) => typeof x === 'string') : [])])

  const scrub = makeScrubber([REPO_ROOT, PACKAGE_DIR, dataRoot, stateDir, artifactRoot, tmpdir()])

  let store = null
  let storeError = null
  try {
    store = new AccStore({ dir: stateDir, log })
  } catch (error) {
    storeError = asAccError(error, 'STORE_UNAVAILABLE', scrub)
    log('error', `state store unavailable: ${storeError.code}`)
  }
  const fallbackCounter = { result: 0, view: 0 }
  const fallbackDisabled = new Set()

  const sources = new Map()
  for (const source of config.sources ?? []) {
    if (!source || typeof source.id !== 'string' || !SOURCE_KINDS.has(source.kind)) continue
    sources.set(source.id, {
      id: source.id,
      kind: source.kind,
      version: String(source.version ?? '1'),
      path: String(source.path ?? ''),
      label: typeof source.label === 'string' ? source.label : source.id,
    })
  }

  const registry = new ServiceRegistry()
  const runner = createRenderRunner({ python, renderScript: RENDER_SCRIPT, log })
  /** Bind one trusted provider's service definitions. */
  function bindProvider(definitions) {
    const disposers = []
    for (const entry of definitions) {
      if (!entry || !entry.descriptor || typeof entry.handler !== 'function') {
        throw new AccError('SERVICE_DESCRIPTOR_INVALID', 'A provider definition needs a descriptor and handler.')
      }
      if (!approvedProviders.has(entry.descriptor.providerId)) {
        throw new AccError('PROVIDER_NOT_APPROVED', `Provider ${entry.descriptor.providerId} is not approved in this plugin configuration.`)
      }
      const key = `${entry.descriptor.id}@${entry.descriptor.version}`
      const configuredDisabled = configuredDisabledKeys.has(key)
      const persistedDisabled = store ? store.disabledServiceKeys().has(key) : fallbackDisabled.has(key)
      const dispose = registry.register(entry.descriptor, entry.handler, { enabled: !(configuredDisabled || persistedDisabled) })
      disposers.push(dispose)
    }
    return () => { for (const dispose of disposers.reverse()) dispose() }
  }
  const configuredDisabledKeys = new Set(Array.isArray(config.services?.disabled) ? config.services.disabled : [])

  // Built-ins are approved by construction; the runtime API is the same one a
  // trusted in-process provider would use.
  bindProvider(builtinServiceDefinitions(runner))
  for (const descriptor of BUILTIN_DESCRIPTORS) {
    if (config.services?.disabled?.includes?.(`${descriptor.id}@${descriptor.version}`)) {
      try { registry.setEnabled(descriptor.id, descriptor.version, false) } catch { /* already absent */ }
    }
  }

  const views = new Map()
  const results = new Map()
  const pendingResultIds = new Set()
  const serviceChildren = new Set()
  let disposed = false

  const now = () => isoNow()
  const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms))

  function requireStore() {
    if (!store) throw storeError ?? new AccError('STORE_UNAVAILABLE', 'The durable state store is not available.')
    return store
  }

  function allocateViewId() {
    if (store) return store.nextViewId()
    fallbackCounter.view += 1
    return `r-${fallbackCounter.view}`
  }
  function allocateResultId() {
    if (store) return store.nextResultId()
    fallbackCounter.result += 1
    return `res-${fallbackCounter.result}`
  }

  function sanitizeError(error, fallbackCode = 'INTERNAL_ERROR') {
    return scrubError(asAccError(error, fallbackCode, scrub), scrub)
  }
  function failObject(error, fallbackCode = 'INTERNAL_ERROR') {
    return { ok: false, state: 'failed', error: sanitizeError(error, fallbackCode) }
  }

  /* ------------------------------------------------------------ sources */

  function resolveSource(sourceRef) {
    const text = typeof sourceRef === 'string' ? sourceRef.trim() : ''
    const match = new RegExp(`^acc://([^/]+)/sources/([^/]+)/v(\\d+)$`).exec(text)
    if (!match) {
      throw new AccError(
        'SOURCE_REF_INVALID',
        'sourceRef must look like acc://<root>/sources/<id>/v<version>; file paths are not accepted.',
        'Use the sourceRef of a configured source, for example acc://demo/sources/warpx-output/v1.',
      )
    }
    const [, alias, id, version] = match
    if (alias !== rootAlias) throw new AccError('SOURCE_NOT_AUTHORIZED', `The source root ${JSON.stringify(alias)} is not configured.`)
    const source = sources.get(id)
    if (!source) throw new AccError('SOURCE_NOT_AUTHORIZED', `The source ${JSON.stringify(id)} is not configured.`)
    if (version !== source.version) {
      throw new AccError('SOURCE_VERSION_UNKNOWN', `The source ${JSON.stringify(id)} is pinned at version v${source.version}, not v${version}.`)
    }
    let real
    try {
      real = realpathSync(resolve(dataRoot, source.path))
    } catch {
      throw new AccError('SOURCE_UNAVAILABLE', `The source ${JSON.stringify(id)} is not present on this machine.`)
    }
    let realRoot
    try { realRoot = realpathSync(dataRoot) } catch { throw new AccError('SOURCE_UNAVAILABLE', 'The authorized data root is unavailable.') }
    if (real !== realRoot && !real.startsWith(realRoot + sep)) {
      throw new AccError('SOURCE_NOT_AUTHORIZED', `The source ${JSON.stringify(id)} resolves outside the authorized root.`)
    }
    return { ...source, absPath: real, ref: sourceRefOf(rootAlias, source) }
  }

  function resolveArtifactRef(artifactRef) {
    if (typeof artifactRef !== 'string' || artifactRef.length === 0 || artifactRef.length > 512) {
      throw new AccError('ARTIFACT_REF_INVALID', 'artifactRef must be an artifact://<root>/<relative image path> reference.')
    }
    const match = /^artifact:\/\/([a-z][a-z0-9_.-]{0,63})\/(.+)$/.exec(artifactRef)
    if (!match) throw new AccError('ARTIFACT_REF_INVALID', 'artifactRef must look like artifact://demo/<relative path>.png; URLs and paths are not accepted.')
    if (match[1] !== artifactAlias) throw new AccError('ARTIFACT_NOT_AUTHORIZED', `Artifact root ${JSON.stringify(match[1])} is not authorized for publishing.`)
    const rel = match[2]
    if (rel.includes('\0') || rel.includes('\\')) throw new AccError('ARTIFACT_REF_INVALID', 'artifactRef contains an unsupported path character.')
    const segments = rel.split('/')
    if (segments.some((part) => part === '' || part === '.' || part === '..')) throw new AccError('ARTIFACT_REF_INVALID', 'artifactRef must use plain relative path segments.')
    const candidate = resolve(artifactRoot, ...segments)
    let realRoot
    try { realRoot = realpathSync(artifactRoot) } catch { throw new AccError('ARTIFACT_UNAVAILABLE', 'The authorized artifact root is unavailable.') }
    if (!(candidate === realRoot || candidate.startsWith(realRoot + sep))) throw new AccError('ARTIFACT_NOT_AUTHORIZED', 'The artifact resolves outside the authorized artifact root.')
    let real
    try { real = realpathSync(candidate) } catch { throw new AccError('ARTIFACT_UNAVAILABLE', `The artifact ${JSON.stringify(artifactRef)} is not present.`) }
    if (!real.startsWith(realRoot + sep)) throw new AccError('ARTIFACT_NOT_AUTHORIZED', 'The artifact resolves outside the authorized artifact root.')
    let stat
    try { stat = statSync(real) } catch { throw new AccError('ARTIFACT_UNAVAILABLE', `The artifact ${JSON.stringify(artifactRef)} is not present.`) }
    if (!stat.isFile()) throw new AccError('ARTIFACT_UNAVAILABLE', `The artifact ${JSON.stringify(artifactRef)} is not a file.`)
    return { ref: `artifact://${artifactAlias}/${segments.join('/')}`, absPath: real, rootReal: realRoot, size: stat.size, segments }
  }

  /* -------------------------------------------------------- input refs */

  function resolveInputRef(inputRef) {
    const text = typeof inputRef === 'string' ? inputRef.trim() : ''
    if (!text) throw new AccError('INPUT_REF_INVALID', 'inputRef must be an acc:// source or result reference.')
    if (/^acc:\/\/[^/]+\/sources\//.test(text)) {
      const source = resolveSource(text)
      const capabilities = SOURCE_CAPABILITY[source.kind] ? [SOURCE_CAPABILITY[source.kind]] : []
      return { ref: source.ref, kind: 'source', source, capabilities, label: source.label }
    }
    const resultMatch = RESULT_REF.exec(text)
    if (resultMatch) {
      const id = resultMatch[1]
      if (pendingResultIds.has(id)) throw new AccError('RESULT_NOT_READY', `Result ${id} is not ready yet.`)
      const result = results.get(id)
      if (!result) throw new AccError('RESULT_NOT_FOUND', `No result ${JSON.stringify(id)} exists in this process.`)
      return { ref: `acc://results/${result.id}`, kind: 'result', result, capabilities: [result.type], label: result.title, resultRef: `acc://results/${result.id}` }
    }
    throw new AccError('INPUT_REF_INVALID', 'inputRef must be an acc://<root>/sources/.../v<version> or acc://results/res-<n> reference.')
  }

  function recheckInputRef(inputRef) {
    try {
      resolveInputRef(inputRef)
    } catch {
      throw new AccError('INPUT_REVOKED', 'The input is no longer authorized or available after the service completed.')
    }
  }

  function snapshotInput(input) {
    if (input.kind === 'source') {
      let sourceHash
      const warnings = []
      try {
        sourceHash = digestSource(input.source.absPath)
      } catch {
        sourceHash = 'sha256:unavailable'
        warnings.push('SOURCE_DIGEST_UNAVAILABLE: the source bytes could not be digested before reading.')
      }
      return {
        sourceRef: input.ref,
        sourceVersion: `v${input.source.version}`,
        sourceHash,
        sourceLabel: input.source.label,
        warnings,
      }
    }
    const result = input.result
    return {
      sourceRef: result.sourceRef,
      sourceVersion: result.sourceVersion,
      sourceHash: result.sourceHash,
      sourceLabel: result.sourceLabel,
      warnings: [],
    }
  }

  /* -------------------------------------------------- results and views */

  function serviceRef(descriptor) { return { id: descriptor.id, version: descriptor.version } }

  function createResultRecord({ id, input, invoked, snapshot, preset }) {
    const output = invoked.output
    const warnings = [...(snapshot.warnings ?? []), ...(output.warnings ?? [])].map((warning) => scrub(String(warning)))
    const record = {
      id,
      resultRef: `acc://results/${id}`,
      type: invoked.service.output,
      title: typeof output.title === 'string' && output.title.trim() ? output.title : invoked.service.title,
      state: 'ok',
      data: output.data,
      readings: isPlainObject(output.readings) ? output.readings : {},
      warnings,
      service: serviceRef(invoked.service),
      params: invoked.params,
      inputRef: input.ref,
      sourceRef: snapshot.sourceRef,
      sourceVersion: snapshot.sourceVersion,
      sourceHash: snapshot.sourceHash,
      sourceLabel: snapshot.sourceLabel,
      createdAt: now(),
      finishedAt: now(),
    }
    if (preset) record.preset = preset
    return record
  }

  function applyRenderToView(view, result, invoked) {
    const rendered = invoked.output
    const payload = rendered.payload
    view.state = 'ok'
    view.title = typeof rendered.title === 'string' && rendered.title.trim() ? rendered.title : result.title
    view.resultRef = result.resultRef
    view.resultType = result.type
    view.sourceRef = result.sourceRef
    view.sourceVersion = result.sourceVersion
    view.sourceHash = result.sourceHash
    view.sourceLabel = result.sourceLabel
    view.dataModel = typeof payload.model === 'string' ? payload.model : ''
    view.readings = isPlainObject(payload.readings) ? payload.readings : (result.readings ?? {})
    view.warnings = [...result.warnings, ...((rendered.warnings ?? []).map((warning) => scrub(String(warning))))]
    view.renderer = serviceRef(invoked.service)
    view.rendererParams = invoked.params
    view.processor = result.service
    view.payload = payload
    view.finishedAt = now()
    view.error = undefined
  }

  function createNativeViewFromRender(result, invoked) {
    const id = allocateViewId()
    const view = {
      id,
      kind: 'native_view',
      state: 'ok',
      viewRef: `acc://views/${id}`,
      createdAt: now(),
      finishedAt: now(),
      title: result.title,
      sourceRef: result.sourceRef,
      sourceVersion: result.sourceVersion,
      sourceHash: result.sourceHash,
      sourceLabel: result.sourceLabel,
      preset: undefined,
      dataModel: '',
      readings: {},
      warnings: [],
      error: undefined,
    }
    applyRenderToView(view, result, invoked)
    delete view.preset
    views.set(id, view)
    return view
  }

  function publicView(view) {
    const out = {
      id: view.id,
      kind: 'native_view',
      state: view.state,
      viewRef: view.viewRef,
      title: view.title,
      sourceRef: view.sourceRef,
      sourceVersion: view.sourceVersion,
      sourceHash: view.sourceHash,
      sourceLabel: view.sourceLabel,
      preset: view.preset,
      dataModel: view.dataModel,
      readings: view.readings,
      warnings: view.warnings,
      error: view.error,
      createdAt: view.createdAt,
      finishedAt: view.finishedAt,
      resultRef: view.resultRef,
      resultType: view.resultType,
      processor: view.processor,
      renderer: view.renderer,
      rendererParams: view.rendererParams,
    }
    return lossless(out)
  }

  function publicResultItem(result) {
    return lossless({
      id: result.id,
      kind: 'result',
      state: result.state,
      title: result.title,
      resultRef: result.resultRef,
      resultType: result.type,
      sourceRef: result.sourceRef,
      sourceVersion: result.sourceVersion,
      sourceHash: result.sourceHash,
      sourceLabel: result.sourceLabel,
      service: result.service,
      readings: result.readings,
      warnings: result.warnings,
      preview: 'unavailable',
      message: '已生成，当前无法预览：没有可用的展示服务。',
      createdAt: result.createdAt,
      finishedAt: result.finishedAt,
    })
  }

  /* -------------------------------------------------------- legacy acc_show */

  function normalizeLegacyArgs(args) {
    const preset = args.preset
    if (!Object.hasOwn(LEGACY_PRESETS, preset ?? '')) {
      throw new AccError('PRESET_NOT_SUPPORTED', `preset must be one of ${Object.keys(LEGACY_PRESETS).join(', ')}.`)
    }
    const source = resolveSource(args.sourceRef)
    if (source.kind !== LEGACY_PRESETS[preset].sourceKind) {
      throw new AccError('PRESET_SOURCE_MISMATCH', `preset ${preset} needs a ${LEGACY_PRESETS[preset].sourceKind} source, but ${source.id} is a ${source.kind} source.`)
    }
    const request = { preset, source, inputRef: source.ref, field: undefined, plane: undefined, position: 0, screenRef: '' }
    const processor = LEGACY_PRESETS[preset].processor
    if (source.kind === 'warpx_plotfile') {
      const field = args.field ?? 'Ez'
      if (typeof field !== 'string' || !/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(field)) {
        throw new AccError('FIELD_INVALID', 'field must be a plain field name such as Ez.')
      }
      const requestedPlane = args.plane ?? 'y'
      const plane = PLANE_ALIASES[requestedPlane]
      if (plane === undefined) throw new AccError('PLANE_INVALID', 'plane must be one of x, y, z (or the plane names xz, xy, yz).')
      let position = 0
      if (args.position !== undefined) {
        if (typeof args.position === 'number') position = args.position
        else if (args.position && typeof args.position === 'object') {
          const unit = args.position.unit ?? 'm'
          if (!Object.hasOwn(UNITS, unit)) throw new AccError('POSITION_INVALID', 'position.unit must be m, mm, or um.')
          const value = args.position.value
          if (typeof value !== 'number' || !Number.isFinite(value)) throw new AccError('POSITION_INVALID', 'position.value must be a finite number.')
          position = value * UNITS[unit]
        } else throw new AccError('POSITION_INVALID', 'position must be a number of metres or { value, unit }.')
      }
      request.field = field
      request.plane = plane
      request.position = position
      request.processorParams = { field, plane, position: { value: position, unit: 'm' } }
    } else {
      const screenRef = args.screenRef ?? ''
      if (screenRef !== '' && screenRef !== 'screen-01') {
        throw new AccError('SCREEN_NOT_FOUND', 'The configured GDF declares one screen, addressed as screen-01.')
      }
      request.screenRef = screenRef
      request.processorParams = { screenRef }
    }
    const presetEntry = LEGACY_PRESETS[preset]
    if (presetEntry.processor.id !== processor.id) throw new AccError('INTERNAL_ERROR', 'Legacy preset mapping is inconsistent.')
    return request
  }

  async function runLegacyJob(record, request, resultId) {
    const presetEntry = LEGACY_PRESETS[request.preset]
    const input = {
      ref: request.inputRef,
      kind: 'source',
      source: request.source,
      capabilities: [SOURCE_CAPABILITY[request.source.kind]],
      label: request.source.label,
    }
    let result = null
    try {
      const snapshot = {
        sourceRef: request.inputRef,
        sourceVersion: `v${request.source.version}`,
        sourceHash: record.sourceHash,
        sourceLabel: record.sourceLabel,
        warnings: record.warnings.slice(),
      }
      pendingResultIds.add(resultId)
      const processed = await registry.invoke(presetEntry.processor.id, presetEntry.processor.version, input, request.processorParams, { origin: 'acc_show' })
      recheckInputRef(request.inputRef)
      result = createResultRecord({ id: resultId, input, invoked: processed, snapshot, preset: request.preset })
      results.set(resultId, result)
      pendingResultIds.delete(resultId)
      const renderInput = { ref: result.resultRef, kind: 'result', result, capabilities: [result.type], label: result.title }
      const rendered = await registry.invoke(presetEntry.renderer.id, presetEntry.renderer.version, renderInput, {}, { origin: 'acc_show' })
      recheckInputRef(request.inputRef)
      applyRenderToView(record, result, rendered)
      record.resultRef = result.resultRef
      record.resultType = result.type
    } catch (error) {
      pendingResultIds.delete(resultId)
      record.state = 'failed'
      record.error = sanitizeError(error, 'RENDER_FAILED')
      record.finishedAt = now()
      record.resultRef = undefined
      record.resultType = undefined
      record.finishedAt = record.finishedAt ?? now()
    }
  }

  async function accShow(args, exec) {
    void exec
    const input = isPlainObject(args) ? args : {}
    const id = allocateViewId()
    const record = {
      id,
      kind: 'native_view',
      viewRef: `acc://views/${id}`,
      state: 'accepted',
      preset: typeof input.preset === 'string' ? input.preset : 'unknown',
      sourceRef: typeof input.sourceRef === 'string' ? input.sourceRef : '',
      sourceVersion: '',
      sourceHash: '',
      sourceLabel: '',
      dataModel: '',
      title: 'acc_show',
      readings: {},
      warnings: [],
      error: undefined,
      createdAt: now(),
      finishedAt: undefined,
      payload: undefined,
    }
    views.set(id, record)
    let request
    try {
      request = normalizeLegacyArgs(input)
    } catch (error) {
      if (!(error instanceof AccError)) throw error
      record.state = 'failed'
      record.error = sanitizeError(error)
      record.finishedAt = record.createdAt
      log('warn', `refused ${record.sourceRef || '(no sourceRef)'}: ${error.code}`)
      return publicView(record)
    }
    record.sourceRef = request.inputRef
    record.sourceVersion = `v${request.source.version}`
    record.sourceLabel = request.source.label
    record.dataModel = LEGACY_PRESETS[request.preset].model
    record.processor = { ...LEGACY_PRESETS[request.preset].processor }
    record.renderer = { ...LEGACY_PRESETS[request.preset].renderer }
    record.title = request.preset === 'warpx_field_slice'
      ? `${request.field} slice, ${request.plane} = ${request.position} m`
      : 'Screen spot'
    try {
      record.sourceHash = digestSource(request.source.absPath)
    } catch {
      record.sourceHash = 'sha256:unavailable'
      record.warnings.push('SOURCE_DIGEST_UNAVAILABLE: the source bytes could not be digested before reading.')
    }
    const resultId = allocateResultId()
    const job = runLegacyJob(record, request, resultId)
    await Promise.race([job, sleep(FIRST_FRAME_GRACE_MS)])
    return publicView(record)
  }

  /* --------------------------------------------------------- service APIs */

  function publicServiceEntry(record, availability, capabilities, reasonUnavailable) {
    return lossless({
      ...registry.describe(record),
      enabled: record.enabled,
      available: availability.available,
      ...(availability.available ? {} : { reason: availability.reason, reasonMessage: availability.message }),
    })
  }

  function accServices(args, exec) {
    void exec
    try {
      const input = isPlainObject(args) ? args : {}
      if (input.inputRef === undefined || input.inputRef === null || input.inputRef === '') {
        const records = [...registry.records.values()].sort((a, b) => a.seq - b.seq)
        const services = records.map((record) => publicServiceEntry(record, registry.availability(record, null)))
        return lossless({ ok: true, state: 'ok', services })
      }
      const resolved = resolveInputRef(input.inputRef)
      const services = registry.list(resolved.capabilities).map((entry) => {
        const record = registry.get(entry.id, entry.version)
        const availability = registry.availability(record, resolved.capabilities)
        return publicServiceEntry(record, availability)
      })
      return lossless({
        ok: true,
        state: 'ok',
        inputRef: resolved.ref,
        input: { kind: resolved.kind, capabilities: resolved.capabilities, label: resolved.label },
        services,
      })
    } catch (error) {
      return failObject(error, 'SERVICE_QUERY_FAILED')
    }
  }

  async function accInvoke(args, exec) {
    void exec
    try {
      if (!isPlainObject(args)) throw new AccError('REQUEST_INVALID', 'acc_invoke expects an object.')
      const { serviceId, version, inputRef, params } = args
      if (typeof serviceId !== 'string' || typeof version !== 'string' || typeof inputRef !== 'string') {
        throw new AccError('REQUEST_INVALID', 'acc_invoke needs string serviceId, version and inputRef.')
      }
      if (params !== undefined && !isPlainObject(params)) throw new AccError('PARAMS_INVALID', 'params must be a JSON object when supplied.')
      const record = registry.require(serviceId, version)
      const input = resolveInputRef(inputRef)
      const snapshot = snapshotInput(input)
      const invoked = await registry.invoke(serviceId, version, input, params ?? {}, { origin: 'acc_invoke' })
      recheckInputRef(inputRef)
      if (record.descriptor.kind === 'processor') {
        const resultId = allocateResultId()
        const result = createResultRecord({ id: resultId, input, invoked, snapshot })
        results.set(resultId, result)
        const output = {
          ok: true,
          state: 'ok',
          kind: 'processor',
          service: { id: invoked.service.id, version: invoked.service.version },
          inputRef: input.ref,
          resultRef: result.resultRef,
          resultId: result.id,
          resultType: result.type,
          title: result.title,
          readings: result.readings,
          warnings: result.warnings,
          preview: 'unavailable',
        }
        const defaultRenderer = record.descriptor.defaultRenderer
        if (defaultRenderer) {
          const rrec = registry.get(defaultRenderer.id, defaultRenderer.version)
          if (rrec && rrec.enabled) {
            const renderInput = { ref: result.resultRef, kind: 'result', result, capabilities: [result.type], label: result.title }
            const availability = registry.availability(rrec, renderInput.capabilities)
            if (availability.available) {
              try {
                const rendered = await registry.invoke(defaultRenderer.id, defaultRenderer.version, renderInput, {}, { origin: 'acc_invoke' })
                recheckInputRef(result.resultRef)
                const view = createNativeViewFromRender(result, rendered)
                output.viewRef = view.viewRef
                output.viewId = view.id
                output.preview = 'available'
                output.title = view.title
                output.readings = view.readings
                output.warnings = view.warnings
                output.renderer = { id: rendered.service.id, version: rendered.service.version }
                delete output.previewError
              } catch (error) {
                output.previewError = sanitizeError(error, 'PREVIEW_FAILED')
                output.preview = 'unavailable'
              }
            } else {
              output.previewError = { code: availability.reason, message: availability.message }
            }
          }
        }
        if (output.preview === 'available') delete output.previewError
        else if (!output.previewError) {
          output.previewError = { code: 'PREVIEW_UNAVAILABLE', message: 'No enabled renderer is available for this result.' }
        }
        return lossless(output)
      }
      if (input.kind !== 'result') throw new AccError('CAPABILITY_MISMATCH', 'A renderer needs a result reference as its input.')
      const view = createNativeViewFromRender(input.result, invoked)
      return lossless({
        ok: true,
        state: 'ok',
        kind: 'renderer',
        service: { id: invoked.service.id, version: invoked.service.version },
        inputRef: input.ref,
        resultRef: input.result.resultRef,
        viewRef: view.viewRef,
        viewId: view.id,
        title: view.title,
        params: invoked.params,
        readings: view.readings,
        warnings: view.warnings,
      })
    } catch (error) {
      return failObject(error, 'SERVICE_FAILED')
    }
  }

  /* ------------------------------------------------------------ publishing */

  function publisherFromExec(exec) {
    // The host's tool invocation does not carry a principal by default. The
    // single-user host scope is therefore the owner; an explicit trusted
    // principal can be passed by a host adapter (never from tool arguments).
    const principal = exec && typeof exec === 'object' ? (exec.principal ?? exec.peer?.principal) : undefined
    if (principal && typeof principal.kind === 'string' && principal.kind) return principal.kind
    return 'owner'
  }

  function parsePublishRequest(args) {
    if (!isPlainObject(args)) throw new AccError('REQUEST_INVALID', 'acc_publish expects an object.')
    const allowed = new Set(['requestId', 'type', 'title', 'artifactRef', 'sourceRefs', 'layout', 'figures', 'publicationRef', 'expectedVersionRef'])
    for (const key of Object.keys(args)) if (!allowed.has(key)) throw new AccError('REQUEST_INVALID', `Unknown acc_publish field ${JSON.stringify(key)}.`)
    const requestId = args.requestId
    if (typeof requestId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(requestId) || requestId.length > limits.maxRequestIdLength) {
      throw new AccError('REQUEST_ID_INVALID', 'requestId must be 1–128 characters from letters, digits, dot, underscore, colon or dash.')
    }
    if (args.type !== 'image' && args.type !== 'figure_group') throw new AccError('PUBLISH_TYPE_INVALID', 'type must be "image" or "figure_group".')
    if (typeof args.title !== 'string' || !args.title.trim() || args.title.length > limits.maxTitleLength) {
      throw new AccError('TITLE_INVALID', `title must be a non-empty string of at most ${limits.maxTitleLength} characters.`)
    }
    let sourceRefs = []
    if (args.sourceRefs !== undefined) {
      if (!Array.isArray(args.sourceRefs) || args.sourceRefs.length > limits.maxSourceRefs || !args.sourceRefs.every((ref) => typeof ref === 'string')) {
        throw new AccError('SOURCE_REFS_INVALID', `sourceRefs must be an array of at most ${limits.maxSourceRefs} logical source references.`)
      }
      sourceRefs = args.sourceRefs.map((ref) => resolveSource(ref).ref)
    }
    let revision = null
    if (args.publicationRef !== undefined || args.expectedVersionRef !== undefined) {
      if (typeof args.publicationRef !== 'string' || typeof args.expectedVersionRef !== 'string') throw new AccError('REVISION_INVALID', 'A revision needs both publicationRef and expectedVersionRef.')
      const pm = PUBLICATION_REF.exec(args.publicationRef.trim())
      const vm = VERSION_REF.exec(args.expectedVersionRef.trim())
      if (!pm || !vm) throw new AccError('REVISION_INVALID', 'publicationRef must be acc://publications/pub-<n> and expectedVersionRef acc://publications/pub-<n>/v<version>.')
      if (pm[1] !== vm[1]) throw new AccError('VERSION_CONFLICT', 'expectedVersionRef does not belong to publicationRef.')
      revision = { publicationRef: args.publicationRef.trim(), expectedVersionRef: args.expectedVersionRef.trim(), id: pm[1], expectedVersion: Number.parseInt(vm[2], 10) }
    }
    if (args.type === 'image') {
      if (args.figures !== undefined) throw new AccError('REQUEST_INVALID', 'An image publication takes artifactRef, not figures.')
      if (args.layout !== undefined) throw new AccError('LAYOUT_INVALID', 'A single image publication does not take a layout.')
      if (typeof args.artifactRef !== 'string') throw new AccError('ARTIFACT_REF_INVALID', 'An image publication requires artifactRef.')
      return {
        requestId, type: 'image', title: args.title.trim(), sourceRefs, revision,
        figures: [{ title: null, artifactRef: args.artifactRef }], columns: 1,
      }
    }
    if (args.artifactRef !== undefined) throw new AccError('REQUEST_INVALID', 'A figure group takes figures, not artifactRef.')
    if (!Array.isArray(args.figures) || args.figures.length === 0) throw new AccError('FIGURE_GROUP_EMPTY', 'A figure group needs at least one figure.')
    if (args.figures.length > limits.maxGroupFigures) throw new AccError('LIMIT_EXCEEDED', `A figure group may contain at most ${limits.maxGroupFigures} figures.`)
    const figures = args.figures.map((item, index) => {
      if (!isPlainObject(item)) throw new AccError('FIGURE_INVALID', `figures[${index}] must be an object.`)
      for (const key of Object.keys(item)) if (!['title', 'artifactRef'].includes(key)) throw new AccError('FIGURE_INVALID', `figures[${index}] has unknown field ${JSON.stringify(key)}.`)
      if (typeof item.title !== 'string' || !item.title.trim() || item.title.length > limits.maxFigureTitleLength) throw new AccError('FIGURE_INVALID', `figures[${index}].title must be a non-empty string of at most ${limits.maxFigureTitleLength} characters.`)
      if (typeof item.artifactRef !== 'string') throw new AccError('ARTIFACT_REF_INVALID', `figures[${index}].artifactRef is required.`)
      return { title: item.title.trim(), artifactRef: item.artifactRef }
    })
    let columns = 2
    if (args.layout !== undefined) {
      if (!isPlainObject(args.layout)) throw new AccError('LAYOUT_INVALID', 'layout must be an object with an optional columns field.')
      for (const key of Object.keys(args.layout)) if (key !== 'columns') throw new AccError('LAYOUT_INVALID', `layout has unknown field ${JSON.stringify(key)}.`)
      if (args.layout.columns !== undefined) {
        if (!Number.isInteger(args.layout.columns) || args.layout.columns < 1 || args.layout.columns > limits.maxColumns) throw new AccError('COLUMNS_INVALID', `layout.columns must be an integer from 1 to ${limits.maxColumns}.`)
        columns = args.layout.columns
      }
    }
    return { requestId, type: 'figure_group', title: args.title.trim(), sourceRefs, revision, figures, columns }
  }

  function readArtifact(req) {
    const resolved = resolveArtifactRef(req)
    if (resolved.size > limits.maxImageBytes) {
      throw new AccError('IMAGE_TOO_LARGE', `An image may be at most ${limits.maxImageBytes} bytes.`)
    }
    let bytes
    try { bytes = readFileSync(resolved.absPath) } catch { throw new AccError('ARTIFACT_UNAVAILABLE', 'The artifact could not be read.') }
    if (bytes.length > limits.maxImageBytes) throw new AccError('IMAGE_TOO_LARGE', `An image may be at most ${limits.maxImageBytes} bytes.`)
    const header = inspectPngHeader(bytes, limits)
    return { ...resolved, bytes, sha256: sha256Hex(bytes), width: header.width, height: header.height }
  }

  function publishFingerprint(parsed, artifacts) {
    return sha256Hex(Buffer.from(JSON.stringify({
      v: 1,
      type: parsed.type,
      title: parsed.title,
      layout: parsed.type === 'figure_group' ? { columns: parsed.columns } : null,
      figures: artifacts.map((item, index) => ({ title: parsed.figures[index].title, sha256: item.sha256 })),
      sourceRefs: parsed.sourceRefs,
      publicationRef: parsed.revision ? parsed.revision.publicationRef : null,
      expectedVersionRef: parsed.revision ? parsed.revision.expectedVersionRef : null,
    })))
  }

  function publishSuccess(pub, version, extra = {}) {
    return lossless({
      ok: true,
      state: 'ok',
      publicationRef: pub.ref,
      versionRef: version.versionRef,
      viewRef: version.viewRef,
      version: version.version,
      latestVersion: pub.versions.length,
      type: version.type,
      title: version.title,
      figureCount: version.figures.length,
      columns: version.type === 'figure_group' ? version.layout.columns : 1,
      warnings: version.warnings,
      sourceRefs: version.sourceRefs,
      createdAt: version.createdAt,
      ...extra,
    })
  }

  function runImageTool(inputPath, thumbOut) {
    return new Promise((resolveTool) => {
      if (disposed) {
        resolveTool({ ok: false, error: { code: 'IMAGE_TOOL_UNAVAILABLE', message: 'The plugin is shutting down.' } })
        return
      }
      let child
      try {
        child = spawn(python, [IMAGE_TOOL, '--path', inputPath, '--out', thumbOut, '--max', String(limits.thumbnailSide)], {
          env: { ...process.env, PYTHONNOUSERSITE: '1', DISPLAY: '' },
          stdio: ['ignore', 'pipe', 'pipe'],
        })
      } catch (error) {
        resolveTool({ ok: false, error: { code: 'IMAGE_TOOL_UNAVAILABLE', message: `The image validator could not start: ${error.message}` } })
        return
      }
      serviceChildren.add(child)
      let stdout = ''
      let stderr = ''
      child.stdout?.setEncoding('utf8')
      child.stderr?.setEncoding('utf8')
      child.stdout?.on('data', (chunk) => { stdout = (stdout + chunk).slice(-8000) })
      child.stderr?.on('data', (chunk) => { stderr = (stderr + chunk).slice(-2000) })
      let settled = false
      const finish = (payload) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        serviceChildren.delete(child)
        resolveTool(payload)
      }
      const timer = setTimeout(() => {
        try { child.kill('SIGKILL') } catch { /* already gone */ }
        finish({ ok: false, error: { code: 'IMAGE_TOOL_TIMEOUT', message: 'The image validator exceeded its time budget.' } })
      }, IMAGE_TOOL_TIMEOUT_MS)
      child.on('error', (error) => finish({ ok: false, error: { code: 'IMAGE_TOOL_UNAVAILABLE', message: `The image validator could not start: ${error.message}` } }))
      child.on('close', (code) => {
        if (settled) return
        let payload
        try { payload = JSON.parse(stdout) } catch {
          finish({ ok: false, error: { code: 'IMAGE_DECODE_FAILED', message: `The image validator exited with code ${code}. ${stderr}`.trim() } })
          return
        }
        finish(payload)
      })
    })
  }

  function fileFingerprintStillAuthorized(artifacts) {
    for (const artifact of artifacts) {
      try {
        resolveArtifactRef(artifact.ref)
      } catch (error) {
        throw new AccError('ARTIFACT_NOT_AUTHORIZED', 'An artifact reference is no longer authorized before commit.')
      }
    }
  }

  async function accPublish(args, exec) {
    let stageDir = null
    try {
      const storeApi = requireStore()
      const parsed = parsePublishRequest(args)
      const publisherId = publisherFromExec(exec)
      const withFigureContext = (error, index) => {
        if (parsed.type !== 'figure_group') return error
        const safe = sanitizeError(error, 'FIGURE_INVALID')
        const title = parsed.figures[index]?.title
        return new AccError(safe.code, `图 ${index + 1}${title ? `「${scrub(title)}」` : ''}: ${safe.message}`, safe.hint)
      }
      const artifacts = parsed.figures.map((figure, index) => {
        try { return readArtifact(figure.artifactRef) } catch (error) { throw withFigureContext(error, index) }
      })
      const fingerprint = publishFingerprint(parsed, artifacts)
      const existing = storeApi.requestRecord(parsed.requestId, publisherId)
      if (existing) {
        if (existing.version.requestFingerprint !== fingerprint) {
          throw new AccError('REQUEST_CONFLICT', `requestId ${JSON.stringify(parsed.requestId)} was already used for different content.`)
        }
        return publishSuccess(existing.publication, existing.version, { deduplicated: true })
      }
      let publication = null
      let nextVersion
      if (parsed.revision) {
        const found = storeApi.publication(parsed.revision.id)
        if (!found) throw new AccError('PUBLICATION_NOT_FOUND', `Publication ${parsed.revision.publicationRef} does not exist.`)
        if (found.type !== parsed.type) throw new AccError('REVISION_TYPE_MISMATCH', 'A revision must keep the publication type.')
        const latest = found.versions[found.versions.length - 1]
        if (!latest || latest.versionRef !== parsed.revision.expectedVersionRef) {
          throw new AccError('VERSION_CONFLICT', `expectedVersionRef does not match the latest version ${latest?.versionRef ?? '(none)'}.`)
        }
        publication = JSON.parse(JSON.stringify(found))
        nextVersion = latest.version + 1
      } else {
        const publicationId = `pub-${storeApi.nextPublicationNumber()}`
        publication = {
          id: publicationId,
          ref: `acc://publications/${publicationId}`,
          type: parsed.type,
          publisherId,
          createdAt: now(),
          versions: [],
        }
        nextVersion = 1
      }
      stageDir = mkdtempSync(join(tmpdir(), 'dsh-acc-pub-'))
      const storedFigures = []
      const blobs = []
      let totalBytes = 0
      for (let index = 0; index < artifacts.length; index += 1) {
        const artifact = artifacts[index]
        totalBytes += artifact.bytes.length
        if (totalBytes > limits.maxGroupBytes) throw new AccError('LIMIT_EXCEEDED', `The publication's original images exceed the ${limits.maxGroupBytes} byte total budget.`)
        const sourcePath = join(stageDir, `in-${index}.png`)
        const thumbPath = join(stageDir, `thumb-${index}.png`)
        writeFileSync(sourcePath, artifact.bytes, { mode: 0o600 })
        let inspected
        let thumbBytes
        try {
          inspected = await runImageTool(sourcePath, thumbPath)
          if (!inspected || inspected.ok !== true) {
            const err = inspected?.error ?? {}
            throw new AccError(err.code ?? 'IMAGE_DECODE_FAILED', err.message ?? 'The image could not be decoded.')
          }
          if (inspected.width !== artifact.width || inspected.height !== artifact.height) {
            throw new AccError('IMAGE_DECODE_FAILED', 'The decoded PNG dimensions do not match its header.')
          }
          try { thumbBytes = readFileSync(thumbPath) } catch { throw new AccError('IMAGE_DECODE_FAILED', 'The thumbnail was not produced.') }
          if (thumbBytes.length > limits.maxImageBytes) throw new AccError('LIMIT_EXCEEDED', 'A generated thumbnail exceeds the image byte budget.')
        } catch (error) {
          throw withFigureContext(error, index)
        }
        const thumbSha = sha256Hex(thumbBytes)
        blobs.push({ sha256: artifact.sha256, bytes: artifact.bytes })
        blobs.push({ sha256: thumbSha, bytes: thumbBytes })
        storedFigures.push({
          index,
          title: parsed.figures[index].title,
          sha256: artifact.sha256,
          thumbSha256: thumbSha,
          bytes: artifact.bytes.length,
          thumbBytes: thumbBytes.length,
          width: artifact.width,
          height: artifact.height,
          thumbWidth: inspected.thumbnail?.width ?? inspected.width,
          thumbHeight: inspected.thumbnail?.height ?? inspected.height,
          artifactRef: artifact.ref,
        })
      }
      fileFingerprintStillAuthorized(artifacts)
      // Re-check optional source references too: a revocation while images were
      // validating must prevent the atomic commit.
      for (const ref of parsed.sourceRefs) {
        try { resolveSource(ref) } catch { throw new AccError('SOURCE_NOT_AUTHORIZED', 'A declared source is no longer authorized before commit.') }
      }
      const versionId = `${publication.id}-v${nextVersion}`
      const warnings = []
      if (parsed.sourceRefs.length === 0) warnings.push('未关联运行：发布请求没有提供 sourceRefs，本版本未与仿真运行绑定。')
      else warnings.push('来源为发布者声明的逻辑引用；原图内容由宿主存储固定，不表示已重新计算。')
      const version = {
        version: nextVersion,
        versionRef: `acc://publications/${publication.id}/v${nextVersion}`,
        viewId: versionId,
        viewRef: `acc://views/${versionId}`,
        type: parsed.type,
        title: parsed.title,
        layout: parsed.type === 'figure_group' ? { columns: parsed.columns } : null,
        figures: storedFigures,
        sourceRefs: parsed.sourceRefs,
        warnings,
        requestId: parsed.requestId,
        requestFingerprint: fingerprint,
        publisherId,
        createdAt: now(),
      }
      publication.versions.push(version)
      const nextPublications = publication.versions.length === 1
        ? [...storeApi.catalog.publications, publication]
        : storeApi.catalog.publications.map((item) => (item.id === publication.id ? publication : item))
      storeApi.commitCatalog(nextPublications, blobs)
      return publishSuccess(publication, version)
    } catch (error) {
      return failObject(error, 'PUBLISH_FAILED')
    } finally {
      if (stageDir) { try { rmSync(stageDir, { recursive: true, force: true }) } catch { /* best effort */ } }
    }
  }

  /* ----------------------------------------------------------- list/read */

  function figureAssetUrl(pubId, version, index, variant) {
    return `/acc/api/assets/${encodeURIComponent(pubId)}/v${version}/${index}/${variant}`
  }

  function figureAssetsPresent(version) {
    if (!store) return false
    return version.figures.every((figure) => store.hasBlob(figure.sha256) && store.hasBlob(figure.thumbSha256))
  }

  function publicFigureVersion(pub, version) {
    const ready = figureAssetsPresent(version)
    const figures = version.figures.map((figure) => ({
      index: figure.index,
      title: figure.title,
      width: figure.width,
      height: figure.height,
      thumbWidth: figure.thumbWidth,
      thumbHeight: figure.thumbHeight,
      thumbnailUrl: figureAssetUrl(pub.id, version.version, figure.index, 'thumb'),
      originalUrl: figureAssetUrl(pub.id, version.version, figure.index, 'original'),
      bytes: figure.bytes,
      sha256: figure.sha256,
      artifactRef: figure.artifactRef,
    }))
    const kind = version.type === 'image' ? 'image' : 'figure_group'
    return lossless({
      id: version.viewId,
      kind,
      type: version.type,
      state: ready ? 'ok' : 'unavailable',
      viewRef: version.viewRef,
      versionRef: version.versionRef,
      publicationRef: pub.ref,
      title: version.title,
      version: version.version,
      latestVersion: pub.versions.length,
      isLatest: version.version === pub.versions.length,
      createdAt: version.createdAt,
      finishedAt: version.createdAt,
      figureCount: figures.length,
      columns: version.type === 'figure_group' ? version.layout.columns : 1,
      figures,
      thumbnailUrl: figures[0]?.thumbnailUrl,
      originalUrl: figures[0]?.originalUrl,
      sourceRefs: version.sourceRefs,
      warnings: version.warnings,
      publisherId: version.publisherId,
      preview: kind === 'image' ? 'image' : 'figure_group',
      ...(ready ? {} : { error: { code: 'ASSET_MISSING', message: '原图或缩略图在受控存储中缺失，不能预览该版本。' } }),
    })
  }

  function sortedFigureVersions() {
    if (!store) return []
    const out = []
    for (const pub of store.catalog.publications) for (const ver of pub.versions ?? []) out.push({ pub, ver })
    return out
  }

  function standaloneResults() {
    const referenced = new Set()
    for (const view of views.values()) if (view.resultRef) referenced.add(view.resultRef.replace(/^acc:\/\/results\//, ''))
    return [...results.values()].filter((result) => !referenced.has(result.id))
  }

  function allItems() {
    const out = []
    for (const view of views.values()) out.push(publicView(view))
    for (const result of standaloneResults()) out.push(publicResultItem(result))
    for (const { pub, ver } of sortedFigureVersions()) out.push(publicFigureVersion(pub, ver))
    const time = (item) => Date.parse(item.createdAt) || 0
    const tie = (item) => {
      if (item.kind === 'native_view') return 3e12 + Number.parseInt(String(item.id).replace(/\D/g, ''), 10)
      if (item.kind === 'result') return 2e12 + Number.parseInt(String(item.id).replace(/\D/g, ''), 10)
      const m = /-v(\d+)/.exec(item.id)
      const p = /pub-(\d+)/.exec(item.id)
      return 1e12 + (Number.parseInt(p?.[1] ?? '0', 10) * 1000) + Number.parseInt(m?.[1] ?? '0', 10)
    }
    out.sort((a, b) => (time(b) - time(a)) || (tie(b) - tie(a)))
    return out
  }

  function listItems(options = {}) {
    const rawLimit = Number.parseInt(options.limit, 10)
    const rawOffset = Number.parseInt(options.offset, 10)
    const limit = Number.isFinite(rawLimit) ? Math.min(limits.maxListItemPage, Math.max(1, rawLimit)) : 8
    const offset = Number.isFinite(rawOffset) && rawOffset > 0 ? rawOffset : 0
    const items = allItems()
    const page = items.slice(offset, offset + limit)
    return lossless({
      total: items.length,
      offset,
      limit,
      results: page,
      nextOffset: offset + limit < items.length ? offset + limit : null,
    })
  }

  function getItem(id) {
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,120}$/.test(id)) return null
    if (views.has(id)) return publicView(views.get(id))
    if (results.has(id)) return publicResultItem(results.get(id))
    if (store) {
      const found = store.viewIdToVersion(id)
      if (found) return publicFigureVersion(found.publication, found.version)
    }
    return null
  }

  function getViewData(id) {
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,120}$/.test(id)) throw new AccError('RESULT_NOT_FOUND', 'No such result id.')
    if (views.has(id)) {
      const view = views.get(id)
      if (view.state !== 'ok' || !view.payload) throw new AccError('RESULT_NOT_READY', `Result ${id} is ${view.state}.`)
      return view.payload
    }
    if (pendingResultIds.has(id)) throw new AccError('RESULT_NOT_READY', `Result ${id} is accepted.`)
    if (results.has(id)) return results.get(id).data
    if (store && store.viewIdToVersion(id)) throw new AccError('NOT_A_NATIVE_VIEW', 'Published figures are served from their PNG assets.')
    throw new AccError('RESULT_NOT_FOUND', 'No such result id.')
  }

  function getAsset({ publication, version, index, variant }) {
    const storeApi = requireStore()
    if (!/^pub-\d+$/.test(publication) || !/^\d+$/.test(String(version)) || !/^\d+$/.test(String(index)) || !['original', 'thumb'].includes(variant)) {
      throw new AccError('ASSET_NOT_FOUND', 'No such asset.')
    }
    const pub = storeApi.publication(publication)
    if (!pub) throw new AccError('ASSET_NOT_FOUND', 'No such publication.')
    const ver = pub.versions.find((item) => item.version === Number.parseInt(version, 10))
    if (!ver) throw new AccError('ASSET_NOT_FOUND', 'No such publication version.')
    const fig = ver.figures[Number.parseInt(index, 10)]
    if (!fig) throw new AccError('ASSET_NOT_FOUND', 'No such figure in this version.')
    const sha = variant === 'thumb' ? fig.thumbSha256 : fig.sha256
    const bytes = storeApi.readBlob(sha)
    if (!bytes) throw new AccError('ASSET_MISSING', 'The stored image content is missing.')
    return { bytes, sha256: sha, contentType: 'image/png' }
  }

  function selfReport({ webServed = false } = {}) {
    return {
      module: 'acc-frontend',
      version: MODULE_VERSION,
      routes: ROUTES,
      webServed,
      hasLosslessGuard: true,
      storeAvailable: !!store,
      services: registry.list(null).map((entry) => ({ id: entry.id, version: entry.version, providerId: entry.providerId, kind: entry.kind, enabled: entry.enabled })),
      limits: { ...limits },
      scope: scopeId.replace(dataRoot, '<data>'),
    }
  }

  const backend = {
    config: { dataRoot, rootAlias, python, stateDir, artifactRoot, artifactAlias, scopeId, limits },
    registry,
    store: () => store,
    accShow,
    accServices,
    accInvoke,
    accPublish,
    listItems,
    getItem,
    getViewData,
    getAsset,
    selfReport,
    resolveArtifactRef,
    resolveInputRef,
    resolveSource,
    sanitizeError,
    failObject,
    /** Trusted in-process provider registration used by tests/extensions. */
    registerProvider(providerId, definitions) {
      if (typeof providerId !== 'string' || !providerId) throw new AccError('PROVIDER_NOT_APPROVED', 'providerId is required.')
      if (!approvedProviders.has(providerId)) throw new AccError('PROVIDER_NOT_APPROVED', `Provider ${providerId} is not approved.`)
      return bindProvider(definitions.map((entry) => ({ ...entry, descriptor: { ...entry.descriptor, providerId } })))
    },
    /** Persist an explicit enable/disable decision for one exact service. */
    setServiceEnabled(id, version, enabled) {
      const record = registry.get(id, version)
      if (!record) throw new AccError('SERVICE_NOT_FOUND', `Service ${id}@${version} is not registered.`)
      if (!store) {
        if (enabled) fallbackDisabled.delete(`${id}@${version}`)
        else fallbackDisabled.add(`${id}@${version}`)
      } else store.setServiceEnabled(id, version, enabled)
      registry.setEnabled(id, version, enabled)
      return !!enabled
    },
    dispose() {
      if (disposed) return
      disposed = true
      runner.dispose()
      for (const child of serviceChildren) { try { child.kill('SIGKILL') } catch { /* already gone */ } }
      serviceChildren.clear()
      registry.dispose()
    },
  }
  return backend
}
