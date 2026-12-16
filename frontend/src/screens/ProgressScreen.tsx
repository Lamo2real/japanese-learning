import { useState } from 'react'
import type { Ctx } from '../App'
import { CHAPTERS } from '../content'
import { HIRAGANA_TABLE, KATAKANA_TABLE } from '../content/kana'

// Kana strength: one hue (blossom), lightness steps = how well the memory holds (sequential, no rainbow).
const LEVELS = [
  { label: 'Not met yet', bg: 'oklch(1 0 0 / 0.06)', fg: 'var(--text-3)' },
  { label: 'Learning', bg: 'oklch(0.45 0.08 355 / 0.6)', fg: 'var(--text)' },
  { label: 'Getting there', bg: 'oklch(0.62 0.12 355 / 0.75)', fg: 'oklch(0.98 0.01 355)' },
  { label: 'Strong', bg: 'oklch(0.82 0.09 355)', fg: 'oklch(0.25 0.06 355)' },
]

function level(srs?: { reps: number; lapses: number; due: string }) {
  if (!srs) return 0
  const days = (new Date(srs.due).getTime() - Date.now()) / 864e5
  return days > 14 ? 3 : srs.reps >= 2 && days > 2 ? 2 : 1
}

export default function ProgressScreen({ ctx }: { ctx: Ctx }) {
  const { me, progress: p } = ctx
  const [kata, setKata] = useState(false)
  const [hover, setHover] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  const recent = p.history.slice(-24)
  const graded = p.history.filter((h) => h.kind !== 'speaking')
  const avg = graded.length ? (graded.reduce((a, h) => a + h.grade, 0) / graded.length).toFixed(1) : '·'
  const lessonsDone = CHAPTERS.flatMap((c) => c.sessions).filter((s) => p.lessons[s.id]).length
  const known = Object.keys(p.srs).length
  const minutes = Math.round(p.history.reduce((a, h) => a + h.seconds, 0) / 60)
  const kanaTable = kata ? KATAKANA_TABLE : HIRAGANA_TABLE

  const W = 640, H = 220, pad = { l: 28, r: 8, t: 12, b: 24 }
  const bw = recent.length ? Math.min(32, (W - pad.l - pad.r) / recent.length) : 0
  const y = (g: number) => pad.t + (H - pad.t - pad.b) * (1 - g / 10)

  return (
    <div className="stack">
      <h1 className="screen-title">Your progress</h1>
      <div className="stat-row">
        {[['Day streak', me.streak, `Best: ${me.best_streak}`], ['Lessons done', lessonsDone, `of ${CHAPTERS.length * 10}`],
          ['Average grade', avg, 'out of 10'], ['Words & kana', known, 'in your memory'], ['Time learning', minutes, 'minutes'], ['XP', me.xp, 'total']]
          .map(([label, value, sub]) => (
            <div key={label as string} className="stat glass"><span className="small muted">{label}</span><b className="num">{value}</b><span className="small muted">{sub}</span></div>
          ))}
      </div>

      <section className="panel glass stack">
        <div className="row spread">
          <h2 className="panel-title">Recent grades</h2>
          <button className="btn btn-ghost btn-small" onClick={() => setTable(!table)} aria-pressed={table}>
            {table ? 'Show chart' : 'Show table'}
          </button>
        </div>
        {!recent.length && <p className="muted">Finish your first lesson and your grades appear here.</p>}
        {recent.length > 0 && !table && (
          <div className="chart-wrap">
            <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Bar chart of your last ${recent.length} grades`} onMouseLeave={() => setHover(null)}>
              {[0, 5, 10].map((g) => (
                <g key={g}>
                  <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} stroke="var(--line)" strokeWidth={1} />
                  <text x={pad.l - 8} y={y(g) + 4} textAnchor="end" fontSize="11" fill="var(--text-3)">{g}</text>
                </g>
              ))}
              {recent.map((h, i) => {
                const x = pad.l + i * bw + 1, w = Math.max(2, bw - 2), top = y(h.grade), base = y(0)
                const r = Math.min(4, w / 2)
                return (
                  <g key={h.at} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)}>
                    <rect x={x - 1} y={pad.t} width={bw} height={base - pad.t} fill="transparent" />
                    <path d={`M${x} ${base} V${top + r} Q${x} ${top} ${x + r} ${top} H${x + w - r} Q${x + w} ${top} ${x + w} ${top + r} V${base} Z`}
                      fill={h.kind === 'chapter_test' ? 'var(--amber)' : 'var(--blossom)'} opacity={hover === null || hover === i ? 1 : 0.5} />
                  </g>
                )
              })}
            </svg>
            {hover !== null && recent[hover] && (
              <div className="tip glass strong small" style={{ left: `${Math.min(70, (hover / recent.length) * 100)}%` }}>
                <b className="num">{recent[hover].grade}/10</b> · {label(recent[hover].lesson)}<br />
                <span className="muted num">{new Date(recent[hover].at).toLocaleDateString()} · {recent[hover].correct}/{recent[hover].total} right</span>
              </div>
            )}
            <div className="legend small muted">
              <span><i style={{ background: 'var(--blossom)' }} />Lesson</span>
              <span><i style={{ background: 'var(--amber)' }} />Chapter test</span>
            </div>
          </div>
        )}
        {recent.length > 0 && table && (
          <table className="grades small">
            <thead><tr><th>Date</th><th>Lesson</th><th className="num">Right</th><th className="num">Grade</th></tr></thead>
            <tbody>{[...recent].reverse().map((h) => (
              <tr key={h.at}>
                <td>{new Date(h.at).toLocaleDateString()}</td><td>{label(h.lesson)}</td>
                <td className="num">{h.correct}/{h.total}</td><td className="num"><b>{h.grade}</b></td>
              </tr>))}
            </tbody>
          </table>
        )}
      </section>

      <section className="panel glass stack">
        <div className="row spread">
          <h2 className="panel-title">Kana memory</h2>
          <div className="seg" role="group" aria-label="Alphabet">
            <button aria-pressed={!kata} onClick={() => setKata(false)}>ひらがな</button>
            <button aria-pressed={kata} onClick={() => setKata(true)}>カタカナ</button>
          </div>
        </div>
        <div className="heat">
          {kanaTable.map(([k, r]) => {
            const lv = LEVELS[level(p.srs[`${kata ? 'kt' : 'k'}.${r}`])]
            return <div key={k} style={{ background: lv.bg, color: lv.fg }} title={`${k} (${r}): ${lv.label}`} lang="ja">{k}</div>
          })}
        </div>
        <div className="legend small muted">
          {LEVELS.map((l) => <span key={l.label}><i style={{ background: l.bg }} />{l.label}</span>)}
        </div>
      </section>
    </div>
  )
}

function label(lessonId: string) {
  if (lessonId === 'review') return 'Review'
  const c = CHAPTERS.find((x) => lessonId.startsWith(x.id + '.'))
  if (lessonId.startsWith('sc.')) return 'Speaking'
  if (!c) return lessonId
  if (lessonId.endsWith('.test')) return `Ch ${c.n} test`
  const s = c.sessions.find((x) => x.id === lessonId)
  return s ? `Ch ${c.n}: ${s.title}` : lessonId
}
