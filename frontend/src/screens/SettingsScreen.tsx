import { Download, GraduationCap, Palette, User, Volume2, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { logout, type Settings } from '../api'
import type { Ctx } from '../App'
import { detectPlatform, InstallHelp, isInstalled } from '../components/DownloadBanner'
import { say } from '../speech'

// Settings are a grove of separate trees: each tree (You, Learning, Sound, Look, App) has its own leaves.
export default function SettingsScreen({ ctx }: { ctx: Ctx }) {
  const { settings: s, saveSettings, me } = ctx
  const [open, setOpen] = useState<string | null>(null)
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => saveSettings({ ...s, [k]: v })

  const tree = { open, toggle: (id: string) => setOpen(open === id ? null : id) }
  const Switch = ({ k, label }: { k: 'autoplay' | 'sounds' | 'speaking' | 'romaji'; label: string }) =>
    <button className="switch" role="switch" aria-checked={s[k]} aria-label={label} onClick={() => set(k, !s[k])} />

  return (
    <div className="stack">
      <h1 className="screen-title">Settings</h1>
      <p className="muted">Tap a tree to see its branches.</p>
      <div className="tree">
        <Tree {...tree} id="you" icon={User} title="You" sub="Your name, email and logging out">
          <Leaf label="Name"><b>{me.name}</b></Leaf>
          <Leaf label="Email"><span className="muted">{me.email}</span></Leaf>
          <Leaf label="Log out" help="You'll need your password to come back.">
            <button className="btn btn-ghost" onClick={async () => { await logout(); ctx.signOut() }}>Log out</button>
          </Leaf>
        </Tree>
        <Tree {...tree} id="learn" icon={GraduationCap} title="Learning" sub="Daily goal, helpers and speaking">
          <Leaf label="Daily goal" help="Lessons per day (about 5 minutes each)">
            <Seg label="Daily goal" value={s.dailyGoal} options={[[1, '1'], [2, '2'], [3, '3'], [5, '5']]} onPick={(v) => set('dailyGoal', v)} />
          </Leaf>
          <Leaf label="Romaji helper" help="Shows the sound in English letters while practising (never in tests)">{Switch({ k: "romaji", label: "Romaji helper" })}</Leaf>
          <Leaf label="Speaking exercises" help="Say words out loud during lessons">{Switch({ k: "speaking", label: "Speaking exercises" })}</Leaf>
        </Tree>
        <Tree {...tree} id="sound" icon={Volume2} title="Sound" sub="Voice speed and sounds">
          <Leaf label="Voice speed">
            <Seg label="Voice speed" value={s.voiceRate} options={[[0.65, 'Slow'], [0.85, 'Normal'], [1, 'Fast']]} onPick={(v) => { set('voiceRate', v); setTimeout(() => say('こんにちは'), 50) }} />
          </Leaf>
          <Leaf label="Play words automatically">{Switch({ k: "autoplay", label: "Play words automatically" })}</Leaf>
          <Leaf label="Right and wrong chimes">{Switch({ k: "sounds", label: "Chimes" })}</Leaf>
          <Leaf label="Test the voice"><button className="btn btn-ghost" onClick={() => say('はじめまして。よろしく おねがいします。')}>Play</button></Leaf>
        </Tree>
        <Tree {...tree} id="look" icon={Palette} title="Look" sub="Night or day, falling petals">
          <Leaf label="Theme"><Seg label="Theme" value={s.theme} options={[['night', 'Night'], ['day', 'Day']]} onPick={(v) => set('theme', v)} /></Leaf>
          <Leaf label="Falling petals"><Seg label="Falling petals" value={s.petals} options={[['many', 'Many'], ['few', 'Few'], ['off', 'Off']]} onPick={(v) => set('petals', v)} /></Leaf>
        </Tree>
        <Tree {...tree} id="app" icon={Download} title="App" sub="Install, updates and version">
          {isInstalled()
            ? <Leaf label="Installed" help="You're using the app. Nothing to download."><span /></Leaf>
            : <div className="leaf stack tight"><InstallHelp platform={detectPlatform()} /></div>}
          <Leaf label="What’s new" help="Changes in the latest update"><button className="btn btn-ghost" data-spot="whats-new" onClick={ctx.showWhatsNew}>Show</button></Leaf>
          <Leaf label="Version"><span className="muted num">{__APP_VERSION__}</span></Leaf>
        </Tree>
      </div>
    </div>
  )
}

function Tree({ id, open, toggle, icon: Icon, title, sub, children }: { id: string; open: string | null; toggle: (id: string) => void; icon: LucideIcon; title: string; sub: string; children: ReactNode }) {
  return (
    <section className="trunk glass">
      <button aria-expanded={open === id} onClick={() => toggle(id)}>
        <span className="trunk-icon"><Icon size={22} aria-hidden="true" /></span>
        <span><h3>{title}</h3><span className="small muted">{sub}</span></span>
      </button>
      {open === id && <div className="leaves">{children}</div>}
    </section>
  )
}

function Leaf({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return <div className="leaf"><span><span>{label}</span>{help && <><br /><span className="small muted">{help}</span></>}</span>{children}</div>
}

function Seg<T extends string | number>({ value, options, onPick, label }: { value: T; options: [T, string][]; onPick: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, l]) => <button key={String(v)} aria-pressed={value === v} onClick={() => onPick(v)}>{l}</button>)}
    </div>
  )
}
