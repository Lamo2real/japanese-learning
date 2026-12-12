import { Mic, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { bind, unbind } from 'wanakana'
import { display, isCorrect, isKataAnswer, romaji, shuffle, speechMatches, type Ex } from '../engine'
import type { Item } from '../content'
import { canListen, listen, say } from '../speech'

export type Answer = (correct: boolean, opts?: { skip?: boolean }) => void

function Prompt({ item, showRomaji }: { item: Item; showRomaji: boolean }) {
  const cls = item.kind === 'kana' ? 'big-kana' : item.kind === 'sentence' ? 'sentence' : 'big-word'
  return (
    <div>
      <p className={cls} lang="ja">{display(item.jp)}</p>
      {showRomaji && item.kind !== 'kana' && <p className="roma">{romaji(item.jp)}</p>}
    </div>
  )
}

function SoundButton({ jp, big }: { jp: string; big?: boolean }) {
  return (
    <button className={`listen-btn ${big ? '' : 'small'}`} onClick={() => say(jp)} aria-label="Play the sound again">
      <Volume2 size={big ? 40 : 22} aria-hidden="true" />
    </button>
  )
}

function CheckButton({ disabled, onClick, label = 'Check' }: { disabled?: boolean; onClick: () => void; label?: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Enter' && !disabled && !e.isComposing) { e.preventDefault(); onClick() } }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [disabled, onClick])
  return <button className="btn btn-primary btn-block" disabled={disabled} onClick={onClick}>{label}</button>
}

export function ExerciseView({ ex, onAnswer, settings, graded }: {
  ex: Ex; onAnswer: Answer; settings: { autoplay: boolean; romaji: boolean; speaking: boolean }; graded: boolean
}) {
  const showRomaji = settings.romaji && !graded
  switch (ex.t) {
    case 'intro': return <Intro item={ex.item} onAnswer={onAnswer} autoplay={settings.autoplay} />
    case 'choose': return <Choose ex={ex} onAnswer={onAnswer} autoplay={settings.autoplay} showRomaji={showRomaji} />
    case 'type': return <TypeIt item={ex.item} onAnswer={onAnswer} graded={graded} />
    case 'tiles': return <Tiles item={ex.item} tiles={ex.tiles} onAnswer={onAnswer} />
    case 'match': return <Match items={ex.items} onAnswer={onAnswer} />
    case 'speak': return <Speak item={ex.item} onAnswer={onAnswer} />
  }
}

function Intro({ item, onAnswer, autoplay }: { item: Item; onAnswer: Answer; autoplay: boolean }) {
  useEffect(() => { if (autoplay) say(item.jp) }, [item, autoplay])
  return (
    <>
      <div className="card glass strong">
        <p className="ask">New {item.kind === 'kana' ? 'kana' : item.kind}</p>
        <Prompt item={item} showRomaji={item.kind !== 'kana'} />
        <p className="meaning">{item.kind === 'kana' ? `"${item.en}"` : item.en}</p>
        <SoundButton jp={item.jp} big />
        {item.hint && <p className="hint">{item.hint}</p>}
      </div>
      <div className="footer"><CheckButton label="Got it" onClick={() => onAnswer(true)} /></div>
    </>
  )
}

function Choose({ ex, onAnswer, autoplay, showRomaji }: { ex: Extract<Ex, { t: 'choose' }>; onAnswer: Answer; autoplay: boolean; showRomaji: boolean }) {
  const [sel, setSel] = useState<string | null>(null)
  const { item, mode } = ex
  useEffect(() => { setSel(null); if (mode === 'listen' || (autoplay && mode === 'read')) say(item.jp) }, [ex, mode, item, autoplay])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= ex.options.length) setSel(ex.options[n - 1]) }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [ex])
  const optsJp = mode !== 'read'
  const ask = mode === 'listen' ? 'What did you hear?' : mode === 'read'
    ? (item.kind === 'kana' ? 'How do you read this?' : 'What does this mean?')
    : (item.kind === 'kana' ? `Which one is "${item.en}"?` : `Which one means "${item.en}"?`)
  return (
    <>
      <div className="card glass strong">
        <p className="ask">{ask}</p>
        {mode === 'read' && <Prompt item={item} showRomaji={showRomaji} />}
        {mode === 'listen' && <SoundButton jp={item.jp} big />}
        <div className="options" role="group">
          {ex.options.map((o) => (
            <button key={o} className={`opt ${optsJp ? 'jp' : ''}`} aria-pressed={sel === o} onClick={() => setSel(o)} lang={optsJp ? 'ja' : undefined}>
              {optsJp ? display(o) : o}
            </button>
          ))}
        </div>
      </div>
      <div className="footer"><CheckButton disabled={!sel} onClick={() => onAnswer(sel === ex.answer)} /></div>
    </>
  )
}

function TypeIt({ item, onAnswer, graded }: { item: Item; onAnswer: Answer; graded: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  const [val, setVal] = useState('')
  const kata = isKataAnswer(item.jp)
  useEffect(() => {
    const el = ref.current!
    setVal('')
    el.value = ''
    // Romaji typed on a laptop turns into kana as you type; a phone's kana keyboard passes straight through.
    bind(el, { IMEMode: kata ? 'toKatakana' : 'toHiragana' })
    el.focus()
    return () => unbind(el)
  }, [item, kata])
  const prompt = item.kind === 'kana' ? `Write "${item.en}" in ${kata ? 'katakana' : 'hiragana'}` : `Write this in Japanese${kata ? ' (katakana)' : ''}`
  return (
    <>
      <div className="card glass strong">
        <p className="ask">{prompt}</p>
        {item.kind !== 'kana' && <p className="meaning">{item.en}</p>}
        {!graded && item.kind !== 'kana' && <SoundButton jp={item.jp} />}
        <input ref={ref} className="input jp" lang="ja" style={{ fontSize: '1.6rem', textAlign: 'center' }}
          aria-label="Your answer in kana" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
          onInput={(e) => setVal(e.currentTarget.value)} placeholder={kata ? 'カタカナ' : 'ひらがな'} />
        <p className="small muted" style={{ textAlign: 'center' }}>Use your phone's Japanese keyboard, or type romaji and it turns into kana.</p>
      </div>
      <div className="footer"><CheckButton disabled={!val.trim()} onClick={() => onAnswer(isCorrect(ref.current!.value, item))} /></div>
    </>
  )
}

function Tiles({ item, tiles, onAnswer }: { item: Item; tiles: string[]; onAnswer: Answer }) {
  const [picked, setPicked] = useState<number[]>([])
  useEffect(() => setPicked([]), [item])
  const answer = picked.map((i) => tiles[i]).join(' ')
  return (
    <>
      <div className="card glass strong">
        <p className="ask">Build this sentence in Japanese</p>
        <p className="meaning">{item.en}</p>
        <div className="tiles-answer" aria-label="Your sentence" lang="ja">
          {picked.map((i, k) => (
            <button key={k} className="tile" onClick={() => setPicked(picked.filter((_, j) => j !== k))}>{tiles[i]}</button>
          ))}
        </div>
        <div className="tiles" lang="ja">
          {tiles.map((t, i) => (
            <button key={i} className="tile" disabled={picked.includes(i)} onClick={() => setPicked([...picked, i])}>{t}</button>
          ))}
        </div>
      </div>
      <div className="footer"><CheckButton disabled={!picked.length} onClick={() => onAnswer(isCorrect(answer, item))} /></div>
    </>
  )
}

function Match({ items, onAnswer }: { items: Item[]; onAnswer: Answer }) {
  const left = useMemo(() => shuffle(items), [items])
  const right = useMemo(() => shuffle(items), [items])
  const [sel, setSel] = useState<string | null>(null)
  const [done, setDone] = useState<string[]>([])
  const [miss, setMiss] = useState<string | null>(null)
  const [mistakes, setMistakes] = useState(0)
  useEffect(() => {
    if (done.length === items.length) {
      const t = setTimeout(() => onAnswer(mistakes === 0), 300)
      return () => clearTimeout(t)
    }
  }, [done, items.length, mistakes, onAnswer])
  const pickRight = (id: string) => {
    if (!sel) return
    if (sel === id) { setDone([...done, id]); setSel(null) }
    else { setMistakes(mistakes + 1); setMiss(id); setTimeout(() => setMiss(null), 500) }
  }
  return (
    <div className="card glass strong">
      <p className="ask">Tap the matching pairs</p>
      <div className="match">
        <div className="stack" style={{ gap: 10 }}>
          {left.map((i) => (
            <button key={i.id} className={`opt jp ${done.includes(i.id) ? 'done right' : ''}`} disabled={done.includes(i.id)}
              aria-pressed={sel === i.id} onClick={() => { setSel(i.id); say(i.jp) }} lang="ja">{display(i.jp)}</button>
          ))}
        </div>
        <div className="stack" style={{ gap: 10 }}>
          {right.map((i) => (
            <button key={i.id} className={`opt ${done.includes(i.id) ? 'done right' : miss === i.id ? 'wrong' : ''}`}
              disabled={done.includes(i.id)} onClick={() => pickRight(i.id)}>{i.en}</button>
          ))}
        </div>
      </div>
    </div>
  )
}

function Speak({ item, onAnswer }: { item: Item; onAnswer: Answer }) {
  const [state, setState] = useState<'idle' | 'listening' | 'missed' | 'error'>('idle')
  const [heard, setHeard] = useState('')
  const stopRef = useRef<() => void>(() => {})
  useEffect(() => { say(item.jp); return () => stopRef.current() }, [item])
  const start = async () => {
    setState('listening')
    const l = listen()
    stopRef.current = l.stop
    try {
      const alts = await l.done
      if (alts.some((a) => speechMatches(a, item))) return onAnswer(true)
      setHeard(alts[0] ?? '')
      setState('missed')
    } catch {
      setState('error')
    }
  }
  return (
    <>
      <div className="card glass strong">
        <p className="ask">Say it out loud</p>
        <Prompt item={item} showRomaji />
        <p className="meaning">{item.en}</p>
        <SoundButton jp={item.jp} />
        {canListen() ? (
          <button className={`mic ${state === 'listening' ? 'on' : ''}`} onClick={start} disabled={state === 'listening'}
            aria-label={state === 'listening' ? 'Listening' : 'Tap and speak'}>
            <Mic size={44} aria-hidden="true" />
          </button>
        ) : <p className="hint">This browser can't listen. Say it out loud anyway (shadowing still works), then tap "I said it".</p>}
        <p className="small muted" style={{ textAlign: 'center' }} role="status">
          {state === 'listening' ? 'Listening… speak now.' : state === 'missed' ? `Heard "${heard || 'nothing'}". Listen once more and try again.`
            : state === 'error' ? 'The microphone is not available. Check the permission, or skip.' : 'Tap the microphone, then speak.'}
        </p>
      </div>
      <div className="footer row">
        <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => onAnswer(true, { skip: true })}>
          {canListen() ? "Can't talk now" : 'I said it'}
        </button>
      </div>
    </>
  )
}
