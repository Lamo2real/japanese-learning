import { ArrowLeft, Lock, Mic, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api, localDay, type SessionResult } from '../api'
import { navigate, type Ctx } from '../App'
import { chapterUnlocked } from '../unlock'
import { CHAPTERS, SCENARIOS, type Scenario } from '../content'
import { display, romaji, speechMatches } from '../engine'
import { canListen, chime, listen, say } from '../speech'
import { burst } from '../components/Sakura'
import { playFx, PLUM_RIBBON } from '../pixelfx/stage'

export default function Speak({ ctx, path }: { ctx: Ctx; path: string }) {
  const id = path.split('/')[2]
  const sc = id && SCENARIOS.find((s) => s.id === id)
  if (sc) return <RolePlay key={sc.id} sc={sc} ctx={ctx} />
  return (
    <div className="stack">
      <h1 className="screen-title">Speak</h1>
      <p className="muted">Real situations. They talk, you answer out loud. New scenes open as you move through the chapters.</p>
      {!canListen() && <p className="hint">This browser can't check your speech, so you'll practise by shadowing: listen, repeat out loud, then tap "I said it". Safari on iPhone and Mac, or Chrome, can check you.</p>}
      {SCENARIOS.map((s) => {
        const c = CHAPTERS.find((x) => x.n === s.minChapter)!
        const open = chapterUnlocked(c, ctx.progress)
        const best = ctx.progress.lessons[s.id]?.best
        return (
          <button key={s.id} className="scenario glass" disabled={!open} onClick={() => navigate(`/speak/${s.id}`)} style={{ opacity: open ? 1 : 0.55 }}>
            <span className="mark num" aria-label={`Chapter ${s.minChapter}`}>{s.minChapter}</span>
            <span style={{ flex: 1 }}><b>{s.title}</b><br /><span className="small muted">{open ? s.setting : `Opens with chapter ${s.minChapter}`}</span></span>
            {best ? <b className="num">{best}/10</b> : !open && <Lock size={18} />}
          </button>
        )
      })}
    </div>
  )
}

function RolePlay({ sc, ctx }: { sc: Scenario; ctx: Ctx }) {
  const [step, setStep] = useState(0)
  const [state, setState] = useState<'idle' | 'listening' | 'missed'>('idle')
  const [heard, setHeard] = useState('')
  const [results, setResults] = useState<boolean[]>([])
  const [final, setFinal] = useState<SessionResult | null>(null)
  const [saveError, setSaveError] = useState('')
  const started = useRef(Date.now())
  const saveId = useRef(crypto.randomUUID()) // same id on retry, so the server counts the scene once
  const stop = useRef<() => void>(() => {})
  const line = sc.lines[step]
  const done = step >= sc.lines.length
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    if (done || !line) return
    say(line.jp)
    if (line.who === 'them') {
      const t = setTimeout(() => setStep((s) => s + 1), 900 + display(line.jp).length * 140)
      return () => clearTimeout(t)
    }
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => stop.current(), [])

  const save = () => {
    setSaveError('')
    const correct = results.filter(Boolean).length
    api<SessionResult>('/api/sessions', {
      method: 'POST',
      body: JSON.stringify({ id: saveId.current, lesson: sc.id, kind: 'speaking', correct, total: Math.max(1, results.length), seconds: Math.round((Date.now() - started.current) / 1000), local_day: localDay(), items: [] }),
    }).then((r) => { setFinal(r); chime('finish'); if (r.grade >= 7) { burst(innerWidth / 2, innerHeight / 3); playFx('banner', innerWidth / 2, innerHeight / 2, { ribbon: PLUM_RIBBON, text: 'WELL SPOKEN' }) } ctx.reload().catch(() => {}) })
      .catch((e) => setSaveError(e instanceof Error ? e.message : 'Could not save.'))
  }

  useEffect(() => {
    if (done && !final) save()
  }, [done]) // eslint-disable-line react-hooks/exhaustive-deps

  const advance = (ok: boolean) => {
    setResults((r) => [...r, ok])
    setState('idle')
    setStep((s) => s + 1)
  }

  const speak = async () => {
    setState('listening')
    const l = listen()
    stop.current = l.stop
    try {
      const alts = await l.done
      if (alts.some((a) => speechMatches(a, line))) { chime('right'); return advance(true) }
      setHeard(alts[0] ?? '')
      setState('missed')
    } catch { setState('missed') }
  }

  return (
    <div className="stack">
      <div className="row">
        <button className="icon-btn" onClick={() => navigate('/speak')} aria-label="Back to all scenes"><ArrowLeft size={22} /></button>
        <div><h1 className="screen-title" style={{ margin: 0 }}>{sc.title}</h1><p className="small muted">{sc.setting}</p></div>
      </div>
      <div className="panel glass stack" style={{ gap: 12 }}>
        {sc.lines.slice(0, Math.min(step + 1, sc.lines.length)).map((l, i) => {
          const hidden = l.who === 'you' && i === step && !done
          return (
            <div key={i} className={`bubble ${l.who}`}>
              <p className="jp" lang="ja">{display(l.jp)}</p>
              <p className="small muted">{hidden || ctx.settings.romaji ? `${romaji(l.jp)} · ` : ''}{l.en}</p>
              {l.who === 'them' && <button className="icon-btn" style={{ width: 36, height: 36, marginTop: 6 }} onClick={() => say(l.jp)} aria-label="Hear again"><Volume2 size={18} /></button>}
            </div>
          )
        })}
        <div ref={bottom} />
      </div>
      {!done && line?.who === 'you' && (
        <div className="panel glass strong stack" style={{ justifyItems: 'center', textAlign: 'center' }}>
          <p><b>Your turn.</b> Say the pink line.</p>
          {canListen() && (
            <button className={`mic ${state === 'listening' ? 'on' : ''}`} onClick={speak} disabled={state === 'listening'} aria-label="Tap and speak"><Mic size={44} /></button>
          )}
          <p className="small muted" role="status">{state === 'listening' ? 'Listening…' : state === 'missed' ? `Heard "${heard || 'nothing'}". Try once more, slowly.` : canListen() ? 'Tap the microphone, then speak.' : 'Say it out loud, then continue.'}</p>
          <div className="row">
            <button className="btn btn-ghost" onClick={() => say(line.jp, true)}>Hear it slowly</button>
            <button className="btn btn-ghost" onClick={() => advance(!canListen())}>{canListen() ? 'Skip' : 'I said it'}</button>
          </div>
        </div>
      )}
      {done && (
        <div className="result glass strong">
          <div className="grade-ring"><b className="num">{final?.grade ?? '·'}</b><span>out of 10</span></div>
          <h2>{results.filter(Boolean).length} of {results.length} lines spoken</h2>
          {saveError && <p className="error" role="alert">{saveError} <button className="btn btn-ghost" onClick={save}>Try again</button></p>}
          <div className="row">
            <button className="btn btn-ghost" onClick={() => { setStep(0); setResults([]); setFinal(null); setSaveError(''); started.current = Date.now(); saveId.current = crypto.randomUUID() }}>Play again</button>
            <button className="btn btn-primary" onClick={() => navigate('/speak')}>More scenes</button>
          </div>
        </div>
      )}
    </div>
  )
}
