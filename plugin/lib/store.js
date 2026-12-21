/**
 * Durable, content-addressed store for published figures and plugin counters.
 *
 * Two small JSON documents hold metadata (`state.json`, `catalog.json`); PNG
 * originals and thumbnails live in `blobs/<sha256>.png` and are immutable once
 * renamed into place. A publication version is committed by writing the blobs
 * first and then atomically replacing `catalog.json`, so a failed publish never
 * exposes a half group and never invalidates an older version.
 */
import { createHash, randomUUID } from 'node:crypto'
import {
  closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync,
  statSync, unlinkSync, writeFileSync, writeSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { AccError } from './errors.js'

const SHA = /^[0-9a-f]{64}$/

function freshState() {
  return { schemaVersion: 1, counters: { result: 0, view: 0 }, disabledServices: {} }
}
function freshCatalog() {
  return { schemaVersion: 1, counters: { publication: 0 }, publications: [] }
}

function readJson(file) {
  if (!existsSync(file)) return null
  let raw
  try {
    raw = readFileSync(file, 'utf8')
  } catch (error) {
    throw new AccError('STORE_UNAVAILABLE', `The state store could not be read: ${error.message}`)
  }
  try {
    return JSON.parse(raw)
  } catch (error) {
    throw new AccError('STORE_CORRUPT', `The state store is not valid JSON: ${error.message}`)
  }
}

function atomicWriteJson(file, value) {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}-${randomUUID()}`
  const text = JSON.stringify(value, null, 2) + '\n'
  let fd = null
  try {
    fd = openSync(tmp, 'w')
    writeSync(fd, text)
    try { fsyncSync(fd) } catch { /* best-effort durability */ }
    closeSync(fd)
    fd = null
    renameSync(tmp, file)
  } catch (error) {
    if (fd !== null) { try { closeSync(fd) } catch { /* ignore */ } }
    try { unlinkSync(tmp) } catch { /* ignore */ }
    throw new AccError('STORE_WRITE_FAILED', `The state store could not be written: ${error.message}`)
  }
}

function validateState(value) {
  if (!value || typeof value !== 'object' || value.schemaVersion !== 1) throw new AccError('STORE_CORRUPT', 'state.json has no supported schemaVersion.')
  if (!value.counters || typeof value.counters !== 'object' || !Number.isInteger(value.counters.result) || !Number.isInteger(value.counters.view)) {
    throw new AccError('STORE_CORRUPT', 'state.json counters are invalid.')
  }
  if (!value.disabledServices || typeof value.disabledServices !== 'object') throw new AccError('STORE_CORRUPT', 'state.json disabledServices is invalid.')
  return value
}

function validateCatalog(value) {
  if (!value || typeof value !== 'object' || value.schemaVersion !== 1) throw new AccError('STORE_CORRUPT', 'catalog.json has no supported schemaVersion.')
  if (!value.counters || !Number.isInteger(value.counters.publication) || !Array.isArray(value.publications)) throw new AccError('STORE_CORRUPT', 'catalog.json is invalid.')
  return value
}

export class AccStore {
  constructor({ dir, log = () => {} }) {
    if (typeof dir !== 'string' || !dir) throw new AccError('STORE_UNAVAILABLE', 'A state directory is required.')
    this.dir = dir
    this.blobsDir = join(dir, 'blobs')
    this.stateFile = join(dir, 'state.json')
    this.catalogFile = join(dir, 'catalog.json')
    this.log = log
    mkdirSync(this.blobsDir, { recursive: true })
    const state = readJson(this.stateFile)
    this.state = state ? validateState(state) : freshState()
    const catalog = readJson(this.catalogFile)
    this.catalog = catalog ? validateCatalog(catalog) : freshCatalog()
    if (!state) this.saveState()
    if (!catalog) this.saveCatalog(this.catalog)
  }

  saveState() { atomicWriteJson(this.stateFile, this.state) }
  saveCatalog(catalog = this.catalog) { atomicWriteJson(this.catalogFile, catalog) }

  nextResultId() {
    this.state.counters.result += 1
    this.saveState()
    return `res-${this.state.counters.result}`
  }

  nextViewId() {
    this.state.counters.view += 1
    this.saveState()
    return `r-${this.state.counters.view}`
  }

  nextPublicationNumber() {
    this.catalog.counters.publication += 1
    return this.catalog.counters.publication
  }

  disabledServiceKeys() { return new Set(Object.keys(this.state.disabledServices).filter((key) => this.state.disabledServices[key])) }

  setServiceEnabled(id, version, enabled) {
    const key = `${id}@${version}`
    if (enabled) delete this.state.disabledServices[key]
    else this.state.disabledServices[key] = true
    this.saveState()
    return !!enabled
  }

  blobPath(sha) {
    if (typeof sha !== 'string' || !SHA.test(sha)) return null
    return join(this.blobsDir, `${sha}.png`)
  }

  hasBlob(sha) {
    const file = this.blobPath(sha)
    return !!(file && existsSync(file))
  }

  readBlob(sha) {
    const file = this.blobPath(sha)
    if (!file || !existsSync(file)) return null
    return readFileSync(file)
  }

  blobSize(sha) {
    const file = this.blobPath(sha)
    if (!file || !existsSync(file)) return null
    try { return statSync(file).size } catch { return null }
  }

  /**
   * Atomically replace the catalog while materializing any new immutable PNG
   * blobs. On failure, blobs written by this attempt are removed unless the
   * previous catalog still references them; the old catalog stays untouched.
   */
  commitCatalog(nextPublications, blobs) {
    const created = []
    const oldCatalog = this.catalog
    try {
      for (const blob of blobs) {
        if (!blob || typeof blob.sha256 !== 'string' || !SHA.test(blob.sha256) || !Buffer.isBuffer(blob.bytes)) {
          throw new AccError('STORE_WRITE_FAILED', 'An internal blob record is malformed.')
        }
        const file = this.blobPath(blob.sha256)
        if (existsSync(file)) continue
        const tmp = `${file}.tmp-${process.pid}-${randomUUID()}`
        try {
          writeFileSync(tmp, blob.bytes)
          renameSync(tmp, file)
          created.push(file)
        } catch (error) {
          try { unlinkSync(tmp) } catch { /* ignore */ }
          throw new AccError('STORE_WRITE_FAILED', `A figure blob could not be stored: ${error.message}`)
        }
      }
      const nextCatalog = {
        schemaVersion: 1,
        counters: { ...this.catalog.counters, publication: this.catalog.counters.publication },
        publications: JSON.parse(JSON.stringify(nextPublications)),
      }
      atomicWriteJson(this.catalogFile, nextCatalog)
      this.catalog = nextCatalog
    } catch (error) {
      const referenced = new Set()
      for (const publication of oldCatalog.publications) {
        for (const version of publication.versions ?? []) {
          for (const figure of version.figures ?? []) {
            if (figure.sha256) referenced.add(figure.sha256)
            if (figure.thumbSha256) referenced.add(figure.thumbSha256)
          }
        }
      }
      for (const file of created) {
        const match = /([0-9a-f]{64})\.png$/.exec(file)
        if (match && referenced.has(match[1])) continue
        try { unlinkSync(file) } catch { /* ignore cleanup errors */ }
      }
      if (error instanceof AccError) throw error
      throw new AccError('STORE_WRITE_FAILED', `The publication catalog could not be written: ${error.message}`)
    }
  }

  publication(id) {
    return this.catalog.publications.find((pub) => pub.id === id) ?? null
  }

  publicationByRef(ref) {
    return this.catalog.publications.find((pub) => pub.ref === ref) ?? null
  }

  viewIdToVersion(viewId) {
    for (const publication of this.catalog.publications) {
      const version = (publication.versions ?? []).find((ver) => ver.viewId === viewId)
      if (version) return { publication, version }
    }
    return null
  }

  /** Find an already-committed request for idempotent publish retries. */
  requestRecord(requestId, publisherId) {
    for (const publication of this.catalog.publications) {
      for (const version of publication.versions ?? []) {
        if (version.requestId === requestId && version.publisherId === publisherId) {
          return { publication, version }
        }
      }
    }
    return null
  }
}

export function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}
