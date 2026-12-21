/**
 * Shared error, scrubbing and JSON-safety helpers for the accelerator plugin.
 *
 * Every failure that crosses the tool or HTTP boundary is a typed `AccError`;
 * its message is scrubbed of machine paths by the caller that owns the roots.
 */

export class AccError extends Error {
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

/** The host rejects any tool value that is not lossless JSON. */
export function lossless(value) {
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

/** Strip machine paths from text that may reach the model or the page. */
export function makeScrubber(roots) {
  const absolute = /(?:\/(?:home|mnt|tmp|usr|opt|var|root|data)\/[^\s"'`)\]]*)/g
  const unique = [...new Set(roots.filter(Boolean))].sort((a, b) => b.length - a.length)
  return (text) => {
    let out = String(text ?? '')
    for (const root of unique) out = out.split(root).join('<path>')
    out = out.replace(absolute, '<path>')
    out = out.replace(/(?:\b[A-Za-z]:\\[^\s"'`)\]]*)/g, '<path>')
    return out
  }
}

export function scrubError(error, scrub) {
  const code = typeof error?.code === 'string' && error.code ? error.code : 'INTERNAL_ERROR'
  const message = scrub(error?.message ?? 'No detail was provided.')
  const hint = typeof error?.hint === 'string' ? scrub(error.hint) : undefined
  return hint === undefined ? { code, message } : { code, message, hint }
}

export function asAccError(error, fallbackCode = 'INTERNAL_ERROR', scrub = (x) => String(x)) {
  if (error instanceof AccError) {
    return new AccError(error.code, scrub(error.message), error.hint === undefined ? undefined : scrub(error.hint))
  }
  return new AccError(fallbackCode, scrub(error instanceof Error ? error.message : String(error)))
}

/** Recursively check that a value can be persisted as plain JSON (no functions/symbols). */
export function isJsonSafe(value, depth = 0) {
  if (depth > 24) return false
  if (value === null) return true
  const type = typeof value
  if (type === 'string' || type === 'boolean') return true
  if (type === 'number') return Number.isFinite(value)
  if (Array.isArray(value)) return value.every((item) => isJsonSafe(item, depth + 1))
  if (type === 'object') {
    const proto = Object.getPrototypeOf(value)
    if (proto !== Object.prototype && proto !== null) return false
    return Object.values(value).every((item) => isJsonSafe(item, depth + 1))
  }
  return false
}

export function isoNow() { return new Date().toISOString() }
