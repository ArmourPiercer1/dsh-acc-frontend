/* Shared browser presentation core for the right-rail client and the standalone viewer.
 * Generated into both bundles; keep it dependency-free and free of machine paths. */
const AccCore = (() => {
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

  const fmt = (v, digits = 3) => {
    if (!Number.isFinite(v)) return '—'
    const a = Math.abs(v)
    if (a !== 0 && (a >= 1e5 || a < 1e-3)) return v.toExponential(2).replace('e+', 'e')
    return Number(v.toPrecision(digits)).toString()
  }

  const fmtShort = (v) => {
    if (!Number.isFinite(v)) return '—'
    if (v === 0) return '0'
    const a = Math.abs(v)
    if (a >= 1e4 || a < 1e-2) return v.toExponential(1).replace('e+', 'e')
    return String(Number(v.toPrecision(3)))
  }

  const fmtFact = (value) => typeof value === 'number' ? fmt(value) : String(value)

  const unitOf = (span) => {
    const a = Math.max(Math.abs(span[0]), Math.abs(span[1]))
    if (a < 1e-3) return { scale: 1e6, label: 'µm' }
    if (a < 1) return { scale: 1e3, label: 'mm' }
    return { scale: 1, label: 'm' }
  }

  /** A shell theme token, read off the canvas so the drawing inherits the surrounding theme. */
  const token = (el, name, fallback) => {
    if (!el) return fallback
    try {
      const value = getComputedStyle(el).getPropertyValue(name).trim()
      return value || fallback
    } catch { return fallback }
  }

  const theme = (el) => ({
    ink: token(el, '--dsw-alias-label-primary', '#0f1115'),
    muted: token(el, '--dsw-alias-label-secondary', '#6b7280'),
    line: token(el, '--dsw-alias-border-l2', '#d8dbe0'),
    accent: token(el, '--dsw-alias-link', '#2b6cf6'),
    error: token(el, '--dsw-alias-label-error', '#c62828'),
    surface: token(el, '--dsw-alias-bg-layer-1', 'transparent'),
  })

  /** Blue → white → red for signed fields. */
  const diverging = (t) => {
    const c = clamp(t, -1, 1)
    if (c >= 0) return [255, Math.round(255 - 135 * c), Math.round(255 - 200 * c)]
    const a = -c
    return [Math.round(255 - 200 * a), Math.round(255 - 135 * a), 255]
  }

  /** Cool sequential ramp for strictly non-negative fields. */
  const sequential = (t) => {
    const c = clamp(t, 0, 1)
    return [Math.round(247 - 190 * c), Math.round(251 - 175 * c), Math.round(255 - 80 * c)]
  }

  const niceStep = (span, target) => {
    const raw = span / Math.max(1, target)
    const mag = Math.pow(10, Math.floor(Math.log10(raw)))
    const norm = raw / mag
    const mult = norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1
    return mult * mag
  }

  const ticks = (lo, hi, target = 5) => {
    const span = hi - lo
    if (!(span > 0) || !Number.isFinite(span)) return []
    const step = niceStep(span, target)
    const start = Math.ceil(lo / step) * step
    const out = []
    for (let v = start; v <= hi + step * 1e-6 && out.length < 40; v += step) {
      out.push(Math.abs(v) < step * 1e-6 ? 0 : v)
    }
    return out
  }

  /** Padding that keeps a narrow rail readable. */
  const padFor = (w, hgt) => (w < 420
    ? { left: 46, right: 10, top: 10, bottom: 76 }
    : { left: 62, right: 16, top: 14, bottom: 82 })

  /** Project world coordinates to canvas pixels for the current view. */
  function buildGeometry(payload, w, hgt, view) {
    // A grid publishes `extent`; a point payload publishes the same bounds as `range`.
    const bounds = payload.extent ?? payload.range
    const [h0, h1, v0, v1] = bounds
    const pad = padFor(w, hgt)
    const boxW = Math.max(30, w - pad.left - pad.right)
    const boxH = Math.max(30, hgt - pad.top - pad.bottom)
    const dx = Math.max(h1 - h0, 1e-30)
    const dy = Math.max(v1 - v0, 1e-30)
    const fit = Math.min(boxW / dx, boxH / dy)
    const scale = fit * view.zoom
    const cx = (h0 + h1) / 2
    const cy = (v0 + v1) / 2
    const pointModel = payload.model === 'points'
    const u = pointModel ? { scale: 1, label: 'µm' } : unitOf([h0, h1])
    const uv = pointModel ? { scale: 1, label: 'µm' } : unitOf([v0, v1])
    const x0 = pad.left + boxW / 2 + (h0 - cx) * scale + view.panX
    const x1 = pad.left + boxW / 2 + (h1 - cx) * scale + view.panX
    const y1 = pad.top + boxH / 2 - (v1 - cy) * scale + view.panY
    const y0 = pad.top + boxH / 2 - (v0 - cy) * scale + view.panY
    const frame = {
      x: Math.max(pad.left, x0),
      y: Math.max(pad.top, y1),
      w: Math.min(pad.left + boxW, x1) - Math.max(pad.left, x0),
      h: Math.min(pad.top + boxH, y0) - Math.max(pad.top, y1),
    }
    return {
      pad, boxW, boxH, canvasH: hgt, h0, h1, v0, v1, cx, cy, dx, dy, scale, u, uv, frame, pointModel,
      project(x, y) {
        return [
          pad.left + boxW / 2 + (x - cx) * scale + view.panX,
          pad.top + boxH / 2 - (y - cy) * scale + view.panY,
        ]
      },
      unproject(px, py) {
        return [
          cx + (px - pad.left - boxW / 2 - view.panX) / scale,
          cy - (py - pad.top - boxH / 2 - view.panY) / scale,
        ]
      },
      visible() {
        const [a, b] = this.unproject(pad.left, pad.top + boxH)
        const [c, d] = this.unproject(pad.left + boxW, pad.top)
        return { x0: a, x1: c, y0: b, y1: d }
      },
    }
  }

  const gridIndexOf = (payload, g, wx, wy) => {
    const rows = payload.shape[0]
    const cols = payload.shape[1]
    const col = Math.floor(((wx - g.h0) / g.dx) * cols)
    const row = Math.floor(((wy - g.v0) / g.dy) * rows)
    if (row < 0 || row >= rows || col < 0 || col >= cols) return null
    return { row, col }
  }

  /** Axis ticks and unit labels, shared by both models. */
  function drawAxes(c, g, payload, colors) {
    const { frame } = g
    const bottom = frame.y + frame.h
    const left = frame.x
    const vis = g.visible()
    const horizontal = payload.axis.horizontal
    const vertical = payload.axis.vertical
    c.fillStyle = colors.muted
    c.strokeStyle = colors.line
    c.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace'
    c.lineWidth = 1
    c.textAlign = 'center'
    c.textBaseline = 'top'
    for (const v of ticks(vis.x0, vis.x1, 6)) {
      const px = g.project(v, 0)[0]
      if (px < frame.x - 1 || px > frame.x + frame.w + 1) continue
      c.beginPath()
      c.moveTo(px + 0.5, bottom)
      c.lineTo(px + 0.5, bottom + 4)
      c.stroke()
      c.fillText(fmt(v * g.u.scale), px, bottom + 7)
    }
    c.textAlign = 'right'
    c.textBaseline = 'middle'
    for (const v of ticks(vis.y0, vis.y1, 5)) {
      const py = g.project(0, v)[1]
      if (py < frame.y - 1 || py > frame.y + frame.h + 1) continue
      c.beginPath()
      c.moveTo(left - 4, py + 0.5)
      c.lineTo(left, py + 0.5)
      c.stroke()
      c.fillText(fmt(v * g.uv.scale), left - 7, py)
    }
    c.textAlign = 'center'
    c.textBaseline = 'top'
    c.fillText(`${horizontal} [${g.u.label}]`, frame.x + frame.w / 2, bottom + 22)
    c.save()
    c.translate(Math.max(10, frame.x - 34), frame.y + frame.h / 2)
    c.rotate(-Math.PI / 2)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(`${vertical} [${g.uv.label}]`, 0, 0)
    c.restore()
    c.textAlign = 'left'
    c.textBaseline = 'alphabetic'
  }

  /** The colour bar, in the band under the axes so it never covers field data. */
  function drawLegend(c, g, payload, colors, symmetric, cmin, cmax) {
    const narrow = g.boxW < 330
    const labelW = narrow ? 56 : 66
    const barH = 8
    const x = Math.max(g.pad.left, g.frame.x) + labelW
    const y = Math.min(g.frame.y + g.frame.h + 44, g.canvasH - 24)
    const room = Math.max(g.pad.left + g.boxW, g.frame.x + g.frame.w) - x - 8
    const barW = Math.max(60, Math.min(narrow ? 118 : 190, room))
    const color = symmetric ? diverging : sequential
    for (let i = 0; i < barW; i += 1) {
      const tt = symmetric ? -1 + (2 * i) / Math.max(1, barW - 1) : i / Math.max(1, barW - 1)
      const rgb = color(tt)
      c.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`
      c.fillRect(x + i, y, 1, barH)
    }
    c.strokeStyle = colors.line
    c.strokeRect(x + 0.5, y + 0.5, barW - 1, barH - 1)
    c.fillStyle = colors.muted
    c.font = `${narrow ? 9.5 : 10}px ui-monospace, SFMono-Regular, Menlo, monospace`
    c.textBaseline = 'top'
    const marks = symmetric ? (narrow ? [-1, 1] : [-1, 0, 1]) : (narrow ? [0, 1] : [0, 0.5, 1])
    for (const tt of marks) {
      const value = symmetric ? tt * cmax : cmin + tt * (cmax - cmin)
      const px = x + ((tt + 1) / 2) * (barW - 1)
      c.textAlign = tt === marks[0] ? 'left' : tt === marks[marks.length - 1] ? 'right' : 'center'
      c.fillText(fmtShort(value), clamp(px, x, x + barW), y + barH + 4)
    }
    c.textAlign = 'right'
    c.textBaseline = 'middle'
    c.font = '11px ui-sans-serif, system-ui, sans-serif'
    c.fillStyle = colors.muted
    c.fillText(`${payload.field} [${payload.unit}]`, x - 8, y + barH / 2)
    c.textAlign = 'left'
    c.textBaseline = 'alphabetic'
  }

  /** Paint one native frame at the current view; returns its geometry or null. */
  function paint(canvas, payload, view) {
    const el = canvas
    const w = el.clientWidth
    const hgt = el.clientHeight
    if (!(w > 10) || !(hgt > 10)) return null
    const dpr = window.devicePixelRatio || 1
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(hgt * dpr)) {
      el.width = Math.round(w * dpr)
      el.height = Math.round(hgt * dpr)
    }
    const c = el.getContext('2d')
    if (!c) return null
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.clearRect(0, 0, w, hgt)
    if (!payload || payload.ok !== true) return null
    const colors = theme(el)
    if (!Array.isArray(payload.extent ?? payload.range)) return null
    const g = buildGeometry(payload, w, hgt, view)
    if (payload.model === 'grid') {
      const rows = payload.shape[0]
      const cols = payload.shape[1]
      const symmetric = payload.range[0] < 0 && payload.range[1] > 0
      const cmax = symmetric ? Math.max(Math.abs(payload.range[0]), Math.abs(payload.range[1])) : payload.range[1]
      const cmin = symmetric ? -cmax : payload.range[0]
      const span = cmax - cmin || 1
      const color = symmetric ? diverging : sequential
      const unit = symmetric ? (v) => v / (cmax || 1) : (v) => (v - cmin) / span
      // The raster is built in device pixels and blitted with drawImage: putImageData
      // ignores the canvas transform, so a CSS-pixel raster would be misplaced on HiDPI.
      const pxW = Math.max(1, Math.round(g.boxW * dpr))
      const pxH = Math.max(1, Math.round(g.boxH * dpr))
      const img = c.createImageData(pxW, pxH)
      const data = img.data
      for (let py = 0; py < pxH; py += 1) {
        for (let px = 0; px < pxW; px += 1) {
          const [wx, wy] = g.unproject(g.pad.left + (px + 0.5) / dpr, g.pad.top + (py + 0.5) / dpr)
          const col = Math.floor(((wx - g.h0) / g.dx) * cols)
          const row = Math.floor(((wy - g.v0) / g.dy) * rows)
          const i = (py * pxW + px) * 4
          if (row < 0 || row >= rows || col < 0 || col >= cols) {
            data[i + 3] = 0
            continue
          }
          const v = payload.values[row][col]
          if (v === null || !Number.isFinite(v)) {
            data[i] = 200; data[i + 1] = 200; data[i + 2] = 200; data[i + 3] = 255
            continue
          }
          const rgb = color(unit(v))
          data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; data[i + 3] = 255
        }
      }
      const raster = document.createElement('canvas')
      raster.width = pxW
      raster.height = pxH
      const rasterCtx = raster.getContext('2d')
      if (rasterCtx) {
        rasterCtx.putImageData(img, 0, 0)
        c.drawImage(raster, g.pad.left, g.pad.top, g.boxW, g.boxH)
      }
      c.strokeStyle = colors.line
      c.lineWidth = 1
      c.strokeRect(g.frame.x + 0.5, g.frame.y + 0.5, Math.max(0, g.frame.w - 1), Math.max(0, g.frame.h - 1))
      drawAxes(c, g, payload, colors)
      drawLegend(c, g, payload, colors, symmetric, cmin, cmax)
    } else if (payload.model === 'points') {
      const pts = payload.points
      const ps = clamp(Number(payload.pointSize) || 2, 1, 12)
      c.fillStyle = colors.accent
      for (let i = 0; i < pts.length; i += 1) {
        const p = g.project(pts[i][0], pts[i][1])
        if (p[0] < g.pad.left - ps || p[0] > g.pad.left + g.boxW + ps) continue
        if (p[1] < g.pad.top - ps || p[1] > g.pad.top + g.boxH + ps) continue
        c.fillRect(p[0] - ps / 2, p[1] - ps / 2, ps, ps)
      }
      c.strokeStyle = colors.line
      c.lineWidth = 1
      c.strokeRect(g.frame.x + 0.5, g.frame.y + 0.5, Math.max(0, g.frame.w - 1), Math.max(0, g.frame.h - 1))
      drawAxes(c, g, payload, colors)
      c.strokeStyle = colors.line
      c.setLineDash([3, 3])
      const o = g.project(0, 0)
      if (o[0] > g.pad.left && o[0] < g.pad.left + g.boxW) {
        c.beginPath(); c.moveTo(o[0] + 0.5, g.pad.top); c.lineTo(o[0] + 0.5, g.pad.top + g.boxH); c.stroke()
      }
      if (o[1] > g.pad.top && o[1] < g.pad.top + g.boxH) {
        c.beginPath(); c.moveTo(g.pad.left, o[1] + 0.5); c.lineTo(g.pad.left + g.boxW, o[1] + 0.5); c.stroke()
      }
      c.setLineDash([])
      const counts = payload.counts
      c.fillStyle = colors.muted
      c.font = '11px ui-sans-serif, system-ui, sans-serif'
      c.textBaseline = 'alphabetic'
      if (payload.screen) c.fillText(`${payload.screen.ref} @ z = ${fmt(payload.screen.position_m)} m`, g.pad.left + 8, g.pad.top + 14)
      if (counts) c.fillText(`有效 ${counts.valid} / 共 ${counts.total}${counts.excluded ? ` · 排除 ${counts.excluded}` : ''}`, g.pad.left + 8, g.pad.top + 28)
    } else {
      return null
    }
    return g
  }

  /** Read the cell or nearest point under a canvas-space position. */
  function probe(payload, g, mx, my) {
    if (!g || !payload) return ''
    if (mx < g.pad.left || mx > g.pad.left + g.boxW || my < g.pad.top || my > g.pad.top + g.boxH) return ''
    const [wx, wy] = g.unproject(mx, my)
    if (payload.model === 'grid') {
      const at = gridIndexOf(payload, g, wx, wy)
      if (!at) return ''
      const v = payload.values[at.row][at.col]
      const approx = payload.plane.axis === 'y' ? '≈' : '='
      return `${payload.axis.horizontal} ${approx} ${fmt(wx * g.u.scale)} ${g.u.label} · `
        + `${payload.axis.vertical} ${approx} ${fmt(wy * g.uv.scale)} ${g.uv.label} · `
        + `${payload.field} = ${v === null ? '—' : fmt(v)} ${payload.unit}`
    }
    if (payload.model === 'points') {
      let best = -1
      let bestD = Infinity
      for (let i = 0; i < payload.points.length; i += 1) {
        const dx = payload.points[i][0] - wx
        const dy = payload.points[i][1] - wy
        const d = dx * dx + dy * dy
        if (d < bestD) { bestD = d; best = i }
      }
      if (best < 0) return ''
      const [px, py] = payload.points[best]
      return `x = ${fmt(px)} µm · y = ${fmt(py)} µm`
    }
    return ''
  }

  const factEntries = (readings, limit = 6) => Object.entries(readings || {})
    .filter(([, v]) => typeof v === 'number' || typeof v === 'string')
    .slice(0, limit)

  /* ---------------------------------------------------- service schemas */

  /** Flatten an object schema into scalar controls; nested objects become dotted paths. */
  function schemaFields(schema, prefix = [], out = []) {
    if (!schema || !schema.properties) return out
    for (const [key, child] of Object.entries(schema.properties)) {
      const path = prefix.concat(key)
      if (child.type === 'object' && child.properties) {
        schemaFields(child, path, out)
      } else if (['number', 'integer', 'string', 'boolean'].includes(child.type)) {
        const label = (prefix.length ? `${prefix.join('.')}.` : '') + (child.title || key)
        out.push({ ...child, path, key: path.join('.'), label })
      }
    }
    return out
  }

  function getPath(obj, path) {
    let cur = obj
    for (const key of path) {
      if (cur === null || typeof cur !== 'object') return undefined
      cur = cur[key]
    }
    return cur
  }

  function setPath(obj, path, value) {
    let cur = obj
    for (let i = 0; i < path.length - 1; i += 1) {
      if (cur[path[i]] === null || typeof cur[path[i]] !== 'object') cur[path[i]] = {}
      cur = cur[path[i]]
    }
    cur[path[path.length - 1]] = value
  }

  function defaultFieldValue(field) {
    if (field.default !== undefined) return field.default
    if (Array.isArray(field.enum) && field.enum.length) return field.enum[0]
    if (field.type === 'boolean') return false
    if (field.type === 'number' || field.type === 'integer') return field.minimum !== undefined ? field.minimum : 0
    return ''
  }

  function initialFieldValues(schema, existing) {
    const values = {}
    for (const field of schemaFields(schema)) {
      const current = existing ? getPath(existing, field.path) : undefined
      values[field.key] = current !== undefined ? current : defaultFieldValue(field)
    }
    return values
  }

  function paramsFromFieldValues(schema, values) {
    const out = {}
    for (const field of schemaFields(schema)) {
      let value = values[field.key]
      if (value === undefined) continue
      if (field.type === 'number' || field.type === 'integer') {
        value = Number(value)
        if (field.type === 'integer') value = Math.trunc(value)
      } else if (field.type === 'boolean') value = !!value
      else if (field.type === 'string') value = String(value)
      setPath(out, field.path, value)
    }
    return out
  }

  /* ------------------------------------------------------- image math */

  function fitScale(naturalWidth, naturalHeight, boxWidth, boxHeight) {
    const nw = Number(naturalWidth)
    const nh = Number(naturalHeight)
    const bw = Math.max(1, Number(boxWidth) || 1)
    const bh = Math.max(1, Number(boxHeight) || 1)
    if (!(nw > 0) || !(nh > 0)) return 1
    return Math.min(bw / nw, bh / nh)
  }

  /* ---------------------------------------------------------- transport */

  const getJson = async (url) => {
    try {
      const response = await fetch(url, { credentials: 'same-origin', headers: { accept: 'application/json' } })
      const body = await response.json().catch(() => null)
      return body
    } catch { return null }
  }

  const postJson = async (url, payload) => {
    try {
      const response = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const body = await response.json().catch(() => null)
      return body ?? { ok: false, state: 'failed', error: { code: 'HTTP_ERROR', message: `HTTP ${response.status}` } }
    } catch {
      return { ok: false, state: 'failed', error: { code: 'NETWORK_ERROR', message: 'The service catalog did not answer.' } }
    }
  }

  return {
    clamp, fmt, fmtShort, fmtFact, unitOf, token, theme, diverging, sequential,
    niceStep, ticks, padFor, buildGeometry, gridIndexOf, drawAxes, drawLegend,
    paint, probe, factEntries, schemaFields, getPath, setPath,
    defaultFieldValue, initialFieldValues, paramsFromFieldValues,
    fitScale, getJson, postJson,
  }
})()
