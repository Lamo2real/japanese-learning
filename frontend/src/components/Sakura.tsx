import { useEffect, useRef } from 'react'

type Petal = { x: number; y: number; z: number; vx: number; vy: number; rot: number; vr: number; flip: number; vf: number; hue: number; life?: number }

const BURST = 'kp-burst'
/** Fire a petal burst from a screen point (the result-screen moment). */
export const burst = (x: number, y: number) => window.dispatchEvent(new CustomEvent(BURST, { detail: { x, y } }))

function petalPath(c: CanvasRenderingContext2D, s: number) {
  // A cherry petal: rounded body with the small notch at its tip.
  c.beginPath()
  c.moveTo(0, s)
  c.bezierCurveTo(-s * 0.9, s * 0.4, -s * 0.7, -s * 0.8, -s * 0.12, -s)
  c.lineTo(0, -s * 0.78)
  c.lineTo(s * 0.12, -s)
  c.bezierCurveTo(s * 0.7, -s * 0.8, s * 0.9, s * 0.4, 0, s)
  c.closePath()
}

export default function Sakura({ density }: { density: 'many' | 'few' | 'off' }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const c = canvas.getContext('2d')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0, h = 0, raf = 0, t = 0
    const dpr = Math.min(2, devicePixelRatio || 1)
    const resize = () => {
      w = innerWidth; h = innerHeight
      canvas.width = w * dpr; canvas.height = h * dpr
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    addEventListener('resize', resize)

    const count = density === 'off' ? 0 : Math.round((density === 'many' ? 46 : 18) * Math.min(1.6, Math.max(0.6, (w * h) / (1440 * 900))))
    const spawn = (anywhere: boolean): Petal => ({
      x: Math.random() * w * 1.2 - w * 0.1, y: anywhere ? Math.random() * h : -20 - Math.random() * 60,
      z: 0.35 + Math.random() * 0.9, vx: 0.2 + Math.random() * 0.5, vy: 0.45 + Math.random() * 0.6,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.03, flip: Math.random() * 6.28, vf: 0.02 + Math.random() * 0.03,
      hue: 345 + Math.random() * 15,
    })
    const petals: Petal[] = Array.from({ length: count }, () => spawn(true))
    const extra: Petal[] = []

    const onBurst = (e: Event) => {
      const { x, y } = (e as CustomEvent).detail
      for (let i = 0; i < 70; i++) {
        const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 7
        extra.push({ ...spawn(false), x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 3, z: 0.7 + Math.random() * 0.8, life: 1 })
      }
    }
    addEventListener(BURST, onBurst)

    const draw = (p: Petal, alpha: number) => {
      const s = 7 * p.z
      c.save()
      c.translate(p.x, p.y)
      c.rotate(p.rot)
      c.scale(1, Math.cos(p.flip)) // tumbling: the petal turns edge-on and back
      petalPath(c, s)
      const shade = 0.75 + 0.25 * Math.abs(Math.cos(p.flip))
      c.fillStyle = `hsla(${p.hue}, 80%, ${Math.round(82 * shade)}%, ${alpha * (0.45 + p.z * 0.45)})`
      c.fill()
      c.restore()
    }

    const frame = () => {
      t += 1
      c.clearRect(0, 0, w, h)
      const wind = Math.sin(t / 240) * 0.6 + Math.sin(t / 97) * 0.25 // slow gusts
      for (const p of petals) {
        p.x += (p.vx + wind) * p.z
        p.y += p.vy * p.z
        p.x += Math.sin((t + p.hue * 10) / 60) * 0.3
        p.rot += p.vr; p.flip += p.vf
        if (p.y > h + 20 || p.x > w + 40 || p.x < -60) Object.assign(p, spawn(false))
        draw(p, 1)
      }
      for (let i = extra.length - 1; i >= 0; i--) {
        const p = extra[i]
        p.vx *= 0.97; p.vy = p.vy * 0.97 + 0.12
        p.x += p.vx; p.y += p.vy; p.rot += p.vr * 4; p.flip += p.vf * 2
        p.life! -= 0.008
        if (p.life! <= 0) extra.splice(i, 1)
        else draw(p, Math.min(1, p.life! * 2))
      }
      raf = requestAnimationFrame(frame)
    }
    if (reduced) petals.forEach((p) => draw(p, 1))
    else raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('resize', resize)
      removeEventListener(BURST, onBurst)
    }
  }, [density])

  return (
    <div className="scene" aria-hidden="true">
      <div className="moon" />
      <Branch className="branch branch-left" />
      <Branch className="branch branch-right" />
      <canvas ref={ref} className="petals" />
    </div>
  )
}

// A blossoming branch: dark limbs with clusters of glowing flowers. Deterministic, so it never jumps.
function Branch({ className }: { className: string }) {
  const blossoms: [number, number, number][] = []
  let s = 7
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280
  const limbs = [[0, 40, 180, 120, 340, 110], [120, 100, 200, 190, 300, 230], [0, 200, 90, 250, 210, 320], [200, 110, 260, 60, 330, 40]]
  for (const [x0, y0, , , x2, y2] of limbs) for (let i = 0; i < 14; i++) {
    const k = r()
    blossoms.push([x0 + (x2 - x0) * k + (r() - 0.5) * 50, y0 + (y2 - y0) * k + (r() - 0.5) * 50, 6 + r() * 10])
  }
  return (
    <svg className={className} viewBox="0 0 360 340" preserveAspectRatio="xMinYMin meet">
      <defs>
        <radialGradient id="bl" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="oklch(0.95 0.04 355)" />
          <stop offset="60%" stopColor="oklch(0.82 0.09 355)" />
          <stop offset="100%" stopColor="oklch(0.70 0.12 355)" stopOpacity="0" />
        </radialGradient>
      </defs>
      {limbs.map(([x0, y0, cx, cy, x2, y2], i) => (
        <path key={i} d={`M${x0} ${y0} Q${cx} ${cy} ${x2} ${y2}`} stroke="oklch(0.16 0.02 300)" strokeWidth={i === 0 ? 14 : 7}
          strokeLinecap="round" fill="none" />
      ))}
      {blossoms.map(([x, y, rad], i) => <circle key={i} cx={x} cy={y} r={rad} fill="url(#bl)" opacity={0.55 + (i % 5) * 0.09} />)}
    </svg>
  )
}
