// Text-to-speech (device voices), speech recognition (where the browser has it) and small UI sounds.
import { display } from './engine'

let rate = 0.85
export const setRate = (r: number) => { rate = r }

function jaVoice(): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('ja'))
  // Prefer higher quality voices when the device has them.
  return voices.find((v) => /Kyoko|O-ren|Google|Enhanced|Premium|Nanami/i.test(v.name)) ?? voices[0]
}

export const canSpeak = () => typeof speechSynthesis !== 'undefined'

export function say(jp: string, slow = false) {
  if (!canSpeak()) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(display(jp))
  u.lang = 'ja-JP'
  u.rate = slow ? rate * 0.7 : rate
  const v = jaVoice()
  if (v) u.voice = v
  speechSynthesis.speak(u)
}

type Rec = { lang: string; interimResults: boolean; maxAlternatives: number; start(): void; abort(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }

const RecCtor = (globalThis as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec })
const Recognition = RecCtor.SpeechRecognition ?? RecCtor.webkitSpeechRecognition
// Electron ships the API but not Google's speech service, so the desktop app uses shadowing instead.
export const canListen = () => !!Recognition && !/KanaPathDesktop/.test(navigator.userAgent)

/** Listens once and resolves with every alternative heard ([] if nothing). */
export function listen(): { done: Promise<string[]>; stop: () => void } {
  if (!Recognition) return { done: Promise.reject(new Error('unsupported')), stop: () => {} }
  const r = new Recognition()
  r.lang = 'ja-JP'
  r.interimResults = false
  r.maxAlternatives = 5
  const done = new Promise<string[]>((resolve, reject) => {
    let heard: string[] = []
    r.onresult = (e) => { heard = Array.from(e.results[0] ?? [], (a) => a.transcript) }
    r.onerror = (e) => (e.error === 'no-speech' || e.error === 'aborted' ? resolve([]) : reject(new Error(e.error)))
    r.onend = () => resolve(heard)
  })
  r.start()
  return { done, stop: () => r.abort() }
}

// --- UI sounds: tiny synthesized chimes, no audio files ---
let ctx: AudioContext | null = null
let soundsOn = true
export const setSounds = (on: boolean) => { soundsOn = on }

function tone(freq: number, at: number, dur: number, gain = 0.08, type: OscillatorType = 'sine', slideTo?: number) {
  ctx ??= new AudioContext()
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  const t = ctx.currentTime + at
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(gain, t + 0.003)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

/** A short burst of filtered noise, for the woody attack of a tap. */
function noise(dur: number, freq: number, q: number, gain: number) {
  ctx ??= new AudioContext()
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2
  const src = ctx.createBufferSource()
  const f = ctx.createBiquadFilter()
  const g = ctx.createGain()
  src.buffer = buf
  f.type = 'bandpass'
  f.frequency.value = freq
  f.Q.value = q
  g.gain.value = gain
  src.connect(f).connect(g).connect(ctx.destination)
  src.start()
}

/** Button sounds. Samples to choose from: docs/sounds/index.html (now C1 wood block, D9 wooden "no"). */
export function tap(kind: 'click' | 'denied') {
  if (!soundsOn) return
  try {
    if (kind === 'click') { tone(900, 0, 0.06, 0.22); tone(1800, 0, 0.025, 0.08, 'triangle'); noise(0.012, 2500, 3, 0.2) }
    else { tone(500, 0, 0.06, 0.2); tone(420, 0.08, 0.07, 0.2) }
  } catch { /* audio not allowed yet */ }
}

// Pentatonic (yo scale feel): D E G A B
export function chime(kind: 'right' | 'wrong' | 'finish') {
  if (!soundsOn) return
  try {
    if (kind === 'right') { tone(880, 0, 0.25); tone(1318.5, 0.08, 0.35) }
    else if (kind === 'wrong') { tone(220, 0, 0.3, 0.06, 'triangle') }
    else [587.3, 659.3, 784, 880, 987.8, 1174.7].forEach((f, i) => tone(f, i * 0.09, 0.6, 0.07))
  } catch { /* audio not allowed yet */ }
}
