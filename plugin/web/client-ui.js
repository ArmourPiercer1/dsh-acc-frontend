/* React shell for the DSH right-sidebar page tab. The shared workspace owns the
 * v6-style three-column UI and talks only to the public /acc/api routes. */
const NS = 'accFrontend'
const TYPE_ID = '@local/acc-frontend'
const KIND = 'acc'

const zh = AccWorkspace.texts.zh
const en = AccWorkspace.texts.en
let translate = (key) => key
const useT = () => translate

function AccPane() {
  const t = useT()
  const hostRef = useRef(null)
  const tRef = useRef(t)
  tRef.current = t

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' })
    shadow.innerHTML = ''
    const mount = document.createElement('div')
    mount.className = 'acc-ws'
    mount.style.height = '100%'
    mount.style.minHeight = '0'
    shadow.appendChild(mount)
    const workspace = AccWorkspace.mount({
      root: mount,
      t: (key) => tRef.current(key),
      standalone: false,
    })
    return () => {
      try { workspace.destroy() } catch { /* optional */ }
      shadow.innerHTML = ''
    }
  }, [])

  return h('div', {
    ref: hostRef,
    style: { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 },
  })
}

const accClientModule = {
  inject: ['slots', 'locale', 'sidebarRightTabs'],
  apply(ctx) {
    ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'acc-frontend: dictionaries')
    translate = ctx.locale.bind(NS)

    ctx.effect(() => ctx.sidebarRightTabs.register({
      id: TYPE_ID,
      kind: KIND,
      priority: 'extension',
      title: () => translate('tab.title'),
      guide: [{
        id: 'open',
        order: 15,
        title: () => translate('guide.title'),
        description: () => translate('guide.description'),
      }],
    }), 'acc-frontend: tab type')

    ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
      name: 'sidebar.right.pane.tab',
      key: TYPE_ID,
      locale: NS,
      inject: () => ({}),
    }, AccPane)), 'acc-frontend: tab body')
  },
}
