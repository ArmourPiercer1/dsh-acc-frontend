/* Standalone viewer shell for /acc/view?id=.... Generated after core.js
 * with `const RESULT_ID` already declared by the page template. */
(() => {
  'use strict'
  const app = document.getElementById('app')
  const WIDE_BREAKPOINT = 680

  const state = {
    id: RESULT_ID,
    item: null,
    payload: null,
    error: null,
    loading: true,
    wide: false,
    activePubRef: null,
    services: null,
    servicesFor: null,
  }
  const visualByPub = new Map()
  let visual = { subIndex: 0, view: { mode: 'fit', scale: 1, panX: 0, panY: 0 }, singleMode: false }
  let settleTimer = null

  const isFigure = (item) => item && (item.kind === 'image' || item.kind === 'figure_group')
  const cloneVisual = (value) => ({
    subIndex: value.subIndex,
    view: { ...value.view },
    singleMode: !!value.singleMode,
  })
  const saveVisual = () => {
    if (state.activePubRef) visualByPub.set(state.activePubRef, cloneVisual(visual))
  }
  const safeAsset = (url) => (typeof url === 'string' && url.startsWith('/acc/api/assets/') ? url : '')
  const kindText = (item) => ({ native_view: '原生视图', image: '图片', figure_group: '图组', result: '结果' }[item.kind] ?? '结果')
  const stateText = (item) => {
    if (!item) return ''
    if (item.kind === 'result') return '无预览'
    return { ok: '就绪', accepted: '渲染中', failed: '失败', unavailable: '不可用' }[item.state] ?? item.state ?? ''
  }
  const stateClass = (item) => {
    if (!item) return ''
    if (item.kind === 'result') return 'info'
    if (item.state === 'ok') return 'ok'
    if (item.state === 'failed') return 'fail'
    if (item.state === 'accepted') return 'wait'
    return 'info'
  }
  const sourceText = (item) => {
    if (isFigure(item)) {
      const refs = Array.isArray(item.sourceRefs) ? item.sourceRefs : []
      return refs.length ? `来源: ${refs.join(', ')}` : '未关联运行'
    }
    const parts = []
    if (item?.sourceLabel) parts.push(item.sourceLabel)
    if (item?.sourceVersion) parts.push(item.sourceVersion)
    return parts.length ? `来源: ${parts.join(' · ')}` : '未关联运行'
  }
  const pubIdOf = (item) => (item?.publicationRef ? String(item.publicationRef).split('/').pop() : null)
  const fmt = (v) => AccCore.fmt(v)
  const shortHash = (hash) => String(hash ?? '').replace(/^sha256:/, '').slice(0, 10)

  /* --------------------------------------------------------- DOM helpers */

  function append(parent, child) {
    if (child === null || child === undefined || child === false) return
    if (Array.isArray(child)) { for (const item of child) append(parent, item); return }
    if (child instanceof Node) { parent.appendChild(child); return }
    parent.appendChild(document.createTextNode(String(child)))
  }

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag)
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) {
        if (value === undefined || value === null || value === false) continue
        if (key === 'style' && typeof value === 'object') {
          for (const [styleKey, styleValue] of Object.entries(value)) {
            if (styleKey.startsWith('--')) node.style.setProperty(styleKey, styleValue)
            else node.style[styleKey] = styleValue
          }
        } else if (key === 'class') {
          node.className = value
        } else if (key === 'text') {
          node.textContent = value
        } else if (key === 'on' && typeof value === 'object') {
          for (const [eventName, handler] of Object.entries(value)) node.addEventListener(eventName, handler)
        } else if (key === 'disabled' || key === 'checked' || key === 'hidden' || key === 'open') {
          node[key] = !!value
        } else if (key.includes('-') || key.startsWith('aria')) {
          node.setAttribute(key, value === true ? '' : String(value))
        } else if (key in node) {
          try { node[key] = value } catch { node.setAttribute(key, String(value)) }
        } else {
          node.setAttribute(key, value === true ? '' : String(value))
        }
      }
    }
    append(node, children.length === 1 ? children[0] : children)
    return node
  }

  function button(text, attrs, onClick) {
    return el('button', {
      type: 'button', class: 'acc-btn', text,
      ...(attrs ?? {}),
      on: { ...((attrs && attrs.on) ?? {}), ...(onClick ? { click: onClick } : {}) },
    })
  }

  async function getJson(url) {
    try {
      const response = await fetch(url, { credentials: 'same-origin', headers: { accept: 'application/json' } })
      return await response.json().catch(() => null)
    } catch { return null }
  }

  async function postJson(url, payload) {
    try {
      const response = await fetch(url, {
        method: 'POST', credentials: 'same-origin',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      return await response.json().catch(() => null)
    } catch { return null }
  }

  function openId(id) {
    if (!id) return
    state.id = id
    try { window.history.replaceState(null, '', `/acc/view?id=${encodeURIComponent(id)}`) } catch { /* history may be restricted */ }
    load(id)
  }

  /* --------------------------------------------------------------- header */

  function buildHeader() {
    const item = state.item
    const title = item ? (item.title || '未命名') : (state.loading ? '读取中…' : 'acc · 交互视图')
    const chips = []
    if (item) {
      chips.push(el('span', { class: `acc-chip ${item.kind === 'image' || item.kind === 'figure_group' ? 'info' : ''}`, 'data-acc-kind': item.kind, text: kindText(item) }))
      chips.push(el('span', { class: `acc-chip ${stateClass(item)}`, 'data-acc-state': item.state ?? '', text: stateText(item) }))
      if (isFigure(item) && item.latestVersion > item.version) {
        chips.push(el('span', { class: 'acc-chip wait', 'data-acc-newer-version': String(item.latestVersion), text: `新版本 v${item.latestVersion} 可用 · 当前仍查看此版` }))
      }
    }
    const titleRow = el('div', { class: 'acc-title-row' },
      el('h1', { class: 'acc-title', 'data-acc-title': '', text: title }), chips)

    const meta = []
    if (item && isFigure(item)) {
      const count = item.figures?.length ?? 0
      const safeIndex = Math.min(Math.max(0, visual.subIndex), Math.max(0, count - 1))
      meta.push(el('span', { text: `版本 v${item.version}${item.version === item.latestVersion ? ' · 最新' : ''}${item.type === 'figure_group' ? ` · 组内 ${safeIndex + 1} / ${count}` : ''}` }))
      meta.push(el('span', { 'data-acc-source': item.id, text: sourceText(item) }))
    } else if (item && item.kind === 'native_view') {
      const renderer = item.renderer ? `${item.renderer.id}@${item.renderer.version}` : ''
      meta.push(el('span', { text: item.preset ? `${item.preset}${item.processor ? ` · ${item.processor.id}@${item.processor.version}` : ''}${renderer ? ` → ${renderer}` : ''}` : renderer }))
      meta.push(el('span', { 'data-acc-source': item.id, text: item.sourceLabel ? `${sourceText(item)} · ${shortHash(item.sourceHash)}` : (item.sourceRef ? `来源: ${item.sourceRef} · ${item.sourceVersion || ''}` : '未关联运行') }))
    } else if (item && item.kind === 'result') {
      meta.push(el('span', { text: '未预览 · 没有可用展示服务' }))
    }

    let versionRow = null
    if (item && isFigure(item) && item.latestVersion > 1 && pubIdOf(item)) {
      const pubId = pubIdOf(item)
      const buttons = []
      for (let n = 1; n <= item.latestVersion; n += 1) {
        const active = n === item.version
        buttons.push(el('button', {
          type: 'button', class: `acc-version-btn${active ? ' active' : ''}`,
          'data-acc-version-chip': String(n), 'aria-pressed': active ? 'true' : 'false',
          text: `v${n}${n === item.latestVersion ? ' · 最新' : ''}`,
          title: `版本 v${n}`,
          on: { click: () => { if (!active) openId(`${pubId}-v${n}`) } },
        }))
      }
      versionRow = el('div', { class: 'acc-versions', 'data-acc-versions': item.publicationRef ?? '' }, el('span', { text: '版本:' }), buttons)
    }

    return el('header', { class: 'acc-header' },
      titleRow,
      meta.length ? el('div', { class: 'acc-meta', 'data-acc-meta': '' }, meta) : null,
      versionRow,
      el('div', { id: 'acc-menus', class: 'acc-menus' }))
  }

  /* ------------------------------------------------------------- services */

  function fieldControl(field, value, onChange, disabled) {
    const id = `acc-f-${Math.random().toString(36).slice(2)}`
    if (field.type === 'boolean') {
      const input = el('input', { type: 'checkbox', checked: !!value, disabled: !!disabled })
      input.addEventListener('change', () => onChange(input.checked))
      return el('label', { class: 'acc-field' }, el('span', { text: field.label }), input)
    }
    if (Array.isArray(field.enum) && field.enum.length) {
      const select = el('select', { disabled: !!disabled }, field.enum.map((option) => el('option', { value: String(option), selected: String(option) === String(value), text: String(option) })))
      select.addEventListener('change', () => {
        const found = field.enum.find((option) => String(option) === select.value)
        onChange(found ?? select.value)
      })
      return el('label', { class: 'acc-field' }, el('span', { text: field.label }), select)
    }
    if (field.type === 'number' || field.type === 'integer') {
      const hasRange = field.minimum !== undefined && field.maximum !== undefined
      const input = el('input', {
        type: hasRange ? 'range' : 'number', min: field.minimum, max: field.maximum,
        step: field.type === 'integer' ? 1 : (hasRange ? 0.5 : 'any'),
        value: Number.isFinite(Number(value)) ? Number(value) : '',
        disabled: !!disabled,
      })
      const readout = hasRange ? el('span', { text: String(Number(value)) }) : null
      input.addEventListener('input', () => {
        const next = input.value === '' ? '' : Number(input.value)
        if (readout) readout.textContent = String(Number(Number(next).toFixed(2)))
        onChange(next)
      })
      return el('label', { class: 'acc-field' }, el('span', { text: field.label }), input, readout)
    }
    const input = el('input', { type: 'text', value: value === undefined ? '' : String(value), disabled: !!disabled })
    input.addEventListener('input', () => onChange(input.value))
    void id
    return el('label', { class: 'acc-field' }, el('span', { text: field.label }), input)
  }

  function buildServiceMenu(kind, label, services, item, existing) {
    const details = el('details', { class: 'acc-menu', 'data-acc-service-menu': kind })
    details.appendChild(el('summary', { text: label }))
    const body = el('div', { class: 'acc-menu-body' })
    details.appendChild(body)
    for (const service of services) {
      if (!service.available) {
        body.appendChild(el('div', { class: 'acc-menu-service', 'data-acc-service-unavailable': `${service.id}@${service.version}` },
          el('strong', { text: `${service.title} · ${service.id}@${service.version}` }),
          el('span', { class: 'acc-menu-muted', text: `${service.reason ?? 'CAPABILITY_MISMATCH'}: ${service.reasonMessage ?? '需要其他输入'}` })))
        continue
      }
      const form = el('div', { class: 'acc-menu-service', 'data-acc-service-form': `${service.id}@${service.version}` })
      form.appendChild(el('strong', { text: `${service.title} · ${service.id}@${service.version}` }))
      const fields = AccCore.schemaFields(service.parameters)
      const match = existing && existing.service && existing.service.id === service.id && existing.service.version === service.version
      const values = AccCore.initialFieldValues(service.parameters, match ? existing.params : undefined)
      if (fields.length === 0) form.appendChild(el('span', { class: 'acc-menu-muted', text: '此服务没有可调参数。' }))
      for (const field of fields) {
        form.appendChild(fieldControl(field, values[field.key], (value) => { values[field.key] = value }))
      }
      const errorLine = el('span', { class: 'acc-menu-muted', 'data-acc-service-error': '' })
      const apply = button('应用', { 'data-acc-apply-service': `${service.id}@${service.version}` })
      apply.addEventListener('click', async () => {
        apply.disabled = true
        errorLine.textContent = '运行中…'
        const params = AccCore.paramsFromFieldValues(service.parameters, values)
        const response = await postJson('/acc/api/invoke', {
          serviceId: service.id, version: service.version, inputRef: item.resultRef, params,
        })
        if (response && response.ok) {
          const target = response.viewId ?? response.resultId
          if (target) openId(target)
        } else {
          apply.disabled = false
          const err = response?.error ?? { code: 'SERVICE_FAILED', message: '' }
          errorLine.textContent = `${err.code}: ${err.message}`
        }
      })
      form.appendChild(apply)
      form.appendChild(errorLine)
      body.appendChild(form)
    }
    return details
  }

  async function loadMenus(item) {
    if (!item || item.kind !== 'native_view' || item.state !== 'ok' || !item.resultRef) return
    const body = await getJson(`/acc/api/services?inputRef=${encodeURIComponent(item.resultRef)}`)
    if (!body || body.ok !== true) return
    if (!state.item || state.item.id !== item.id) return
    state.services = Array.isArray(body.services) ? body.services : []
    state.servicesFor = item.id
    fillMenus(item)
  }

  function fillMenus(item) {
    const mount = document.getElementById('acc-menus')
    if (!mount || state.servicesFor !== item.id) return
    mount.textContent = ''
    const installed = state.services.filter((service) => service.enabled !== false)
    const renderers = installed.filter((service) => service.kind === 'renderer')
    const processors = installed.filter((service) => service.kind === 'processor')
    if (renderers.length > 0) {
      const existing = item.renderer ? { service: item.renderer, params: item.rendererParams } : null
      mount.appendChild(buildServiceMenu('renderer', '展示', renderers, item, existing))
    }
    if (processors.some((service) => service.available)) {
      mount.appendChild(buildServiceMenu('processor', '后处理', processors, item, null))
    }
  }

  /* ---------------------------------------------------------------- stages */

  function noticeNode(text, error) {
    return el('div', { class: `acc-notice${error ? ' error' : ''}`, 'data-acc-notice': error ? '' : '', 'data-acc-error': error ? (error.code ?? '') : undefined, text: error ? `${error.code ?? 'ERROR'}: ${error.message ?? ''}` : text })
  }

  function buildFigureGrid(detail) {
    const figures = detail.figures ?? []
    const columns = AccCore.clamp(Number(detail.columns) || 2, 1, 4)
    const safeIndex = Math.min(Math.max(0, visual.subIndex), Math.max(0, figures.length - 1))
    const empties = (columns - (figures.length % columns)) % columns
    const grid = el('div', { class: 'acc-grid', 'data-acc-group-grid': '', 'data-acc-columns': String(columns), style: { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } })
    figures.forEach((figure, index) => {
      const img = el('img', { src: safeAsset(figure.thumbnailUrl), alt: figure.title || '', draggable: false })
      img.addEventListener('error', () => { img.style.visibility = 'hidden' })
      grid.appendChild(el('button', {
        type: 'button', class: `acc-grid-cell${index === safeIndex ? ' active' : ''}`,
        'data-acc-grid-cell': String(index), 'data-acc-grid-active': index === safeIndex ? 'true' : 'false',
        title: figure.title || `第 ${index + 1} 张`,
        on: {
          click: () => {
            if (index !== safeIndex) visual.view = { mode: 'fit', scale: 1, panX: 0, panY: 0 }
            visual.subIndex = index
            visual.singleMode = true
            saveVisual()
            render()
          },
        },
      }, el('span', { class: 'acc-grid-img-wrap' }, img),
      el('span', { class: 'acc-grid-caption', text: `${index + 1} / ${figures.length}${figure.title ? ` · ${figure.title}` : ''}` })))
    })
    for (let i = 0; i < empties; i += 1) grid.appendChild(el('div', { class: 'acc-grid-empty', 'aria-hidden': 'true' }))
    return el('div', { class: 'acc-grid-shell' }, grid)
  }

  function buildSingleFigure(detail, figure, safeIndex) {
    const figures = detail.figures ?? []
    const count = figures.length
    const naturalW = Number(figure.width) > 0 ? Number(figure.width) : 640
    const naturalH = Number(figure.height) > 0 ? Number(figure.height) : 480
    const area = el('div', { class: 'acc-image-area', 'data-acc-image-area': '' })
    const img = el('img', {
      class: 'acc-image', 'data-acc-image': '', alt: figure.title || '', draggable: false,
      src: safeAsset(figure.originalUrl),
      style: { width: `${naturalW}px`, height: `${naturalH}px` },
    })
    const badge = el('span', { class: 'acc-zoom-badge', text: '100%' })
    const imageError = el('div', { class: 'acc-image-error', 'data-acc-image-error': '', text: '图片无法加载。', hidden: true })
    img.addEventListener('error', () => { img.style.display = 'none'; badge.hidden = true; imageError.hidden = false })
    area.append(img, badge, imageError)

    let box = { w: 0, h: 0 }
    const baseScale = () => AccCore.fitScale(naturalW, naturalH, box.w || 1, box.h || 1)
    const shownScale = () => (visual.view.mode === 'fit' ? baseScale() : visual.view.scale)
    const pctEl = el('span', { class: 'acc-pct', 'data-acc-pct': '' })
    const applyTransform = () => {
      const scale = shownScale()
      const view = visual.view
      img.style.transform = `translate(calc(-50% + ${view.panX}px), calc(-50% + ${view.panY}px)) scale(${scale})`
      const pct = `${Math.round(scale * 100)}%`
      badge.textContent = pct
      pctEl.textContent = pct
      saveVisual()
    }
    const setView = (next) => { visual.view = { ...next }; applyTransform() }
    const measure = () => {
      box = { w: area.clientWidth, h: area.clientHeight }
      applyTransform()
    }
    const zoomTo = (nextScale, anchorX = 0, anchorY = 0) => {
      const current = shownScale()
      if (!(current > 0)) return
      const base = baseScale()
      const clamped = AccCore.clamp(nextScale, Math.max(base * 0.1, 0.01), Math.max(base * 32, 20))
      const ratio = clamped / current
      setView({
        mode: 'manual', scale: clamped,
        panX: visual.view.panX * ratio + anchorX * (1 - ratio),
        panY: visual.view.panY * ratio + anchorY * (1 - ratio),
      })
    }

    area.addEventListener('wheel', (event) => {
      event.preventDefault()
      const current = shownScale()
      if (!(current > 0)) return
      const rect = area.getBoundingClientRect()
      const px = event.clientX - rect.left - rect.width / 2
      const py = event.clientY - rect.top - rect.height / 2
      const factor = Math.exp(-event.deltaY * 0.0015)
      zoomTo(current * factor, px, py)
    }, { passive: false })
    let drag = null
    area.addEventListener('pointerdown', (event) => {
      if (event.button !== undefined && event.button !== 0) return
      drag = { x: event.clientX, y: event.clientY, panX: visual.view.panX, panY: visual.view.panY, scale: shownScale() }
      area.classList.add('dragging')
      try { area.setPointerCapture(event.pointerId) } catch { /* optional */ }
    })
    area.addEventListener('pointermove', (event) => {
      if (!drag) return
      setView({
        mode: 'manual', scale: drag.scale,
        panX: drag.panX + (event.clientX - drag.x),
        panY: drag.panY + (event.clientY - drag.y),
      })
    })
    const endDrag = () => { drag = null; area.classList.remove('dragging') }
    area.addEventListener('pointerup', endDrag)
    area.addEventListener('pointercancel', endDrag)
    area.addEventListener('dblclick', () => setView({ mode: 'fit', scale: 1, panX: 0, panY: 0 }))

    const controls = el('div', { class: 'acc-controls', 'data-acc-image-controls': '' })
    if (detail.kind === 'figure_group' && state.wide && visual.singleMode) {
      controls.appendChild(button('返回图组', { 'data-acc-back-to-group': '' }, () => {
        visual.singleMode = false
        saveVisual()
        render()
      }))
    }
    controls.appendChild(button('−', { title: '缩小', 'data-acc-zoom-out': '' }, () => zoomTo(shownScale() / 1.25)))
    controls.appendChild(button('适应窗口', { 'data-acc-fit': '' }, () => setView({ mode: 'fit', scale: 1, panX: 0, panY: 0 })))
    controls.appendChild(button('原始像素', { 'data-acc-original': '' }, () => setView({ mode: 'manual', scale: 1, panX: 0, panY: 0 })))
    controls.appendChild(button('+', { title: '放大', 'data-acc-zoom-in': '' }, () => zoomTo(shownScale() * 1.25)))
    const captionText = count > 1
      ? `组内 ${safeIndex + 1} / ${count}${figure.title ? ` · ${figure.title}` : ''}`
      : (figure.title || '')
    controls.append(el('span', { class: 'acc-caption', text: captionText }), pctEl)

    let thumbs = null
    if (count > 1) {
      thumbs = el('div', { class: 'acc-thumbs', 'data-acc-thumbs': '' })
      figures.forEach((item, index) => {
        const thumbImg = el('img', { src: safeAsset(item.thumbnailUrl), alt: '', draggable: false })
        thumbImg.addEventListener('error', () => { thumbImg.style.visibility = 'hidden' })
        thumbs.appendChild(el('button', {
          type: 'button', class: `acc-thumb${index === safeIndex ? ' active' : ''}`,
          title: item.title || `第 ${index + 1} 张`, 'data-acc-group-thumb': String(index),
          'aria-pressed': index === safeIndex ? 'true' : 'false',
          on: {
            click: () => {
              if (index !== safeIndex) visual.view = { mode: 'fit', scale: 1, panX: 0, panY: 0 }
              visual.subIndex = index
              saveVisual()
              render()
            },
          },
        }, thumbImg))
      })
    }

    const node = el('div', { class: 'acc-figure-stage', 'data-acc-figure-stage': '' }, area, thumbs, controls)
    const schedule = () => {
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(measure)
      else setTimeout(measure, 0)
    }
    schedule()
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => measure())
      observer.observe(area)
    }
    return node
  }

  function buildNativeStage(item) {
    const canvas = el('canvas', { 'data-acc-canvas': '' })
    const drawError = el('div', { class: 'acc-image-error', 'data-acc-draw-error': '', hidden: true })
    const wrap = el('div', { class: 'acc-native-wrap' }, canvas, drawError)
    const hint = el('span', { class: 'acc-caption', 'data-acc-cursor': '', text: '滚轮缩放 · 拖拽平移 · 双击复位 · 悬停读数' })
    const resetButton = button('复位', {}, () => {
      view = { zoom: 1, panX: 0, panY: 0 }
      hint.textContent = '滚轮缩放 · 拖拽平移 · 双击复位 · 悬停读数'
      draw()
    })
    const controls = el('div', { class: 'acc-controls' }, resetButton, hint)
    const node = el('div', { class: 'acc-figure-stage', 'data-acc-native-stage': '' }, wrap, controls)
    const payload = state.payload
    let view = { zoom: 1, panX: 0, panY: 0 }
    let geometry = null
    let drag = null
    const draw = () => {
      try {
        geometry = AccCore.paint(canvas, payload, view)
        drawError.hidden = true
      } catch (error) {
        geometry = null
        drawError.hidden = false
        drawError.textContent = `DRAW_FAILED: ${error instanceof Error ? error.message : String(error)}`
      }
    }
    const onMove = (event) => {
      if (drag) {
        view.panX = drag.panX + (event.clientX - drag.x)
        view.panY = drag.panY + (event.clientY - drag.y)
        draw()
        return
      }
      const rect = canvas.getBoundingClientRect()
      const text = AccCore.probe(payload, geometry, event.clientX - rect.left, event.clientY - rect.top)
      hint.textContent = text || '滚轮缩放 · 拖拽平移 · 双击复位 · 悬停读数'
    }
    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== undefined && event.button !== 0) return
      drag = { x: event.clientX, y: event.clientY, panX: view.panX, panY: view.panY }
      canvas.style.cursor = 'grabbing'
      try { canvas.setPointerCapture(event.pointerId) } catch { /* optional */ }
    })
    canvas.addEventListener('pointermove', onMove)
    const stopDrag = () => { drag = null; canvas.style.cursor = 'grab' }
    canvas.addEventListener('pointerup', stopDrag)
    canvas.addEventListener('pointercancel', stopDrag)
    canvas.addEventListener('pointerleave', () => { hint.textContent = '滚轮缩放 · 拖拽平移 · 双击复位 · 悬停读数' })
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault()
      if (!geometry) return
      const rect = canvas.getBoundingClientRect()
      const mx = event.clientX - rect.left
      const my = event.clientY - rect.top
      const [wx, wy] = geometry.unproject(mx, my)
      const factor = Math.exp(-event.deltaY * 0.0016)
      view.zoom = AccCore.clamp(view.zoom * factor, 0.2, 200)
      const next = AccCore.buildGeometry(payload, canvas.clientWidth, canvas.clientHeight, view)
      const [px, py] = next.project(wx, wy)
      view.panX += mx - px
      view.panY += my - py
      draw()
    }, { passive: false })
    canvas.addEventListener('dblclick', () => {
      view = { zoom: 1, panX: 0, panY: 0 }
      hint.textContent = '滚轮缩放 · 拖拽平移 · 双击复位 · 悬停读数'
      draw()
    })
    const schedule = () => {
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(draw)
      else setTimeout(draw, 0)
    }
    schedule()
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => draw())
      observer.observe(wrap)
    }
    void item
    return node
  }

  function buildInfo() {
    const item = state.item
    const cards = []
    if (item && item.kind === 'native_view') {
      const entries = AccCore.factEntries(item.readings)
      if (entries.length > 0) {
        const dl = el('dl', { class: 'acc-readings' })
        for (const [key, value] of entries) {
          dl.append(el('dt', { text: key }), el('dd', { text: AccCore.fmtFact(value) }))
        }
        cards.push(el('div', { class: 'acc-card', 'data-acc-facts': '' }, el('h2', { text: '关键读数' }), dl))
      }
      if (item.renderer) {
        const params = item.rendererParams && Object.keys(item.rendererParams).length
          ? Object.entries(item.rendererParams).map(([key, value]) => `${key}=${typeof value === 'number' ? fmt(value) : String(value)}`).join(', ')
          : '默认参数'
        cards.push(el('div', { class: 'acc-card', 'data-acc-renderer': item.renderer.id }, el('h2', { text: '展示服务' }),
          el('div', { class: 'acc-source', text: `${item.renderer.id}@${item.renderer.version} · ${params}` })))
      }
      if (item.sourceRef) {
        cards.push(el('div', { class: 'acc-card', 'data-acc-provenance': '' }, el('h2', { text: '来源' }),
          el('div', { class: 'acc-source', text: `${item.sourceRef} · ${item.sourceVersion ?? ''} · ${shortHash(item.sourceHash)}` })))
      }
    }
    if (item && Array.isArray(item.warnings) && item.warnings.length > 0) {
      cards.push(el('div', { class: 'acc-card acc-warn', 'data-acc-warn': '' }, el('h2', { text: '提醒' }), el('div', { text: item.warnings.join(' · ') })))
    }
    if (item && item.error) {
      const err = item.error
      cards.push(el('div', { class: 'acc-card acc-err', 'data-acc-error': err.code ?? '' }, el('div', { text: `${err.code ?? 'ERROR'}: ${err.message ?? ''}` })))
    }
    return el('div', { class: 'acc-info', 'data-acc-info': '' }, cards)
  }

  function buildStage() {
    const item = state.item
    if (!item) {
      if (state.error) return noticeNode('', state.error)
      return noticeNode('正在读取结果…')
    }
    if (item.unavailable || item.kind === 'result') return noticeNode('已生成，当前无法预览：没有可用的展示服务。')
    if (item.kind === 'native_view') {
      if (item.state === 'accepted') return noticeNode('渲染中，稍后会自动刷新。')
      if (item.state === 'failed') {
        const err = item.error ?? { code: 'RENDER_FAILED', message: '' }
        return noticeNode('', err)
      }
      if (state.payload) return buildNativeStage(item)
      return noticeNode('', { code: 'DATA_UNAVAILABLE', message: '原生视图的数据读取失败。' })
    }
    if (isFigure(item)) {
      if (item.state !== 'ok') {
        const err = item.error ?? { code: 'ASSET_MISSING', message: '原图或缩略图缺失，该版本暂不可预览。' }
        return noticeNode('', err)
      }
      const figures = item.figures ?? []
      if (figures.length === 0) return noticeNode('', { code: 'FIGURE_GROUP_EMPTY', message: '图组没有可显示的图片。' })
      if (item.kind === 'figure_group' && state.wide && !visual.singleMode) return buildFigureGrid(item)
      const safeIndex = Math.min(Math.max(0, visual.subIndex), Math.max(0, figures.length - 1))
      return buildSingleFigure(item, figures[safeIndex], safeIndex)
    }
    return noticeNode('结果当前不可用。')
  }

  function render() {
    const header = buildHeader()
    const main = el('main', { class: 'acc-main' },
      el('div', { class: 'acc-stage', 'data-acc-stage': '' }, buildStage()),
      buildInfo())
    app.replaceChildren(header, main)
    const item = state.item
    if (item && item.kind === 'native_view' && item.state === 'ok') fillMenus(item)
  }

  /* ---------------------------------------------------------------- load */

  async function load(id) {
    if (settleTimer) { clearTimeout(settleTimer); settleTimer = null }
    state.id = id
    state.loading = true
    state.item = null
    state.payload = null
    state.error = null
    state.services = null
    state.servicesFor = null
    render()
    const body = await getJson(`/acc/api/result/${encodeURIComponent(id)}`)
    if (state.id !== id) return
    if (!body || body.ok !== true) {
      state.loading = false
      state.error = body?.error ?? { code: 'RESULT_UNAVAILABLE', message: '结果当前不可用。' }
      render()
      return
    }
    const item = body.result
    let payload = null
    if (item.kind === 'native_view' && item.state === 'ok') {
      const data = await getJson(`/acc/api/result/${encodeURIComponent(id)}/data`)
      if (state.id !== id) return
      payload = data && (data.model === 'grid' || data.model === 'points') ? data : null
    }
    state.item = item
    state.payload = payload
    state.loading = false
    if (isFigure(item)) {
      if (state.activePubRef !== item.publicationRef) {
        state.activePubRef = item.publicationRef
        visual = cloneVisual(visualByPub.get(item.publicationRef) ?? { subIndex: 0, view: { mode: 'fit', scale: 1, panX: 0, panY: 0 }, singleMode: false })
        visual.subIndex = Math.max(0, Math.min(visual.subIndex, Math.max(0, (item.figureCount ?? 1) - 1)))
      }
    } else {
      state.activePubRef = null
    }
    render()
    if (item.kind === 'native_view' && item.state === 'ok') loadMenus(item)
    if (item.kind === 'native_view' && item.state === 'accepted') {
      settleTimer = setTimeout(() => { if (state.id === id) load(id) }, 2000)
    }
  }

  function updateWide() {
    const wide = app.clientWidth >= WIDE_BREAKPOINT
    if (wide === state.wide) return
    state.wide = wide
    if (state.item && isFigure(state.item)) render()
  }

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(updateWide)
    observer.observe(app)
  } else {
    window.addEventListener('resize', updateWide)
  }
  state.wide = app.clientWidth >= WIDE_BREAKPOINT
  load(state.id)
})()
