import { CheckCircle2, Flame, Sparkles, Volume2, X, XCircle } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, localDay, type SessionResult } from '../api'
import { navigate, type Ctx } from '../App'
import { PASS } from '../unlock'
import { burst } from '../components/Sakura'
import { centerOf, playFx, PLUM_RIBBON, SAKURA } from '../pixelfx/stage'
import { CHAPTERS, ITEMS } from '../content'
import { buildChapterTest, buildLesson, buildReview, display, exItems, romaji, type Ex, type Plan } from '../engine'
import { chime, say } from '../speech'
import { ExerciseView } from './Exercises'
import FocusChip from '../components/FocusChip'
import { FOCUS } from '../focus'

type Feedback = { ok: boolean; ex: Ex; skip?: boolean }

function makePlan(route: string, ctx: Ctx): Plan | null {
  const learn = route.match(/^\/learn\/(c\d\d)\.s(\d\d)$/)
  const test = route.match(/^\/test\/(c\d\d)$/)
  if (learn) {
    const c = CHAPTERS.find((x) => x.id === learn[1])
    const i = Number(learn[2]) - 1
    if (!c || !c.sessions[i]) return null
    const due = ctx.progress.due.map((id) => ITEMS.get(id)!).filter(Boolean)
    return buildLesson(c, i, due, ctx.settings.speaking)
  }
  if (test) {
    const c = CHAPTERS.find((x) => x.id === test[1])
    return c ? buildChapterTest(c) : null
  }
  return buildReview(ctx.progress.due)
}

export default function Player({ ctx, route }: { ctx: Ctx; route: string }) {
  const plan = useMemo(() => makePlan(route, ctx), [route]) // eslint-disable-line react-hooks/exhaustive-deps
  const [phase, setPhase] = useState<'practice' | 'test-intro' | 'test' | 'result'>(plan?.practice.length ? 'practice' : 'test-intro')
  const [queue, setQueue] = useState<Ex[]>(plan?.practice ?? [])
  const [pos, setPos] = useState(0)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [score, setScore] = useState({ correct: 0, total: 0 })
  const [result, setResult] = useState<SessionResult | null>(null)
  const [saveError, setSaveError] = useState('')
  const run = useRef(0) // right answers in a row
  const itemResults = useRef(new Map<string, boolean>())
  const retried = useRef(new Set<Ex>())
  const started = useRef(Date.now())
  const saveId = useRef(crypto.randomUUID()) // same id on retry, so the server counts the session once

  const finish = useCallback(async (s: { correct: number; total: number }) => {
    setPhase('result')
    setSaveError('')
    chime('finish')
    try {
      const r = await api<SessionResult>('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({
          id: saveId.current, lesson: plan!.lessonId, kind: plan!.kind, correct: s.correct, total: Math.max(1, s.total),
          seconds: Math.round((Date.now() - started.current) / 1000), local_day: localDay(),
          items: [...itemResults.current].map(([id, correct]) => ({ id, correct })),
        }),
      })
      setResult(r)
      ctx.reload().catch(() => {})
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save.')
    }
  }, [plan, ctx])

  if (!plan) {
    return <div className="center"><div className="panel glass stack"><p>Nothing to review right now. Nice work.</p>
      <button className="btn btn-primary" onClick={() => navigate('/')}>Back to my path</button></div></div>
  }

  const graded = phase === 'test'
  const current = queue[pos]
  const totalSteps = plan.practice.length + plan.test.length
  const doneSteps = phase === 'practice' ? pos : phase === 'result' ? totalSteps : plan.practice.length + pos
  const progress = Math.min(100, (doneSteps / totalSteps) * 100)

  const answer = (ok: boolean, opts: { skip?: boolean } = {}) => {
    if (current.t === 'intro') return next()
    chime(ok ? 'right' : 'wrong')
    run.current = ok && !opts.skip ? run.current + 1 : 0
    if (ok && !opts.skip) {
      const card = document.querySelector('.player .card')
      const [x, y] = centerOf(card, -40)
      // the streak banner sits on the card's top edge so it never covers the kana
      if ([3, 5, 10, 15, 20].includes(run.current)) playFx('combo', x, Math.max(60, (card?.getBoundingClientRect().top ?? 100) - 10), { palette: SAKURA, count: run.current, label: 'STREAK' })
      else playFx('collect', x, y, { palette: SAKURA, seed: run.current })
    }
    if (!opts.skip) {
      for (const it of exItems(current)) {
        const prev = itemResults.current.get(it.id)
        // Practice: first attempt counts. Test: any miss counts.
        if (graded) itemResults.current.set(it.id, (prev ?? true) && ok)
        else if (prev === undefined) itemResults.current.set(it.id, ok)
      }
    }
    if (graded) setScore((s) => ({ correct: s.correct + (ok ? 1 : 0), total: s.total + 1 }))
    if (!ok && !graded && !retried.current.has(current)) {
      retried.current.add(current)
      setQueue((q) => [...q, current]) // missed items come back later in the lesson
    }
    if (current.t === 'match' && ok) return next()
    setFeedback({ ok, ex: current, skip: opts.skip })
  }

  function next() {
    setFeedback(null)
    if (pos + 1 < queue.length) return setPos(pos + 1)
    if (phase === 'practice') {
      setPhase('test-intro')
      return
    }
    finish(score)
  }

  if (phase === 'test-intro') {
    return (
      <div className="player">
        <Top progress={progress} />
        <div className="result glass strong">
          <h2>{plan.kind === 'chapter_test' ? 'Chapter test' : plan.kind === 'review' ? 'Review' : 'Quick test'}</h2>
          {plan.kind === 'lesson' && plan.focus && <FocusChip focus={plan.focus} prefix="Focus: " />}
          <p className="muted">{plan.test.length} questions, no hints{plan.kind === 'lesson' && plan.focus && plan.focus !== 'mix' ? `, mostly ${plan.focus === 'speak' ? 'listening' /* tests never need the microphone */ : FOCUS[plan.focus].label.toLowerCase()}` : ''}. Your score becomes a grade from 1 to 10.
            {plan.kind === 'chapter_test' && ` Get ${PASS} or more to open the next chapter.`}</p>
        </div>
        <div className="footer">
          <button className="btn btn-primary btn-block" autoFocus onClick={() => { setQueue(plan.test); setPos(0); setPhase('test')}}>
            I'm ready
          </button>
        </div>
      </div>
    )
  }

  if (phase === 'result') return <Result plan={plan} score={score} result={result} error={saveError} retry={() => finish(score)} />

  return (
    <div className="player">
      <Top progress={progress} label={graded ? 'Test' : plan.focus && plan.kind === 'lesson' ? FOCUS[plan.focus].label : undefined} />
      <ExerciseView key={`${phase}-${pos}`} ex={current} onAnswer={answer} settings={ctx.settings} graded={graded} />
      {feedback && <Sheet fb={feedback} onNext={next} />}
    </div>
  )
}

function Top({ progress, label }: { progress: number; label?: string }) {
  return (
    <div className="topbar">
      <button className="icon-btn" onClick={() => navigate('/')} aria-label="Leave this lesson"><X size={22} /></button>
      <div className="bar" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${progress / 100})` }} /></div>
      {label && <span className="phase">{label}</span>}
    </div>
  )
}

function Sheet({ fb, onNext }: { fb: Feedback; onNext: () => void }) {
  const item = fb.ex.t === 'match' ? null : fb.ex.item
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); onNext() } }
    const t = setTimeout(() => addEventListener('keydown', k, true), 150) // don't let the "check" Enter also skip this
    return () => { clearTimeout(t); removeEventListener('keydown', k, true) }
  }, [onNext])
  return (
    <div className={`sheet glass ${fb.ok ? 'good' : 'bad'}`} role="alert">
      <h3>{fb.ok ? <CheckCircle2 aria-hidden="true" /> : <XCircle aria-hidden="true" />}
        {fb.skip ? 'Skipped, no problem' : fb.ok ? pick(['Nice', 'Correct', 'すばらしい', 'Great memory']) : 'Not quite'}</h3>
      {item && (
        <div className="row spread">
          <div>
            <p className="answer" lang="ja">{display(item.jp)}</p>
            <p className="small">{item.kind === 'kana' ? item.en : `${romaji(item.jp)} · ${item.en}`}</p>
          </div>
          <button className="icon-btn" onClick={() => say(item.jp)} aria-label="Hear it"><Volume2 size={20} /></button>
        </div>
      )}
      {!fb.ok && item?.hint && <p className="small">{item.hint}</p>}
      <button className="btn btn-primary btn-block" autoFocus onClick={onNext}>Continue</button>
    </div>
  )
}

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

function Result({ plan, score, result, error, retry }: { plan: Plan; score: { correct: number; total: number }; result: SessionResult | null; error: string; retry: () => void }) {
  const ring = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(0)
  const grade = result?.grade ?? 0
  useEffect(() => {
    if (!grade) return
    let n = 0
    const id = setInterval(() => {
      n += 1
      setShown(n)
      if (n >= grade) {
        clearInterval(id)
        const r = ring.current?.getBoundingClientRect()
        if (r && grade >= 6) burst(r.left + r.width / 2, r.top + r.height / 2)
        const [x, y] = centerOf(ring.current)
        const chapterPassed = plan.kind === 'chapter_test' && grade >= PASS
        if (grade >= PASS) playFx('banner', x, y + (ring.current?.offsetHeight ?? 0) / 2 + 24, { ribbon: PLUM_RIBBON, text: chapterPassed ? 'CHAPTER CLEAR' : grade >= 9 ? 'PERFECT' : 'SESSION CLEAR' })
        if (chapterPassed || grade >= 9) { playFx('firework', x - 140, y + 60, { palette: SAKURA.slice(1), seed: 2 }); playFx('firework', x + 150, y + 90, { palette: SAKURA.slice(1), seed: 5 }) }
        else if (grade >= PASS) playFx('confetti', x, y + 40, { seed: grade })
      }
    }, 90)
    return () => clearInterval(id)
  }, [grade, plan.kind])
  const headline = !result ? 'Saving…' : grade >= 9 ? 'Outstanding' : grade >= PASS ? 'Well done' : grade >= 5 ? 'Good effort' : 'Every try builds memory'
  const failedChapter = result && plan.kind === 'chapter_test' && grade < PASS
  return (
    <div className="player">
      <div />
      <div className="result glass strong">
        <div className={`grade-ring ${result && shown >= grade ? 'stamped' : ''}`} ref={ring}><b className="num">{result ? shown : '·'}</b><span>out of 10</span></div>
        <h2>{headline}</h2>
        <p className="muted num">{score.correct} of {score.total} right in the {plan.kind === 'lesson' ? 'quick test' : 'test'}.</p>
        {result && (
          <div className="result-stats">
            <span className="chip num"><Sparkles size={18} />+{result.xp} XP</span>
            <span className="chip num"><Flame size={18} />{result.streak} day{result.streak === 1 ? '' : 's'}</span>
            {plan.kind === 'chapter_test' && grade >= PASS && <span className="chip">Next chapter unlocked</span>}
          </div>
        )}
        {failedChapter && <p className="muted">You need {PASS} to move on. Redo a lesson or two from this chapter, then try again. It gets easier.</p>}
        {error && <p className="error" role="alert">{error} <button className="btn btn-ghost" onClick={retry}>Try again</button></p>}
      </div>
      <div className="footer stack" style={{ gap: 10 }}>
        <button className="btn btn-primary btn-block" autoFocus onClick={() => navigate('/')} disabled={!result && !error}>Continue</button>
      </div>
    </div>
  )
}
