import { Minus, RefreshCw, Sparkles, TrendingUp, Wrench, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { navigate } from '../App'
import { LATEST, RELEASES, type Change } from '../releases'

const SEEN = 'kp_release_seen'
const CHECK_EVERY = 5 * 60_000

/** Bottom bar that appears when a newer build is live. Refresh loads it; the What's new sheet then explains it. */
export function UpdateBar() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (__APP_VERSION__ === 'dev') return
    const check = () => fetch('/version.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((v: { version?: string } | null) => { if (v?.version && v.version !== __APP_VERSION__) setReady(true) })
      .catch(() => {})
    check()
    const id = setInterval(check, CHECK_EVERY)
    const onShow = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onShow)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onShow) }
  }, [])
  if (!ready) return null
  return (
    <div className="update-bar glass strong" role="status">
      <span><b>A new version is ready</b><span className="small muted">Refresh to get it. You won’t lose your progress.</span></span>
      <button className="btn btn-primary" onClick={() => location.reload()}><RefreshCw size={18} aria-hidden="true" /> Refresh</button>
    </div>
  )
}

const KIND = {
  new: { label: 'New', icon: Sparkles },
  improved: { label: 'Better', icon: TrendingUp },
  fixed: { label: 'Fixed', icon: Wrench },
  removed: { label: 'Removed', icon: Minus },
} as const

/** Lists every change since the learner last looked. A first-time learner has nothing to catch up on. */
export function WhatsNew({ admin, open, onClose }: { admin: boolean; open: boolean; onClose: () => void }) {
  const seen = localStorage.getItem(SEEN)
  const at = RELEASES.findIndex((r) => r.id === seen)
  const releases = open ? RELEASES.slice(0, 1) : !seen ? [] : RELEASES.slice(0, at === -1 ? RELEASES.length : at)
  const changes = releases.flatMap((r) => r.changes).filter((c) => admin || !c.adminOnly)

  useEffect(() => {
    if (!seen) localStorage.setItem(SEEN, LATEST)
  }, [seen])

  if (!changes.length) return null
  const close = () => { localStorage.setItem(SEEN, LATEST); onClose() }
  const show = (c: Change) => { close(); navigate(c.to!); spotlight(c.spot) }

  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && close()}>
      <section className="whats-new glass strong" role="dialog" aria-modal="true" aria-labelledby="wn-title">
        <header className="row spread">
          <div><p className="small muted">{releases[0].date}</p><h2 id="wn-title">What’s new</h2></div>
          <button className="icon-btn" onClick={close} aria-label="Close"><X size={20} /></button>
        </header>
        <ul className="changes">
          {changes.map((c) => {
            const K = KIND[c.kind]
            return (
              <li key={c.title} className={`change ${c.kind}`}>
                <span className="change-tag"><K.icon size={14} aria-hidden="true" />{K.label}</span>
                <b>{c.title}</b>
                <span className="small muted">{c.text}</span>
                {c.to && <button className="btn btn-ghost btn-small" onClick={() => show(c)}>Show me</button>}
              </li>
            )
          })}
        </ul>
        <button className="btn btn-primary btn-block" autoFocus onClick={close}>Got it</button>
      </section>
    </div>
  )
}

/** Rings the new feature for a few seconds once its screen has drawn. */
function spotlight(selector?: string) {
  if (!selector) return
  let tries = 0
  const find = () => {
    const el = document.querySelector<HTMLElement>(selector)
    if (!el) return void (++tries < 20 && setTimeout(find, 100))
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    el.classList.remove('spotlight')
    void el.offsetWidth
    el.classList.add('spotlight')
    setTimeout(() => el.classList.remove('spotlight'), 6000)
  }
  setTimeout(find, 350)
}
