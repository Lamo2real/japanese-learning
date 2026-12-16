import { BarChart3, BookOpen, Map, Mic, Settings as SettingsIcon, Users } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { api, ApiError, DEFAULT_SETTINGS, refresh, type Me, type Progress, type Settings } from './api'
import Sakura from './components/Sakura'
import { UpdateBar, WhatsNew } from './components/Updates'
import { setRate, setSounds } from './speech'
import Admin from './screens/Admin'
import Auth from './screens/Auth'
import Home from './screens/Home'
import KanaChart from './screens/KanaChart'
import Player from './screens/Player'
import ProgressScreen from './screens/ProgressScreen'
import SettingsScreen from './screens/SettingsScreen'
import Speak from './screens/Speak'

// ---------- tiny router (history API) ----------
export function navigate(to: string) {
  if (to !== location.pathname) history.pushState(null, '', to)
  dispatchEvent(new PopStateEvent('popstate'))
  scrollTo({ top: 0 })
}
function usePath() {
  const [path, setPath] = useState(location.pathname)
  useEffect(() => {
    // Screens cross-fade with the View Transitions API where the browser has it.
    const on = () => {
      const go = () => flushSync(() => setPath(location.pathname))
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(go)
      else go()
    }
    addEventListener('popstate', on)
    return () => removeEventListener('popstate', on)
  }, [])
  return path
}

export interface Ctx {
  me: Me
  progress: Progress
  settings: Settings
  reload: () => Promise<void>
  saveSettings: (s: Settings) => void
  signOut: () => void
  showWhatsNew: () => void
}

const PENDING = 'kp_settings_pending'
const EMPTY: Progress = { lessons: {}, history: [], srs: {}, due: [] }

export default function App() {
  const path = usePath()
  const [state, setState] = useState<'loading' | 'out' | 'in' | 'offline'>('loading')
  const [me, setMe] = useState<Me | null>(null)
  const [progress, setProgress] = useState<Progress>(EMPTY)
  const [whatsNew, setWhatsNew] = useState(false)
  const [settings, setSettings] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('kp_settings') ?? '{}') }))

  const apply = (s: Settings) => {
    setSettings(s)
    localStorage.setItem('kp_settings', JSON.stringify(s))
    document.documentElement.dataset.theme = s.theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', s.theme === 'day' ? '#e98bb4' : '#5a2350')
    setRate(s.voiceRate)
    setSounds(s.sounds)
  }

  // A settings change that never reached the server wins over the server's older copy.
  const pushSettings = (s: Settings) => {
    localStorage.setItem(PENDING, '1')
    api('/api/settings', { method: 'PUT', body: JSON.stringify({ settings: s }) })
      .then(() => localStorage.removeItem(PENDING)).catch(() => {})
  }

  const reload = useCallback(async () => {
    const [m, p] = await Promise.all([api<Me>('/api/me'), api<Progress>('/api/progress')])
    setMe(m)
    setProgress(p)
    if (localStorage.getItem(PENDING)) pushSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('kp_settings') ?? '{}') })
    else if (m.settings && Object.keys(m.settings).length) apply({ ...DEFAULT_SETTINGS, ...m.settings })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const out = () => { setMe(null); setState('out') }
    addEventListener('kp-signed-out', out)
    return () => removeEventListener('kp-signed-out', out)
  }, [])

  // Only a real 401 means logged out. No signal or a server hiccup must not show the login screen.
  const boot = async () => {
    setState('loading')
    const ok = await refresh()
    if (ok === false) return setState('out')
    if (ok === null) return setState('offline')
    try {
      await reload()
      setState('in')
    } catch (e) {
      setState(e instanceof ApiError && e.status === 401 ? 'out' : 'offline')
    }
  }

  useEffect(() => {
    apply(settings)
    boot()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const ctx: Ctx | null = me && {
    me, progress, settings, reload,
    saveSettings: (s) => {
      apply(s)
      pushSettings(s)
    },
    showWhatsNew: () => setWhatsNew(true),
    signOut: () => {
      setMe(null)
      setState('out')
      navigate('/')
    },
  }

  const scene = <><Sakura density={settings.petals} /><UpdateBar /></>

  if (state === 'loading') return <>{scene}<div className="center above"><p className="jp wordmark">さくらみち</p></div></>
  if (state === 'offline') {
    return <>{scene}<div className="center above"><div className="panel glass stack" role="alert">
      <p className="jp wordmark">さくらみち</p>
      <p>No connection right now. You're still logged in.</p>
      <button className="btn btn-primary" onClick={boot}>Try again</button>
    </div></div></>
  }
  if (state === 'out' || !ctx) {
    return <>{scene}<Auth onDone={async () => { await reload(); setState('in'); navigate('/') }} /></>
  }

  // Full-screen flows (no nav)
  const learn = path.match(/^\/learn\/(c\d\d)\.s(\d\d)$/)
  const test = path.match(/^\/test\/(c\d\d)$/)
  if (learn || test || path === '/review') {
    return <>{scene}<Player key={path} ctx={ctx} route={path} /></>
  }

  const tabs = [
    { to: '/', label: 'Learn', icon: Map },
    { to: '/speak', label: 'Speak', icon: Mic },
    { to: '/kana', label: 'Kana', icon: BookOpen },
    { to: '/progress', label: 'Progress', icon: BarChart3 },
    { to: '/settings', label: 'Settings', icon: SettingsIcon },
    ...(me?.admin ? [{ to: '/admin', label: 'Learners', icon: Users }] : []),
  ]
  const active = tabs.slice().reverse().find((t) => path === t.to || (t.to !== '/' && path.startsWith(t.to)))?.to ?? '/'

  return (
    <>
      {scene}
      <div className="app">
        <nav className="nav glass strong" aria-label="Main">
          <div className="brand"><b>さくらみち</b><span>Kana Path</span></div>
          {tabs.map(({ to, label, icon: Icon }) => (
            <button key={to} aria-current={active === to ? 'page' : undefined} onClick={() => navigate(to)}>
              <Icon size={24} strokeWidth={2} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <WhatsNew admin={!!me?.admin} open={whatsNew} onClose={() => setWhatsNew(false)} />
        <main className="main">
          {active === '/' && <Home ctx={ctx} />}
          {active === '/speak' && <Speak ctx={ctx} path={path} />}
          {active === '/kana' && <KanaChart />}
          {active === '/progress' && <ProgressScreen ctx={ctx} />}
          {active === '/settings' && <SettingsScreen ctx={ctx} />}
          {active === '/admin' && <Admin ctx={ctx} path={path} />}
        </main>
      </div>
    </>
  )
}
