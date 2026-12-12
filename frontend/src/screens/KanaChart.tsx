import { useState } from 'react'
import { DAKUTEN_TABLE, HIRAGANA_TABLE, KATAKANA_TABLE, toKatakana } from '../content/kana'
import { say } from '../speech'

// Gojūon layout: rows of 5, gaps where a sound doesn't exist.
const LAYOUT = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'や ゆ よ', 'らりるれろ', 'わ   を', 'ん    ']

export default function KanaChart() {
  const [kata, setKata] = useState(false)
  const table = new Map([...HIRAGANA_TABLE, ...DAKUTEN_TABLE].map(([k, r]) => [k, r]))
  const kt = new Map(KATAKANA_TABLE.map(([k, r]) => [k, r]))
  const cell = (c: string, i: number) => {
    if (c === ' ') return <div key={i} className="kana-cell empty" />
    const k = kata ? toKatakana(c) : c
    const r = kata ? kt.get(k) ?? table.get(c) : table.get(c)
    return (
      <button key={i} className="kana-cell" onClick={() => say(k)} aria-label={`${k}, ${r}. Play sound`}>
        <b lang="ja">{k}</b><span>{r}</span>
      </button>
    )
  }
  return (
    <div className="stack">
      <div className="row spread">
        <h1 className="screen-title">Kana chart</h1>
        <div className="seg" role="group" aria-label="Alphabet">
          <button aria-pressed={!kata} onClick={() => setKata(false)}>ひらがな</button>
          <button aria-pressed={kata} onClick={() => setKata(true)}>カタカナ</button>
        </div>
      </div>
      <p className="muted">Tap any kana to hear it.</p>
      <section className="panel glass"><div className="kana-grid">{LAYOUT.flatMap((row) => [...row.padEnd(5)].map(cell))}</div></section>
      <h2 style={{ fontSize: '1.3rem' }}>With marks (voiced)</h2>
      <section className="panel glass"><div className="kana-grid">{DAKUTEN_TABLE.map(([k], i) => cell(k, i))}</div></section>
    </div>
  )
}
