// Text-to-speech (device voices), speech recognition (where the browser has it) and small UI sounds.
import { display } from './engine'
import { audioKey } from './speechTexts'

let rate = 0.85
export const setRate = (r: number) => { rate = r }

function jaVoice(): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('ja'))
  // Prefer higher quality voices when the device has them.
  return voices.find((v) => /Kyoko|O-ren|Google|Enhanced|Premium|Nanami/i.test(v.name)) ?? voices[0]
}

export const canSpeak = () => typeof speechSynthesis !== 'undefined'

/** Where to add a Japanese voice on this device, for the hint shown when there is none. */
function voiceHelp() {
  const ua = navigator.userAgent
  if (/Windows/.test(ua)) return 'Windows Settings › Time & language › Speech › Add voices › Japanese, then restart the app.'
  if (/Mac OS X/.test(ua) && !/iPhone|iPad/.test(ua)) return 'System Settings › Accessibility › Spoken Content › System voice › Manage voices › Japanese.'
  if (/Android/.test(ua)) return 'Settings › Text-to-speech › install Japanese voice data.'
  return 'Add a Japanese voice in your device settings.'
}

let hinted = false
function noVoiceHint() {
  if (hinted) return
  hinted = true
  const el = document.createElement('div')
  el.className = 'toast glass strong'
  el.setAttribute('role', 'status')
  el.innerHTML = '<b>No Japanese voice on this device</b><span></span><button class="btn btn-ghost">OK</button>'
  el.querySelector('span')!.textContent = voiceHelp()
  el.querySelector('button')!.onclick = () => el.remove()
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 15000)
}

let clip: { el: HTMLAudioElement; gain: GainNode } | null = null

/** One shared AudioContext for voice and UI sounds. It stays awake, so Windows never clips the start of a sound. */
function out() {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

/** Plays the recorded file for this text; falls back to the device voice when there is none. */
export function say(jp: string, slow = false) {
  const c = out()
  if (clip) { // fade the previous clip out instead of cutting it off mid-sound
    const { el, gain } = clip
    gain.gain.setTargetAtTime(0, c.currentTime, 0.02)
    setTimeout(() => el.pause(), 120)
  }
  if (canSpeak()) speechSynthesis.cancel()
  const el = new Audio(`/audio/${audioKey(jp)}.mp3`)
  el.preload = 'auto'
  el.playbackRate = (slow ? rate * 0.7 : rate) / 0.85 // files are recorded at the default 0.85 pace
  el.preservesPitch = true
  const gain = c.createGain()
  gain.gain.setValueAtTime(0, c.currentTime)
  gain.gain.linearRampToValueAtTime(1, c.currentTime + 0.025) // a soft start, no click
  c.createMediaElementSource(el).connect(gain).connect(c.destination)
  clip = { el, gain }
  // Only a file that cannot load falls back. Blocked autoplay (no tap yet) and a play cut short by the next one stay quiet.
  el.play().catch((e: DOMException) => { if (e.name === 'NotSupportedError') deviceSay(jp, slow) })
}

function deviceSay(jp: string, slow: boolean) {
  if (!canSpeak()) return noVoiceHint()
  // Voices load late on some browsers; only call it missing once the list has arrived.
  if (speechSynthesis.getVoices().length && !jaVoice()) return noVoiceHint()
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
  const ctx = out()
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

/** Button sounds, picked from docs/sounds/index.html: C5 soft pop, D4 falling pair. */
export function tap(kind: 'click' | 'denied') {
  if (!soundsOn) return
  try {
    if (kind === 'click') tone(400, 0, 0.04, 0.2, 'sine', 900)
    else { tone(440, 0, 0.08, 0.12, 'triangle'); tone(330, 0.08, 0.12, 0.12, 'triangle') }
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
