/**
 * Built-in accelerator services.
 *
 * The two legacy presets map to one processor + one default renderer each.
 * Descriptors are data; handlers are bound here by the host-side plugin only.
 */
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { AccError } from './errors.js'

export const BUILTIN_PROVIDER = 'acc.builtin'
export const RENDER_TIMEOUT_MS = 120_000
export const UNITS = { m: 1, mm: 1e-3, um: 1e-6 }
/** The design examples name the plane by its two axes; both spellings are accepted. */
export const PLANE_ALIASES = { xz: 'y', xy: 'z', yz: 'x', x: 'x', y: 'y', z: 'z' }

export const LEGACY_PRESETS = {
  warpx_field_slice: {
    sourceKind: 'warpx_plotfile',
    model: 'grid',
    processor: { id: 'field.slice', version: '1.0.0' },
    renderer: { id: 'plot.heatmap', version: '1.0.0' },
  },
  gpt_screen_xy: {
    sourceKind: 'gpt_gdf',
    model: 'points',
    processor: { id: 'screen.xy', version: '1.0.0' },
    renderer: { id: 'plot.scatter', version: '1.0.0' },
  },
}
export const PRESET_FOR_SOURCE_KIND = { warpx_plotfile: 'warpx_field_slice', gpt_gdf: 'gpt_screen_xy' }
export const SOURCE_CAPABILITY = { warpx_plotfile: 'field.grid', gpt_gdf: 'screen.records' }
export const BUILTIN_PROCESSOR_IDS = ['field.slice', 'screen.xy']

export const FIELD_SLICE_PARAMS = {
  type: 'object',
  additionalProperties: false,
  properties: {
    field: {
      type: 'string',
      title: '场分量',
      description: 'WarpX plotfile 中的场分量名，例如 Ez。',
      default: 'Ez',
      pattern: '^[A-Za-z][A-Za-z0-9_]{0,31}$',
    },
    plane: {
      type: 'string',
      title: '切面',
      description: '常值坐标轴 x/y/z，或面名 xz（=y 面）、xy（=z 面）、yz（=x 面）。',
      enum: ['x', 'y', 'z', 'xz', 'xy', 'yz'],
      default: 'y',
    },
    position: {
      type: 'object',
      title: '平面位置',
      additionalProperties: false,
      properties: {
        value: { type: 'number', title: '位置', default: 0 },
        unit: { type: 'string', title: '单位', enum: ['m', 'mm', 'um'], default: 'm' },
      },
      required: ['value'],
      default: { value: 0, unit: 'm' },
    },
  },
}

export const SCREEN_XY_PARAMS = {
  type: 'object',
  additionalProperties: false,
  properties: {
    screenRef: {
      type: 'string',
      title: '屏引用',
      description: 'GDF 中的屏地址；当前样例只有一个屏 screen-01，空串等价于默认屏。',
      enum: ['', 'screen-01'],
      default: '',
    },
  },
}

export const EMPTY_PARAMS = { type: 'object', additionalProperties: false, properties: {} }

export const SCATTER_PARAMS = {
  type: 'object',
  additionalProperties: false,
  properties: {
    pointSize: {
      type: 'number',
      title: '点径 (px)',
      description: '散点边长，1–12 px。',
      minimum: 1,
      maximum: 12,
      default: 2,
    },
  },
}

const DESCRIPTORS = [
  {
    id: 'field.slice',
    version: '1.0.0',
    providerId: BUILTIN_PROVIDER,
    kind: 'processor',
    title: '场切片',
    category: '场与网格',
    description: '在 WarpX/AMReX plotfile 的常值坐标面上取一个场分量，给出带物理范围的二维网格。',
    accepts: ['field.grid'],
    output: 'grid',
    parameters: FIELD_SLICE_PARAMS,
    defaultRenderer: { id: 'plot.heatmap', version: '1.0.0' },
  },
  {
    id: 'screen.xy',
    version: '1.0.0',
    providerId: BUILTIN_PROVIDER,
    kind: 'processor',
    title: '屏截面束斑',
    category: '粒子与屏',
    description: '用 easygdf 读取 GPT GDF 的 screen 组，返回带坐标范围的穿屏横截面点集。',
    accepts: ['screen.records'],
    output: 'points',
    parameters: SCREEN_XY_PARAMS,
    defaultRenderer: { id: 'plot.scatter', version: '1.0.0' },
  },
  {
    id: 'plot.heatmap',
    version: '1.0.0',
    providerId: BUILTIN_PROVIDER,
    kind: 'renderer',
    title: '场切片热力图',
    category: '二维展示',
    description: '把二维场网格绘成带坐标轴、色标与悬停读数的热力图。',
    accepts: ['grid'],
    output: 'view',
    parameters: EMPTY_PARAMS,
  },
  {
    id: 'plot.scatter',
    version: '1.0.0',
    providerId: BUILTIN_PROVIDER,
    kind: 'renderer',
    title: '散点图',
    category: '二维展示',
    description: '把带坐标的点集绘成等比例散点图。',
    accepts: ['points'],
    output: 'view',
    parameters: SCATTER_PARAMS,
  },
]

/** Create the built-in renderer subprocess runner for one backend instance. */
export function createRenderRunner({ python, renderScript, log = () => {} }) {
  const children = new Set()
  let disposed = false

  function runRender(source, params) {
    return new Promise((resolve) => {
      if (disposed) {
        resolve({ ok: false, error: { code: 'RENDERER_UNAVAILABLE', message: 'The plugin is shutting down.' } })
        return
      }
      const out = join(tmpdir(), `dsh-acc-${process.pid}-${randomUUID()}.json`)
      const kind = source.kind
      let args
      try {
        if (kind === 'warpx_plotfile') {
          const axis = PLANE_ALIASES[params.plane] ?? params.plane
          const position = Number(params.position?.value ?? 0) * (UNITS[params.position?.unit ?? 'm'] ?? 1)
          args = [renderScript, '--kind', kind, '--path', source.absPath, '--out', out, '--field', params.field, '--plane', axis, '--position', String(position)]
        } else if (kind === 'gpt_gdf') {
          args = [renderScript, '--kind', kind, '--path', source.absPath, '--out', out, '--screen', params.screenRef ?? '']
        } else {
          resolve({ ok: false, error: { code: 'READER_UNAVAILABLE', message: `No renderer is installed for source kind ${kind}.` } })
          return
        }
      } catch (error) {
        resolve({ ok: false, error: { code: 'READER_FAILED', message: error instanceof Error ? error.message : String(error) } })
        return
      }

      let child
      try {
        child = spawn(python, args, {
          env: { ...process.env, DISPLAY: '', PYTHONNOUSERSITE: '1' },
          stdio: ['ignore', 'pipe', 'pipe'],
        })
      } catch (error) {
        resolve({ ok: false, error: { code: 'RENDERER_UNAVAILABLE', message: `The renderer could not start: ${error.message}` } })
        return
      }
      children.add(child)
      let stderr = ''
      child.stderr?.setEncoding('utf8')
      child.stderr?.on('data', (chunk) => { stderr = (stderr + chunk).slice(-4000) })
      const finish = (payload) => {
        children.delete(child)
        try { unlinkSync(out) } catch { /* not written or already gone */ }
        resolve(payload)
      }
      let timedOut = false
      const timer = setTimeout(() => {
        timedOut = true
        try { child.kill('SIGKILL') } catch { /* already gone */ }
        finish({ ok: false, error: { code: 'RENDER_TIMEOUT', message: 'The renderer exceeded its time budget.' } })
      }, RENDER_TIMEOUT_MS)
      child.on('error', (error) => {
        clearTimeout(timer)
        finish({ ok: false, error: { code: 'RENDERER_UNAVAILABLE', message: `The renderer could not start: ${error.message}` } })
      })
      child.on('close', (code) => {
        clearTimeout(timer)
        if (timedOut) return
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
        finish(payload)
      })
    })
  }

  return {
    runRender,
    dispose() {
      disposed = true
      for (const child of children) {
        try { child.kill('SIGKILL') } catch { /* already gone */ }
      }
      children.clear()
    },
    log,
  }
}

export function warningsForPayload(sourceKind, payload) {
  const warnings = []
  if (payload?.model === 'grid' && payload.plane) {
    const delta = Math.abs(payload.plane.value - payload.plane.requested)
    if (delta > 1e-12) {
      const g = (v) => Number(v.toPrecision(4))
      warnings.push(
        `PLANE_SNAPPED: the requested ${payload.plane.axis} = ${g(payload.plane.requested)} m became the nearest cell `
        + `centre ${g(payload.plane.value)} m (cell size ${g((payload.extent[1] - payload.extent[0]) / payload.shape[1])} m).`,
      )
    }
  }
  if (payload?.model === 'points' && payload.counts?.excluded > 0) {
    warnings.push(`RECORDS_EXCLUDED: ${payload.counts.excluded} screen records had no finite x/y and were excluded.`)
  }
  return warnings
}

/** Return descriptor + handler pairs for the built-in provider. */
export function builtinServiceDefinitions(runner) {
  return DESCRIPTORS.map((descriptor) => {
    if (descriptor.id === 'field.slice') {
      return {
        descriptor,
        handler: async ({ input, params }) => {
          const source = input.source
          if (!source || source.kind !== 'warpx_plotfile') {
            throw new AccError('CAPABILITY_MISMATCH', 'field.slice needs a WarpX plotfile source.')
          }
          const payload = await runner.runRender(source, params)
          if (!payload || payload.ok !== true) {
            const error = payload?.error ?? {}
            throw new AccError(error.code ?? 'RENDER_FAILED', error.message ?? 'The renderer returned no payload.', error.hint)
          }
          return {
            type: 'grid',
            title: payload.title ?? 'Field slice',
            data: payload,
            readings: payload.readings ?? {},
            warnings: warningsForPayload(source.kind, payload),
          }
        },
      }
    }
    if (descriptor.id === 'screen.xy') {
      return {
        descriptor,
        handler: async ({ input, params }) => {
          const source = input.source
          if (!source || source.kind !== 'gpt_gdf') {
            throw new AccError('CAPABILITY_MISMATCH', 'screen.xy needs a GPT GDF source.')
          }
          const payload = await runner.runRender(source, params)
          if (!payload || payload.ok !== true) {
            const error = payload?.error ?? {}
            throw new AccError(error.code ?? 'RENDER_FAILED', error.message ?? 'The renderer returned no payload.', error.hint)
          }
          return {
            type: 'points',
            title: payload.title ?? 'Screen spot',
            data: payload,
            readings: payload.readings ?? {},
            warnings: warningsForPayload(source.kind, payload),
          }
        },
      }
    }
    if (descriptor.id === 'plot.heatmap') {
      return {
        descriptor,
        handler: ({ input }) => {
          const payload = input.result?.data
          if (!payload || payload.model !== 'grid') throw new AccError('CAPABILITY_MISMATCH', 'plot.heatmap needs a grid result.')
          return { title: input.result.title ?? payload.title, payload: { ...payload } }
        },
      }
    }
    if (descriptor.id === 'plot.scatter') {
      return {
        descriptor,
        handler: ({ input, params }) => {
          const payload = input.result?.data
          if (!payload || payload.model !== 'points') throw new AccError('CAPABILITY_MISMATCH', 'plot.scatter needs a points result.')
          return { title: input.result.title ?? payload.title, payload: { ...payload, pointSize: params.pointSize } }
        },
      }
    }
    throw new AccError('INTERNAL_ERROR', `No handler is bound for built-in service ${descriptor.id}.`)
  })
}

export const BUILTIN_DESCRIPTORS = DESCRIPTORS
