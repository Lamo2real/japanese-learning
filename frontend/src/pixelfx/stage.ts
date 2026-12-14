// One full-screen pixel canvas that plays pixelfx one-shots over the app (vendored from github.com/patch-gg/pixelfx, MIT).
import { createFrame, clearFrame, createFx, composite } from './core/index.js'
import * as collect from './fx/pickups/collect-burst.js'
import * as combo from './fx/ui/combo-counter.js'
import * as banner from './fx/ui/quest-complete.js'
import * as confetti from './fx/ui/confetti.js'
import * as firework from './fx/explosions/firework-burst.js'

const EFFECTS = { collect, combo, banner, confetti, firework }
export type FxName = keyof typeof EFFECTS

type Fx = ReturnType<typeof createFx>
const live: Fx[] = []
let canvas: HTMLCanvasElement | null = null
let ctx: CanvasRenderingContext2D | null = null
let frame: ReturnType<typeof createFrame> | null = null
let img: ImageData | null = null
let last = 0
let raf = 0

/** CSS pixels per art pixel: chunky on phones, a bit chunkier on big monitors. */
const pixel = () => (innerWidth >= 1600 ? 4 : 3)

function size() {
  if (!canvas || !ctx) return
  const s = pixel()
  const w = Math.ceil(innerWidth / s), h = Math.ceil(innerHeight / s)
  if (frame && frame.w === w && frame.h === h) return
  canvas.width = w
  canvas.height = h
  frame = createFrame(w, h)
  img = ctx.createImageData(w, h)
}

function mount() {
  if (canvas) return
  canvas = document.createElement('canvas')
  canvas.className = 'pixel-stage'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  ctx = canvas.getContext('2d')
  addEventListener('resize', size)
  size()
}

function tick(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  if (!frame || !img || !ctx) return
  clearFrame(frame)
  for (let i = live.length - 1; i >= 0; i--) {
    live[i].update(dt)
    if (live[i].done()) live.splice(i, 1)
    else live[i].draw(frame)
  }
  composite(frame, img.data, null, 0.8)
  ctx.putImageData(img, 0, 0)
  raf = live.length ? requestAnimationFrame(tick) : 0
  if (!raf) ctx.clearRect(0, 0, frame.w, frame.h)
}

/** Play an effect centred on a screen point (CSS pixels). Skipped when the user asks for reduced motion. */
export function playFx(name: FxName, x: number, y: number, opts: Record<string, unknown> = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  mount()
  size()
  const s = pixel()
  live.push(createFx(EFFECTS[name], { x: Math.round(x / s), y: Math.round(y / s), ...opts }))
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) }
}

/** Centre of an element, or of the screen. */
export function centerOf(el: Element | null | undefined, dy = 0): [number, number] {
  const r = el?.getBoundingClientRect()
  return r ? [r.left + r.width / 2, r.top + r.height / 2 + dy] : [innerWidth / 2, innerHeight / 2 + dy]
}

// Sakura ramps so the pixel art matches the app.
export const SAKURA = ['#1a0516', '#3d0a33', '#701560', '#b0228f', '#f53cd1', '#ff86e6', '#ffd2f6', '#ffffff']
export const PLUM_RIBBON = ['#1a0516', '#3d0a33', '#5e1450', '#86206e', '#b0388f', '#d968b4', '#f5a8d8']
