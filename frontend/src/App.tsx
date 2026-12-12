import { BarChart3, BookOpen, Map, Mic, Settings as SettingsIcon } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api, DEFAULT_SETTINGS, refresh, type Me, type Progress, type Settings } from './api'
import Sakura from './components/Sakura'
import { CHAPTERS, type Chapter } from './content'
import { setRate, setSounds } from './speech'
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
    const on = () => setPath(location.pathname)
    addEventListener('popstate', on)
    return () => removeEventListener('popstate', on)
  }, [])
  return path
}

// ---------- unlock rules (docs/RESEARCH.md: mastery gate at 7 on the chapter test) ----------
export const PASS = 7
export const testId = (c: Chapter) => `${c.id}.test`
export function chapterUnlocked(c: Chapter, p: Progress) {
  if (c.n === 1) return true
  const prev = CHAPTERS.find((x) => x.n === c.n - 1)!
  return (p.lessons[testId(prev)]?.best ?? 0) >= PASS
}
export function lessonUnlocked(c: Chapter, i: number, p: Progress) {
  return chapterUnlocked(c, p) && (i === 0 || !!p.lessons[c.sessions[i - 1].id])
}
export function nextUp(p: Progress): { chapter: Chapter; index: number } | null {
  for (const c of CHAPTERS) {
    if (!chapterUnlocked(c, p)) return null
    if ((p.lessons[testId(c)]?.best ?? 0) >= PASS) continue
    const i = c.sessions.findIndex((s) => !p.lessons[s.id])
    return { chapter: c, index: i } // i === -1 means: all lessons done, take the chapter test
  }
  return null
}

export interface Ctx {
  me: Me
  progress: Progress
  settings: Settings
  reload: () => Promise<void>
  saveSettings: (s: Settings) => void
  signOut: () => void
}

const EMPTY: Progress = { lessons: {}, history: [], srs: {}, due: [] }

export default function App() {
  const path = usePath()
  const [state, setState] = useState<'loading' | 'out' | 'in'>('loading')
  const [me, setMe] = useState<Me | null>(null)
  const [progress, setProgress] = useState<Progress>(EMPTY)
  const [settings, setSettings] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('kp_settings') ?? '{}') }))

  const apply = (s: Settings) => {
    setSettings(s)
    localStorage.setItem('kp_settings', JSON.stringify(s))
    document.documentElement.dataset.theme = s.theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', s.theme === 'day' ? '#e9eefc' : '#15142a')
    setRate(s.voiceRate)
    setSounds(s.sounds)
  }

  const reload = useCallback(async () => {
    const [m, p] = await Promise.all([api<Me>('/api/me'), api<Progress>('/api/progress')])
    setMe(m)
    setProgress(p)
    if (m.settings && Object.keys(m.settings).length) apply({ ...DEFAULT_SETTINGS, ...m.settings })
  }, [])

  useEffect(() => {
    const out = () => { setMe(null); setState('out') }
    addEventListener('kp-signed-out', out)
    return () => removeEventListener('kp-signed-out', out)
  }, [])

  useEffect(() => {
    apply(settings)
    refresh().then(async (ok) => {
      if (!ok) return setState('out')
      try {
        await reload()
        setState('in')
      } catch {
        setState('out')
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const ctx: Ctx | null = me && {
    me, progress, settings, reload,
    saveSettings: (s) => {
      apply(s)
      api('/api/settings', { method: 'PUT', body: JSON.stringify({ settings: s }) }).catch(() => {})
    },
    signOut: () => {
      setMe(null)
      setState('out')
      navigate('/')
    },
  }

  const scene = <Sakura density={settings.petals} />

  if (state === 'loading') return <>{scene}<div className="center" style={{ position: 'relative', zIndex: 1 }}><p className="jp" style={{ fontSize: '2rem' }}>さくらみち</p></div></>
  if (state === 'out' || !ctx) {
    return <>{scene}<Auth onDone={async () => { await reload(); setState('in'); navigate('/') }} /></>
  }

  // Full-screen flows (no nav)
  const learn = path.match(/^\/learn\/(c\d\d)\.s(\d\d)$/)
  const test = path.match(/^\/test\/(c\d\d)$/)
  if (learn || test || path === '/review') {
    return <>{scene}<Player ctx={ctx} route={path} /></>
  }

  const tabs = [
    { to: '/', label: 'Learn', icon: Map },
    { to: '/speak', label: 'Speak', icon: Mic },
    { to: '/kana', label: 'Kana', icon: BookOpen },
    { to: '/progress', label: 'Progress', icon: BarChart3 },
    { to: '/settings', label: 'Settings', icon: SettingsIcon },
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
        <main className="main">
          {active === '/' && <Home ctx={ctx} />}
          {active === '/speak' && <Speak ctx={ctx} path={path} />}
          {active === '/kana' && <KanaChart />}
          {active === '/progress' && <ProgressScreen ctx={ctx} />}
          {active === '/settings' && <SettingsScreen ctx={ctx} />}
        </main>
      </div>
    </>
  )
}
