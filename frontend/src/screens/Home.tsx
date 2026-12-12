import { Check, ChevronDown, Flame, Lock, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react'
import { useState } from 'react'
import { navigate, type Ctx } from '../App'
import { chapterUnlocked, lessonUnlocked, nextUp, PASS, testId } from '../unlock'
import DownloadBanner from '../components/DownloadBanner'
import { CHAPTERS, type Chapter } from '../content'
import FocusChip from '../components/FocusChip'
import { chapterFocus, sessionFocus } from '../focus'

const lessonPath = (c: Chapter, i: number) => `/learn/${c.sessions[i].id}`

export default function Home({ ctx }: { ctx: Ctx }) {
  const { me, progress: p } = ctx
  const up = nextUp(p)
  const [open, setOpen] = useState<string | null>(up?.chapter.id ?? null)
  const hour = new Date().getHours()
  const hello = hour < 11 ? 'おはよう' : hour < 18 ? 'こんにちは' : 'こんばんは'
  const today = p.history.filter((h) => new Date(h.at).toDateString() === new Date().toDateString()).length

  return (
    <div className="stack">
      <header className="hello">
        <div>
          <p className="muted jp">{hello},</p>
          <h1>{me.name}</h1>
        </div>
        <div className="stats">
          <span className="chip num" title="Days in a row"><Flame size={18} aria-hidden="true" />{me.streak}<span className="sr-only"> day streak</span></span>
          <span className="chip num" title="Experience points"><Sparkles size={18} aria-hidden="true" />{me.xp}</span>
        </div>
      </header>

      <DownloadBanner />

      {up ? (
        <section className="next glass">
          <p className="jp-title">{up.chapter.jpTitle} · Chapter {up.chapter.n}</p>
          <h2>{up.index === -1 ? 'Chapter test' : up.chapter.sessions[up.index].title}</h2>
          <p className="muted">
            {up.index === -1
              ? `Score ${PASS} or more to unlock chapter ${up.chapter.n + 1}. About 8 minutes.`
              : `${up.chapter.sessions[up.index].goal} About 5 minutes.`}
          </p>
          <p className="small muted num">Today: {today} of {ctx.settings.dailyGoal} lessons</p>
          <button className="btn btn-primary btn-block" autoFocus
            onClick={() => navigate(up.index === -1 ? `/test/${up.chapter.id}` : lessonPath(up.chapter, up.index))}>
            <Play size={20} aria-hidden="true" /> {up.index === -1 ? 'Start the test' : p.lessons[up.chapter.sessions[0].id] ? 'Continue' : 'Start'}
          </button>
        </section>
      ) : (
        <section className="next glass"><h2>You finished every chapter. すごい!</h2><p className="muted">Keep your memory fresh with reviews and speaking practice.</p></section>
      )}

      {p.due.length > 0 && (
        <button className="review-btn glass" onClick={() => navigate('/review')}>
          <RotateCcw size={24} aria-hidden="true" />
          <span><b>Review time</b><br /><span className="small muted">Words your memory is about to drop</span></span>
          <span className="count num">{Math.min(15, p.due.length)}</span>
        </button>
      )}

      <section className="path" aria-label="Chapters">
        {CHAPTERS.map((c) => {
          const unlocked = chapterUnlocked(c, p)
          const testBest = p.lessons[testId(c)]?.best ?? 0
          const done = testBest >= PASS
          const current = up?.chapter.id === c.id
          const expanded = open === c.id
          return (
            <div key={c.id} className={`chapter glass ${done ? 'done' : current ? 'current' : unlocked ? '' : 'locked'}`}>
              <button className="chapter-head" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : c.id)}>
                <span className="chapter-num">{done ? <Check size={22} /> : c.n}</span>
                <span>
                  <h3>{c.title}</h3>
                  <p>{unlocked ? c.summary : `Pass chapter ${c.n - 1}'s test to open this.`}</p>
                  <FocusChip focus={chapterFocus(c)} prefix="Main skill: " />
                </span>
                <span className="chapter-grade num">{testBest ? `${testBest}/10` : unlocked ? <ChevronDown size={20} /> : <Lock size={18} />}</span>
              </button>
              {expanded && (
                <ul className="lessons">
                  {c.sessions.map((s, i) => {
                    const rec = p.lessons[s.id]
                    const ok = lessonUnlocked(c, i, p)
                    const isNext = current && up?.index === i
                    return (
                      <li key={s.id}>
                        <button className={`lesson ${rec ? 'done' : isNext ? 'next' : ''}`} disabled={!ok} onClick={() => navigate(lessonPath(c, i))}>
                          <span className="dot num">{rec ? <Check size={16} /> : ok ? i + 1 : <Lock size={14} />}</span>
                          <span><b>{s.title}</b> <FocusChip focus={sessionFocus(c, i)} /><br /><span className="small muted">{s.goal}</span></span>
                          {rec && <span className="grade num" aria-label={`Best grade ${rec.best} of 10`}>{rec.best}/10</span>}
                        </button>
                      </li>
                    )
                  })}
                  <li>
                    <button className="lesson test" disabled={!unlocked} onClick={() => navigate(`/test/${c.id}`)}>
                      <span className="dot"><Trophy size={16} /></span>
                      <span><b>Chapter test</b><br /><span className="small muted">
                        {c.sessions.every((s) => p.lessons[s.id]) ? `Everything from this chapter. Pass with ${PASS}+.` : 'Already know this? Test out now.'}
                      </span></span>
                      {testBest > 0 && <span className="grade num">{testBest}/10</span>}
                    </button>
                  </li>
                </ul>
              )}
            </div>
          )
        })}
      </section>
    </div>
  )
}
