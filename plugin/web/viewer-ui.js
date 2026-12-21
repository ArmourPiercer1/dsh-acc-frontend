/* Standalone /acc/view?id=... mount for the shared workspace. RESULT_ID is
 * supplied by the page template before this file. */
(() => {
  'use strict'
  const host = document.getElementById('app')
  if (!host) return
  const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' })
  const mount = document.createElement('div')
  mount.className = 'acc-ws'
  mount.style.height = '100%'
  mount.style.minHeight = '0'
  shadow.appendChild(mount)
  const t = (key) => AccWorkspace.texts.zh[key] ?? key
  AccWorkspace.mount({
    root: mount,
    t,
    standalone: true,
    initialId: RESULT_ID,
    onSelect: (id) => {
      try {
        const next = `/acc/view?id=${encodeURIComponent(id)}`
        if (`${window.location.pathname}${window.location.search}` !== next) window.history.replaceState(null, '', next)
      } catch { /* history may be restricted */ }
    },
  })
})()
