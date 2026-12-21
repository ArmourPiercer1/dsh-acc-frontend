/**
 * acc-frontend — DSH web client half.
 *
 * A **Sidebar page type**: the right-hand column can show an interactive view of
 * the newest `acc_show` result. It registers in two stages, exactly like a type
 * shipped by the host (`ui-sidebar-terminal`, `ui-sidebar-documentpreview` are
 * the live proofs):
 *
 *   1. `ctx.sidebarRightTabs.register(...)` — what the type is (kind `acc`, its
 *      chip title, and one entry box on the guide/开始 page). Nothing opens by
 *      itself: a session gets this tab only when the reader picks the entry or
 *      opens it from a tab action, and each session's layout remembers its own
 *      choice.
 *   2. `ctx.slots.register({ name: 'sidebar.right.pane.tab', key: <type id> })`
 *      — the tab body, which is the GUI itself: a canvas with wheel zoom, drag
 *      pan, double-click reset, a hover readout on the cell/point under the
 *      cursor, a colour bar with ticks, axis ticks in physical units, a result
 *      switcher, key readings and warnings.
 *
 * Plain hand-written bundle: it registers through `window.__ModuleLoader__` and
 * requires only `react`, exactly like a built client plugin. All copy goes
 * through the locale service; all colour comes from the shell's theme tokens
 * (`--dsw-*`). No embedded frame, no second HTTP origin, no absolute URL.
 *
 * The drawing core is a port of `viewer/index.html` (the standalone page served
 * at `/acc/view?id=…`) onto a React canvas that lives inside the sidebar; both
 * render the same `/acc/api/result/<id>/data` payload cell for cell.
 */
window.__ModuleLoader__.load({
  id: '@local/acc-frontend',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const NS = 'accFrontend'
    const TYPE_ID = '@local/acc-frontend'
    const KIND = 'acc'
    const POLL_MS = 3000

    /* ------------------------------------------------------------------ copy */

    const zh = {
      'tab.title': '加速器',
      'guide.title': '加速器结果视图',
      'guide.description': '交互查看 WarpX 场切片与 GPT 屏斑',
      'pane.title': '加速器结果',
      'state.ok': '就绪',
      'state.accepted': '渲染中',
      'state.failed': '被拒绝',
      'state.offline': '服务不可用',
      'state.empty': '还没有结果',
      'empty': '还没有结果。让 Agent 调一次 acc_show（WarpX 场切片或 GPT 屏斑），这里就会出现可交互的图。',
      'offline': '结果服务没有响应（/acc/api/results）。插件加载了，但本进程没有注册 web 路由。',
      'pending': '首帧渲染中，稍后会自己出现。',
      'hint': '滚轮缩放 · 拖拽平移 · 双击复位 · 悬停读数',
      'action.reset': '复位',
      'action.refresh': '刷新',
      'action.open': '独立页 ↗',
      'action.pick': '选择结果',
      'readings': '读数',
      'warnings': '提醒',
      'source': '来源',
    }
    const en = {
      'tab.title': 'Accelerator',
      'guide.title': 'Accelerator result view',
      'guide.description': 'Interactively inspect a WarpX field slice or a GPT screen spot',
      'pane.title': 'Accelerator result',
      'state.ok': 'ready',
      'state.accepted': 'rendering',
      'state.failed': 'rejected',
      'state.offline': 'service down',
      'state.empty': 'no result yet',
      'empty': 'No result yet. Ask the Agent to call acc_show (a WarpX slice or a GPT screen spot) and an interactive figure appears here.',
      'offline': 'The results service does not answer (/acc/api/results). The plugin loaded, but this process registered no web routes.',
      'pending': 'Rendering the first frame; it will appear on its own.',
      'hint': 'wheel to zoom · drag to pan · double-click to reset · hover to read',
      'action.reset': 'Reset',
      'action.refresh': 'Refresh',
      'action.open': 'Standalone ↗',
      'action.pick': 'Result',
      'readings': 'Readings',
      'warnings': 'Warnings',
      'source': 'Source',
    }

    /* ----------------------------------------------------------- formatting */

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

    /** Display unit for a span of metres. */
    const unitOf = (span) => {
      const a = Math.max(Math.abs(span[0]), Math.abs(span[1]))
      if (a < 1e-3) return { scale: 1e6, label: 'µm' }
      if (a < 1) return { scale: 1e3, label: 'mm' }
      return { scale: 1, label: 'm' }
    }

    /* --------------------------------------------------------------- canvas */

    /** A shell theme token, read off the canvas so it inherits the surrounding theme. */
    const token = (el, name, fallback) => {
      if (!el) return fallback
      const value = getComputedStyle(el).getPropertyValue(name).trim()
      return value || fallback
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

    /** Padding that keeps a narrow sidebar readable. */
    const padFor = (w, hgt) => (w < 420
      ? { left: 46, right: 10, top: 10, bottom: 76 }
      : { left: 62, right: 16, top: 14, bottom: 82 })

    /** Project world coordinates to canvas pixels for the current view. */
    function buildGeometry(payload, w, hgt, view) {
      // The grid model carries `extent`; a screen spot carries the same four
      // bounds as `range` (x min/max, y min/max) and no field colour range.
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
      const { frame, pad } = g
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
      void pad
    }

    /** The colour bar, in the band under the axes so it never covers field data. */
    function drawLegend(c, g, payload, colors, symmetric, cmin, cmax) {
      const narrow = g.boxW < 330
      const labelW = narrow ? 56 : 66
      const barH = 8
      // Anchor under the plot frame, not the canvas: a wide stage keeps the bar
      // visually attached to the data instead of drifting to the far left.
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

    /** Paint one frame of the payload at the current view. */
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
        // The raster is built in *device* pixels and blitted with drawImage:
        // putImageData ignores the canvas transform, so on a HiDPI screen a
        // CSS-pixel raster lands at half size in the top-left corner.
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
      } else {
        const pts = payload.points
        c.fillStyle = colors.accent
        for (let i = 0; i < pts.length; i += 1) {
          const p = g.project(pts[i][0], pts[i][1])
          if (p[0] < g.pad.left - 2 || p[0] > g.pad.left + g.boxW + 2) continue
          if (p[1] < g.pad.top - 2 || p[1] > g.pad.top + g.boxH + 2) continue
          c.fillRect(p[0] - 0.8, p[1] - 0.8, 1.6, 1.6)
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
        c.fillText(`${payload.screen.ref} @ z = ${fmt(payload.screen.position_m)} m`, g.pad.left + 8, g.pad.top + 14)
        c.fillText(
          `有效 ${counts.valid} / 共 ${counts.total}${counts.excluded ? ` · 排除 ${counts.excluded}` : ''}`,
          g.pad.left + 8, g.pad.top + 28,
        )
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

    /* ---------------------------------------------------------------- chrome */

    const S = {
      root: {
        display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0,
        boxSizing: 'border-box', padding: '10px 10px 8px', gap: '8px',
      },
      header: { display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 },
      titleRow: { display: 'flex', alignItems: 'baseline', gap: '8px', minWidth: 0 },
      title: {
        flex: '1 1 auto', minWidth: 0, fontSize: '12.5px', fontWeight: 600,
        color: 'var(--dsw-alias-label-primary)', overflow: 'hidden',
        textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      },
      chip: {
        flex: '0 0 auto', fontSize: '10.5px', lineHeight: '16px', padding: '0 6px',
        borderRadius: '999px', border: '1px solid var(--dsw-alias-border-l2)',
        color: 'var(--dsw-alias-label-secondary)',
      },
      chipOk: { color: 'var(--dsw-alias-state-success-primary)' },
      chipFail: { color: 'var(--dsw-alias-state-error-primary)' },
      chipWait: { color: 'var(--dsw-alias-state-warn-primary)' },
      toolbar: { display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 },
      select: {
        flex: '1 1 auto', minWidth: 0, maxWidth: '100%', height: '24px',
        fontSize: '11.5px', color: 'var(--dsw-alias-label-primary)',
        background: 'transparent', border: '1px solid var(--dsw-alias-border-l2)',
        borderRadius: '5px', padding: '0 4px',
      },
      button: {
        flex: '0 0 auto', height: '24px', padding: '0 8px', fontSize: '11.5px',
        color: 'var(--dsw-alias-label-primary)', background: 'transparent',
        border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '5px', cursor: 'pointer',
      },
      link: {
        flex: '0 0 auto', height: '24px', padding: '0 8px', fontSize: '11.5px',
        color: 'var(--dsw-alias-link)', background: 'transparent',
        border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '5px', cursor: 'pointer',
      },
      stage: {
        position: 'relative', flex: '1 1 auto', minHeight: '140px', minWidth: 0,
        border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '6px', overflow: 'hidden',
      },
      canvas: { display: 'block', width: '100%', height: '100%', cursor: 'grab', touchAction: 'none' },
      notice: {
        position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
        justifyContent: 'center', padding: '0 14px', textAlign: 'center', pointerEvents: 'none',
        fontSize: '11.5px', lineHeight: 1.5, color: 'var(--dsw-alias-label-secondary)',
      },
      hint: {
        flex: '0 0 auto', minHeight: '14px', fontSize: '10.5px', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        color: 'var(--dsw-alias-label-secondary)', overflow: 'hidden',
        textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      },
      facts: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: '1px 8px', fontSize: '10.5px', minWidth: 0 },
      factKey: { color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'nowrap' },
      factVal: {
        color: 'var(--dsw-alias-label-primary)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      },
      warn: {
        fontSize: '10.5px', lineHeight: 1.45, padding: '4px 6px', borderRadius: '4px',
        color: 'var(--dsw-alias-state-warn-label)',
        background: 'var(--dsw-alias-state-warn-tertiary)',
        border: '1px solid var(--dsw-alias-state-warn-secondary)',
      },
      err: {
        fontSize: '10.5px', lineHeight: 1.45, color: 'var(--dsw-alias-label-error)',
      },
      drawErr: {
        position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '0 14px', textAlign: 'center', fontSize: '11px', lineHeight: 1.5,
        color: 'var(--dsw-alias-label-error)', background: 'var(--dsw-alias-bg-layer-1)',
      },
      source: {
        fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', overflow: 'hidden',
        textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      },
    }

    const getJson = async (url) => {
      try {
        const response = await fetch(url, { credentials: 'same-origin', headers: { accept: 'application/json' } })
        const body = await response.json().catch(() => null)
        return body
      } catch {
        return null
      }
    }

    const factEntries = (readings) => Object.entries(readings || {})
      .filter(([, v]) => typeof v === 'number' || typeof v === 'string')
      .slice(0, 6)

    /** The tab body: the whole GUI. */
    function AccPane() {
      const [results, setResults] = useState([])
      const [picked, setPicked] = useState(null)
      const [online, setOnline] = useState(true)
      const [payload, setPayload] = useState(null)
      const [cursor, setCursor] = useState('')
      const [tick, setTick] = useState(0)
      const [drawError, setDrawError] = useState('')
      const canvasRef = useRef(null)
      const payloadRef = useRef(null)
      const geomRef = useRef(null)
      const viewRef = useRef({ zoom: 1, panX: 0, panY: 0 })
      const dragRef = useRef(null)
      const keyRef = useRef('')
      const t = useT()

      useEffect(() => {
        let alive = true
        const load = async () => {
          const body = await getJson('/acc/api/results?limit=8')
          if (!alive) return
          if (!body || body.ok !== true) { setOnline(false); return }
          setOnline(true)
          setResults(Array.isArray(body.results) ? body.results : [])
        }
        load()
        const timer = setInterval(load, POLL_MS)
        return () => { alive = false; clearInterval(timer) }
      }, [])

      const latestId = results.length > 0 ? results[0].id : null
      const chosen = picked && results.some((r) => r.id === picked) ? picked : latestId
      const record = useMemo(() => results.find((r) => r.id === chosen) ?? null, [results, chosen])
      const dataKey = record && record.state === 'ok'
        ? `${record.id}:${record.finishedAt || record.createdAt || ''}`
        : ''

      useEffect(() => {
        if (!dataKey) {
          payloadRef.current = null
          setPayload(null)
          return undefined
        }
        if (keyRef.current === dataKey) return undefined
        let alive = true
        ;(async () => {
          const body = await getJson(`/acc/api/result/${encodeURIComponent(record.id)}/data`)
          if (!alive) return
          keyRef.current = dataKey
          payloadRef.current = body && (body.model === 'grid' || body.model === 'points') ? body : null
          setPayload(payloadRef.current)
        })()
        return () => { alive = false }
      }, [dataKey, record])

      const repaint = useCallback(() => {
        try {
          const geometry = paint(canvasRef.current, payloadRef.current, viewRef.current)
          geomRef.current = geometry
          setDrawError('')
        } catch (error) {
          geomRef.current = null
          setDrawError(error instanceof Error ? error.message : String(error))
        }
      }, [])

      useEffect(() => { repaint() }, [payload, repaint, tick])

      useEffect(() => {
        const stage = canvasRef.current
        if (!stage || typeof ResizeObserver === 'undefined') return undefined
        const observer = new ResizeObserver(() => { repaint() })
        observer.observe(stage)
        return () => { observer.disconnect() }
      }, [repaint])

      useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return undefined
        const onDown = (event) => {
          if (!payloadRef.current) return
          dragRef.current = { x: event.clientX, y: event.clientY, panX: viewRef.current.panX, panY: viewRef.current.panY }
          canvas.style.cursor = 'grabbing'
          try { canvas.setPointerCapture(event.pointerId) } catch { /* not required */ }
        }
        const onMove = (event) => {
          const dragging = dragRef.current
          if (dragging) {
            viewRef.current.panX = dragging.panX + (event.clientX - dragging.x)
            viewRef.current.panY = dragging.panY + (event.clientY - dragging.y)
            repaint()
            return
          }
          if (!payloadRef.current) return
          const rect = canvas.getBoundingClientRect()
          setCursor(probe(payloadRef.current, geomRef.current, event.clientX - rect.left, event.clientY - rect.top))
        }
        const onUp = () => {
          dragRef.current = null
          canvas.style.cursor = 'grab'
        }
        const onWheel = (event) => {
          if (!payloadRef.current) return
          event.preventDefault()
          const rect = canvas.getBoundingClientRect()
          const mx = event.clientX - rect.left
          const my = event.clientY - rect.top
          const g = geomRef.current
          if (!g) return
          const [wx, wy] = g.unproject(mx, my)
          const factor = Math.exp(-event.deltaY * 0.0016)
          viewRef.current.zoom = clamp(viewRef.current.zoom * factor, 0.2, 200)
          const next = buildGeometry(payloadRef.current, canvas.clientWidth, canvas.clientHeight, viewRef.current)
          const [px, py] = next.project(wx, wy)
          viewRef.current.panX += mx - px
          viewRef.current.panY += my - py
          repaint()
        }
        const onLeave = () => { setCursor('') }
        const onDouble = () => {
          viewRef.current = { zoom: 1, panX: 0, panY: 0 }
          setCursor('')
          repaint()
        }
        canvas.addEventListener('pointerdown', onDown)
        canvas.addEventListener('pointermove', onMove)
        canvas.addEventListener('pointerup', onUp)
        canvas.addEventListener('pointercancel', onUp)
        canvas.addEventListener('pointerleave', onLeave)
        canvas.addEventListener('wheel', onWheel, { passive: false })
        canvas.addEventListener('dblclick', onDouble)
        return () => {
          canvas.removeEventListener('pointerdown', onDown)
          canvas.removeEventListener('pointermove', onMove)
          canvas.removeEventListener('pointerup', onUp)
          canvas.removeEventListener('pointercancel', onUp)
          canvas.removeEventListener('pointerleave', onLeave)
          canvas.removeEventListener('wheel', onWheel)
          canvas.removeEventListener('dblclick', onDouble)
        }
      }, [repaint])

      const resetView = () => {
        viewRef.current = { zoom: 1, panX: 0, panY: 0 }
        setCursor('')
        setTick((n) => n + 1)
      }

      const refresh = () => {
        keyRef.current = ''
        setTick((n) => n + 1)
      }

      const state = record ? record.state : online ? 'empty' : 'offline'
      const chipStyle = state === 'ok' ? { ...S.chip, ...S.chipOk }
        : state === 'failed' ? { ...S.chip, ...S.chipFail }
          : state === 'accepted' ? { ...S.chip, ...S.chipWait } : S.chip

      const notice = (() => {
        if (!online) return t('offline')
        if (!record) return t('empty')
        if (record.state === 'accepted') return t('pending')
        if (record.state === 'failed') return `${record.error?.code ?? 'RENDER_FAILED'}: ${record.error?.message ?? ''}`
        if (!payload) return t('pending')
        return null
      })()

      const facts = factEntries(record && record.readings)

      return h('div', { style: S.root, 'data-acc-pane': '' },
        h('div', { style: S.header },
          h('div', { style: S.titleRow },
            h('span', { style: S.title, title: record ? record.title : t('pane.title') },
              record ? record.title : t('pane.title')),
            h('span', { style: chipStyle, 'data-acc-state': state }, t(`state.${state}`)),
          ),
          h('div', { style: S.toolbar },
            results.length > 1
              ? h('select', {
                style: S.select,
                'aria-label': t('action.pick'),
                value: chosen ?? '',
                onChange: (event) => { setPicked(event.target.value); resetView() },
              }, results.map((item) => h('option', { key: item.id, value: item.id },
                `${item.id} · ${item.title}`)))
              : null,
            h('button', { type: 'button', style: S.button, onClick: resetView }, t('action.reset')),
            h('button', { type: 'button', style: S.button, onClick: refresh }, t('action.refresh')),
            record && record.state === 'ok'
              ? h('button', {
                type: 'button',
                style: S.link,
                onClick: () => { window.open(`/acc/view?id=${encodeURIComponent(record.id)}`, '_blank', 'noopener') },
              }, t('action.open'))
              : null,
          ),
        ),
        h('div', { style: S.stage },
          h('canvas', { ref: canvasRef, style: S.canvas, 'data-acc-canvas': '' }),
          notice ? h('div', { style: S.notice, 'data-acc-notice': '' }, notice) : null,
          drawError
            ? h('div', { style: S.drawErr, 'data-acc-draw-error': drawError }, `DRAW_FAILED: ${drawError}`)
            : null,
        ),
        h('div', { style: S.hint, 'data-acc-cursor': '' }, cursor || t('hint')),
        facts.length > 0
          ? h('div', { style: S.facts, 'data-acc-facts': '' },
            facts.flatMap(([key, value]) => [
              h('span', { key: `${key}-k`, style: S.factKey }, key),
              h('span', { key: `${key}-v`, style: S.factVal }, typeof value === 'number' ? fmt(value) : value),
            ]))
          : null,
        record && record.warnings && record.warnings.length > 0
          ? h('div', { style: S.warn, 'data-acc-warn': '' }, `${t('warnings')}: ${record.warnings.join(' · ')}`)
          : null,
        record && record.state === 'failed' && record.error
          ? h('div', { style: S.err, 'data-acc-error': record.error.code },
            `${record.error.code}: ${record.error.message}`)
          : null,
        record && record.sourceLabel
          ? h('div', {
            style: S.source,
            'data-acc-source': record.id,
            title: `${record.sourceRef} ${record.sourceVersion} ${record.sourceHash}`,
          }, `${t('source')}: ${record.sourceLabel} · ${record.sourceVersion} · ${String(record.sourceHash || '').slice(0, 8)}`)
          : null,
      )
    }

    /** The namespace-bound translate, shared through a module-level binding. */
    let translate = (key) => key
    const useT = () => translate

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'acc-frontend: dictionaries')
        const t = ctx.locale.bind(NS)
        translate = t

        // Stage one: the type itself. No `patterns`, so it is a page type opened
        // by kind; one guide entry puts a card on the 开始 page the reader can
        // pick. Nothing opens automatically — a session only grows this tab when
        // someone asks for it, and the choice persists in that session's layout.
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: TYPE_ID,
          kind: KIND,
          priority: 'extension',
          title: () => t('tab.title'),
          guide: [{
            id: 'open',
            order: 15,
            title: () => t('guide.title'),
            description: () => t('guide.description'),
          }],
        }), 'acc-frontend: tab type')

        // Stage two: the body, under the type's own id.
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: TYPE_ID,
          locale: NS,
          inject: () => ({}),
        }, AccPane)), 'acc-frontend: tab body')
      },
    }
  },
})
