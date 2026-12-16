// Access token lives in memory only (15 min). The refresh token is an httpOnly cookie (30 days,
// renewed on every refresh), so the learner stays logged in as long as they open the app monthly.
let access: string | null = null
let expiresAt = 0
let refreshing: Promise<boolean | null> | null = null

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function readError(r: Response): Promise<ApiError> {
  let msg = 'Something went wrong. Please try again.'
  try {
    const body = await r.json()
    if (typeof body.detail === 'string') msg = body.detail
    else if (Array.isArray(body.detail) && body.detail[0]?.msg) msg = String(body.detail[0].msg).replace(/^Value error, /, '')
  } catch { /* keep default */ }
  return new ApiError(r.status, msg)
}

function store(body: { access_token: string; expires_in: number }) {
  access = body.access_token
  expiresAt = Date.now() + (body.expires_in - 60) * 1000 // refresh a minute early
}

/** Single-flight refresh, so parallel requests don't rotate the cookie twice.
 * true = logged in, false = logged out (401), null = can't tell right now (offline or server error). */
export function refresh(): Promise<boolean | null> {
  refreshing ??= fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
    .then(async (r) => {
      if (r.status === 401) {
        // Was logged in, now the refresh cookie is gone or expired: send the learner to the login screen.
        if (access) dispatchEvent(new Event('kp-signed-out'))
        access = null
        return false
      }
      if (!r.ok) return null
      store(await r.json())
      return true
    })
    .catch(() => null)
    .finally(() => { refreshing = null })
  return refreshing
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!access || Date.now() > expiresAt) await refresh()
  const go = () => fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(access ? { Authorization: `Bearer ${access}` } : {}), ...init.headers },
  })
  let r = await go()
  if (r.status === 401 && (await refresh())) r = await go()
  if (!r.ok) throw await readError(r)
  return r.status === 204 ? (undefined as T) : r.json()
}

export async function authenticate(kind: 'login' | 'register', body: Record<string, string>) {
  const r = await fetch(`/api/auth/${kind}`, {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  if (!r.ok) throw await readError(r)
  store(await r.json())
}

export async function logout() {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {})
  access = null
}

export interface Me { email: string; name: string; xp: number; streak: number; best_streak: number; last_day?: string; settings: Partial<Settings>; admin?: boolean }
export interface Progress {
  lessons: Record<string, { best: number; last: number; attempts: number }>
  history: { at: string; lesson: string; kind: string; grade: number; correct: number; total: number; seconds: number }[]
  srs: Record<string, { due: string; reps: number; lapses: number }>
  due: string[]
}
export interface SessionResult { grade: number; xp: number; total_xp: number; streak: number; best: number; passed: boolean }

export interface Settings {
  theme: 'night' | 'day'
  petals: 'many' | 'few' | 'off'
  voiceRate: number
  autoplay: boolean
  sounds: boolean
  speaking: boolean
  romaji: boolean
  dailyGoal: number
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'night', petals: 'many', voiceRate: 0.85, autoplay: true, sounds: true, speaking: true, romaji: true, dailyGoal: 2,
}

export const localDay = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
