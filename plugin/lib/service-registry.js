/**
 * Shared display / post-processing service registry.
 *
 * A descriptor is declarative and JSON-safe. Handlers only ever come from
 * trusted host-side providers; the registry never loads code from a descriptor
 * or from a request. Registration is exact-version and idempotent only after
 * the previous registration has been disposed.
 */
import { AccError, isJsonSafe } from './errors.js'

const ID = /^[a-z][a-z0-9_.-]{0,63}$/
const VERSION = /^\d+\.\d+\.\d+$/
const CAPABILITY = /^[a-z][a-z0-9_.-]{0,63}$/
const SCHEMA_KEYWORDS = new Set([
  'type', 'title', 'description', 'minimum', 'maximum', 'enum', 'default',
  'properties', 'required', 'additionalProperties', 'items', 'pattern',
])

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function fail(code, message) { throw new AccError(code, message) }

function validateSchema(schema, path) {
  if (!isPlainObject(schema)) fail('SERVICE_DESCRIPTOR_INVALID', `${path} must be a schema object.`)
  for (const key of Object.keys(schema)) {
    if (!SCHEMA_KEYWORDS.has(key)) fail('SERVICE_DESCRIPTOR_INVALID', `${path}.${key} is not a supported schema keyword.`)
  }
  const type = schema.type
  const types = ['object', 'array', 'string', 'number', 'integer', 'boolean']
  if (!types.includes(type)) fail('SERVICE_DESCRIPTOR_INVALID', `${path}.type is not a supported JSON type.`)
  if (schema.title !== undefined && (typeof schema.title !== 'string' || !schema.title.trim())) fail('SERVICE_DESCRIPTOR_INVALID', `${path}.title must be a non-empty string.`)
  if (schema.description !== undefined && typeof schema.description !== 'string') fail('SERVICE_DESCRIPTOR_INVALID', `${path}.description must be a string.`)
  if (schema.enum !== undefined) {
    if (!Array.isArray(schema.enum) || schema.enum.length === 0) fail('SERVICE_DESCRIPTOR_INVALID', `${path}.enum must be a non-empty array.`)
    if (!schema.enum.every((item) => typeof item === 'string' || typeof item === 'boolean' || (typeof item === 'number' && Number.isFinite(item)))) {
      fail('SERVICE_DESCRIPTOR_INVALID', `${path}.enum items must be scalar values.`)
    }
  }
  if (schema.default !== undefined) {
    if (!isJsonSafe(schema.default) || (Array.isArray(schema.default))) fail('SERVICE_DESCRIPTOR_INVALID', `${path}.default must be a JSON scalar.`)
  }
  if (schema.minimum !== undefined && (typeof schema.minimum !== 'number' || !Number.isFinite(schema.minimum))) fail('SERVICE_DESCRIPTOR_INVALID', `${path}.minimum must be a finite number.`)
  if (schema.maximum !== undefined && (typeof schema.maximum !== 'number' || !Number.isFinite(schema.maximum))) fail('SERVICE_DESCRIPTOR_INVALID', `${path}.maximum must be a finite number.`)
  if (schema.minimum !== undefined && schema.maximum !== undefined && schema.minimum > schema.maximum) fail('SERVICE_DESCRIPTOR_INVALID', `${path}: minimum exceeds maximum.`)
  if (schema.pattern !== undefined) {
    if (typeof schema.pattern !== 'string') fail('SERVICE_DESCRIPTOR_INVALID', `${path}.pattern must be a string.`)
    try { new RegExp(schema.pattern) } catch { fail('SERVICE_DESCRIPTOR_INVALID', `${path}.pattern is not a valid regular expression.`) }
  }
  if (type === 'object') {
    if (!isPlainObject(schema.properties)) fail('SERVICE_DESCRIPTOR_INVALID', `${path}.properties must be an object.`)
    for (const [key, child] of Object.entries(schema.properties)) validateSchema(child, `${path}.properties.${key}`)
    if (schema.required !== undefined) {
      if (!Array.isArray(schema.required) || !schema.required.every((item) => typeof item === 'string')) fail('SERVICE_DESCRIPTOR_INVALID', `${path}.required must be an array of strings.`)
      for (const key of schema.required) if (!Object.hasOwn(schema.properties, key)) fail('SERVICE_DESCRIPTOR_INVALID', `${path}.required names unknown property ${JSON.stringify(key)}.`)
    }
    if (schema.additionalProperties !== undefined && typeof schema.additionalProperties !== 'boolean') fail('SERVICE_DESCRIPTOR_INVALID', `${path}.additionalProperties must be boolean.`)
    if (schema.items !== undefined) fail('SERVICE_DESCRIPTOR_INVALID', `${path}.items is only valid for arrays.`)
  } else if (schema.properties !== undefined || schema.required !== undefined || schema.additionalProperties !== undefined) {
    fail('SERVICE_DESCRIPTOR_INVALID', `${path}: object keywords are only valid for object schemas.`)
  } else if (type === 'array') {
    if (!schema.items) fail('SERVICE_DESCRIPTOR_INVALID', `${path}.items is required for arrays.`)
    validateSchema(schema.items, `${path}.items`)
  } else if (schema.items !== undefined) {
    fail('SERVICE_DESCRIPTOR_INVALID', `${path}.items is only valid for arrays.`)
  }
  if (!isJsonSafe(schema)) fail('SERVICE_DESCRIPTOR_INVALID', `${path} must contain only JSON-safe values.`)
  return schema
}

export function validateDescriptor(descriptor) {
  if (!isPlainObject(descriptor)) fail('SERVICE_DESCRIPTOR_INVALID', 'A service descriptor must be an object.')
  if (typeof descriptor.id !== 'string' || !ID.test(descriptor.id)) fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.id must match [a-z][a-z0-9_.-]*.')
  if (typeof descriptor.version !== 'string' || !VERSION.test(descriptor.version)) fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.version must be an exact semantic version such as 1.0.0.')
  if (typeof descriptor.providerId !== 'string' || !ID.test(descriptor.providerId)) fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.providerId must match [a-z][a-z0-9_.-]*.')
  if (!['processor', 'renderer'].includes(descriptor.kind)) fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.kind must be processor or renderer.')
  if (typeof descriptor.title !== 'string' || !descriptor.title.trim() || descriptor.title.length > 120) fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.title must be a short non-empty string.')
  if (descriptor.category !== undefined && (typeof descriptor.category !== 'string' || !descriptor.category.trim() || descriptor.category.length > 80)) fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.category must be a short non-empty string when present.')
  if (descriptor.description !== undefined && typeof descriptor.description !== 'string') fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.description must be a string when present.')
  if (!Array.isArray(descriptor.accepts) || descriptor.accepts.length === 0 || descriptor.accepts.length > 16) fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.accepts must list one or more input capabilities.')
  if (!descriptor.accepts.every((value) => typeof value === 'string' && CAPABILITY.test(value))) fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.accepts entries must be capability names.')
  if (new Set(descriptor.accepts).size !== descriptor.accepts.length) fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.accepts must not repeat a capability.')
  if (typeof descriptor.output !== 'string' || !CAPABILITY.test(descriptor.output)) fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.output must be a capability name.')
  if (descriptor.kind === 'renderer' && descriptor.output !== 'view') fail('SERVICE_DESCRIPTOR_INVALID', 'A renderer descriptor output must be "view".')
  if (descriptor.parameters === undefined) fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.parameters is required (use an empty object schema).')
  validateSchema(descriptor.parameters, 'parameters')
  if (descriptor.parameters.type !== 'object') fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.parameters must describe an object.')
  if (descriptor.defaultRenderer !== undefined) {
    if (descriptor.kind !== 'processor') fail('SERVICE_DESCRIPTOR_INVALID', 'Only processors may declare defaultRenderer.')
    if (!isPlainObject(descriptor.defaultRenderer) || typeof descriptor.defaultRenderer.id !== 'string' || !ID.test(descriptor.defaultRenderer.id) || typeof descriptor.defaultRenderer.version !== 'string' || !VERSION.test(descriptor.defaultRenderer.version)) {
      fail('SERVICE_DESCRIPTOR_INVALID', 'descriptor.defaultRenderer must be { id, version } with an exact version.')
    }
  }
  if (!isJsonSafe(descriptor)) fail('SERVICE_DESCRIPTOR_INVALID', 'A service descriptor must be JSON-safe and must not carry functions or paths.')
  return JSON.parse(JSON.stringify(descriptor))
}

function invalid(path, message) { fail('PARAMS_INVALID', `${path}: ${message}`) }

function checkScalar(value, schema, path) {
  const type = schema.type
  if (type === 'string') {
    if (typeof value !== 'string') invalid(path, 'must be a string.')
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) invalid(path, 'does not match the required pattern.')
  } else if (type === 'number' || type === 'integer') {
    if (typeof value !== 'number' || !Number.isFinite(value)) invalid(path, 'must be a finite number.')
    if (type === 'integer' && !Number.isInteger(value)) invalid(path, 'must be an integer.')
    if (schema.minimum !== undefined && value < schema.minimum) invalid(path, `must be at least ${schema.minimum}.`)
    if (schema.maximum !== undefined && value > schema.maximum) invalid(path, `must be at most ${schema.maximum}.`)
  } else if (type === 'boolean') {
    if (typeof value !== 'boolean') invalid(path, 'must be a boolean.')
  }
  if (schema.enum && !schema.enum.some((item) => item === value)) {
    invalid(path, `must be one of ${schema.enum.map((item) => JSON.stringify(item)).join(', ')}.`)
  }
  return value
}

function checkValue(value, schema, path) {
  if (schema.type === 'object') {
    if (!isPlainObject(value)) invalid(path, 'must be an object.')
    const properties = schema.properties
    for (const key of schema.required ?? []) {
      if (!Object.hasOwn(value, key)) invalid(`${path}.${key}`, 'is required.')
    }
    const allowExtra = schema.additionalProperties === true
    const out = {}
    for (const [key, item] of Object.entries(value)) {
      if (!Object.hasOwn(properties, key)) {
        if (!allowExtra) invalid(`${path}.${key}`, 'is not a recognized parameter.')
        out[key] = item
        continue
      }
      out[key] = checkValue(item, properties[key], `${path}.${key}`)
    }
    for (const [key, child] of Object.entries(properties)) {
      if (Object.hasOwn(out, key)) continue
      if (child.default !== undefined) out[key] = structuredClone(child.default)
    }
    return out
  }
  if (schema.type === 'array') {
    if (!Array.isArray(value)) invalid(path, 'must be an array.')
    return value.map((item, index) => checkValue(item, schema.items, `${path}[${index}]`))
  }
  return checkScalar(value, schema, path)
}

/** Validate and normalize params against a descriptor schema (defaults applied). */
export function normalizeParams(schema, raw) {
  let value = raw
  if (value === undefined || value === null) value = {}
  if (!isPlainObject(value)) fail('PARAMS_INVALID', 'params must be a JSON object.')
  return checkValue(value, schema, 'params')
}

export class ServiceRegistry {
  constructor() {
    this.records = new Map()
    this.seq = 0
  }

  register(descriptor, handler, options = {}) {
    const normalized = validateDescriptor(descriptor)
    if (typeof handler !== 'function') fail('SERVICE_DESCRIPTOR_INVALID', 'register() needs a handler function supplied by a trusted provider.')
    const key = `${normalized.id}@${normalized.version}`
    if (this.records.has(key)) fail('SERVICE_CONFLICT', `Service ${normalized.id}@${normalized.version} is already registered.`)
    const record = {
      key,
      descriptor: normalized,
      handler,
      enabled: options.enabled !== false,
      seq: ++this.seq,
      registeredAt: new Date().toISOString(),
    }
    this.records.set(key, record)
    let disposed = false
    return () => {
      if (disposed) return
      disposed = true
      if (this.records.get(key) === record) this.records.delete(key)
    }
  }

  /** Remove one exact service version; returns true when something was removed. */
  unregister(id, version) {
    return this.records.delete(`${id}@${version}`)
  }

  get(id, version) {
    return this.records.get(`${id}@${version}`) ?? null
  }

  versionsOf(id) {
    return [...this.records.values()].filter((record) => record.descriptor.id === id)
  }

  setEnabled(id, version, enabled) {
    const record = this.get(id, version)
    if (!record) fail('SERVICE_NOT_FOUND', `Service ${id}@${version} is not registered.`)
    record.enabled = !!enabled
    return !!record.enabled
  }

  isActive(id, version) {
    const record = this.get(id, version)
    return !!(record && record.enabled)
  }

  /** Public descriptor without the handler. */
  describe(record) {
    return JSON.parse(JSON.stringify(record.descriptor))
  }

  /**
   * Availability for a resolved input. `capabilities` is an array of data
   * capability names, or null when no input reference was supplied.
   */
  availability(record, capabilities) {
    if (!record.enabled) {
      return { available: false, reason: 'SERVICE_DISABLED', message: 'This exact service version is disabled.' }
    }
    if (!capabilities) {
      return { available: false, reason: 'INPUT_REQUIRED', message: 'Supply an input reference to check compatibility.' }
    }
    const accepted = record.descriptor.accepts.some((cap) => capabilities.includes(cap))
    if (!accepted) {
      return {
        available: false,
        reason: 'CAPABILITY_MISMATCH',
        message: `Accepts ${record.descriptor.accepts.join(', ')}; the supplied input provides ${capabilities.length ? capabilities.join(', ') : 'no known capability'}.`,
      }
    }
    return { available: true }
  }

  /** Installed services in registration order, with availability for this input. */
  list(capabilities = null) {
    return [...this.records.values()]
      .sort((a, b) => a.seq - b.seq)
      .map((record) => ({
        ...this.describe(record),
        enabled: record.enabled,
        ...this.availability(record, capabilities),
      }))
  }

  require(id, version) {
    if (typeof id !== 'string' || !ID.test(id)) fail('SERVICE_NOT_FOUND', 'serviceId is not a valid service identifier.')
    if (typeof version !== 'string' || !VERSION.test(version)) fail('SERVICE_NOT_FOUND', 'version must be an exact version such as 1.0.0.')
    const key = `${id}@${version}`
    const record = this.records.get(key)
    if (!record) {
      const others = this.versionsOf(id).map((r) => r.descriptor.version)
      if (others.length) fail('SERVICE_VERSION_UNAVAILABLE', `Service ${id} has no exact version ${version}; installed: ${others.join(', ')}.`)
      fail('SERVICE_NOT_FOUND', `Service ${id}@${version} is not installed.`)
    }
    if (!record.enabled) fail('SERVICE_DISABLED', `Service ${id}@${version} is explicitly disabled.`)
    return record
  }

  /**
   * Invoke one exact service. The caller must have resolved `input` first
   * (authorization is the caller's responsibility) and supply its capabilities.
   * Authorization is rechecked after the async handler returns.
   */
  async invoke(id, version, input, params, context = {}) {
    const record = this.require(id, version)
    if (!input || !Array.isArray(input.capabilities)) fail('SERVICE_INPUT_INVALID', 'A resolved input with capabilities is required.')
    const available = this.availability(record, input.capabilities)
    if (!available.available) fail(available.reason, available.message)
    const normalizedParams = normalizeParams(record.descriptor.parameters, params)
    let output
    try {
      output = await record.handler({
        input,
        params: normalizedParams,
        service: this.describe(record),
        context,
      })
    } catch (error) {
      if (error instanceof AccError) throw error
      fail('SERVICE_FAILED', error instanceof Error ? error.message : String(error))
    }
    // Do not publish work from a provider that was unregistered or disabled
    // while its handler was running.
    if (this.records.get(record.key) !== record || !record.enabled) {
      fail('SERVICE_REVOKED', `Service ${id}@${version} was unregistered or disabled before it finished.`)
    }
    if (record.descriptor.kind === 'processor') {
      if (!isPlainObject(output) || output.type !== record.descriptor.output || !isPlainObject(output.data)) {
        fail('SERVICE_OUTPUT_INVALID', `Processor ${id}@${version} returned a result that does not match its declared output type.`)
      }
      if (output.title !== undefined && typeof output.title !== 'string') fail('SERVICE_OUTPUT_INVALID', 'Processor output.title must be a string.')
      if (output.warnings !== undefined && (!Array.isArray(output.warnings) || !output.warnings.every((w) => typeof w === 'string'))) fail('SERVICE_OUTPUT_INVALID', 'Processor output.warnings must be an array of strings.')
    } else {
      if (!isPlainObject(output) || !isPlainObject(output.payload)) {
        fail('SERVICE_OUTPUT_INVALID', `Renderer ${id}@${version} returned no view payload.`)
      }
      if (output.title !== undefined && typeof output.title !== 'string') fail('SERVICE_OUTPUT_INVALID', 'Renderer output.title must be a string.')
      if (output.warnings !== undefined && (!Array.isArray(output.warnings) || !output.warnings.every((w) => typeof w === 'string'))) fail('SERVICE_OUTPUT_INVALID', 'Renderer output.warnings must be an array of strings.')
    }
    if (!isJsonSafe(output)) fail('SERVICE_OUTPUT_INVALID', `Service ${id}@${version} returned a non-JSON-safe output.`)
    return { service: this.describe(record), params: normalizedParams, output, record }
  }

  dispose() {
    this.records.clear()
  }
}

export function validateCatalogDescriptorList(descriptors) {
  return descriptors.map(validateDescriptor)
}
