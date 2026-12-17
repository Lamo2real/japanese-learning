import { useRef, useState } from 'react'
import { ApiError, authenticate } from '../api'

export default function Auth({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<'register' | 'login'>(localStorage.getItem('kp_has_account') ? 'login' : 'register')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const password = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const registering = mode === 'register'

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await authenticate(mode, form)
      localStorage.setItem('kp_has_account', '1')
      onDone()
    } catch (err) {
      // 409 duplicate, 403 reserved: both mean this person should log in, so steer them there calmly
      if (registering && err instanceof ApiError && (err.status === 409 || err.status === 403)) {
        setMode('login')
        setNotice('You already have an account. Enter your password to log in.')
        password.current?.select()
        return
      }
      setError(err instanceof Error ? err.message : 'Could not reach the server. Check your connection.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <form className="auth-card glass strong" onSubmit={submit}>
        <h1 className="auth-title">さくらみち<small>Learn to read, write and speak Japanese, five minutes at a time.</small></h1>
        <div className="tabs" role="tablist" data-mode={mode}>
          <button type="button" role="tab" aria-selected={mode === 'register'} onClick={() => { setMode('register'); setNotice('') }}>New here</button>
          <button type="button" role="tab" aria-selected={mode === 'login'} onClick={() => setMode('login')}>I have an account</button>
        </div>
        {/* Both modes keep every row in the DOM; the extra rows fold away, so the switch slides instead of jumping. */}
        <div className={`reveal${registering ? ' open' : ''}`} aria-hidden={!registering}>
          <div className="field">
            <label htmlFor="name">Your first name</label>
            <input className="input" id="name" name="name" autoComplete="given-name" required maxLength={40} disabled={!registering} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" autoComplete="email" inputMode="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input ref={password} className="input" id="password" name="password" type="password" minLength={8} maxLength={128} required
            autoComplete={registering ? 'new-password' : 'current-password'} />
          <div className={`reveal${registering ? ' open' : ''}`} aria-hidden={!registering}>
            <span className="small muted">At least 8 characters. You'll stay logged in on this device.</span>
          </div>
        </div>
        {notice && <p className="auth-notice" role="status">{notice}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'One moment…' : registering ? 'Create my account' : 'Log in'}
        </button>
        <div className={`reveal${registering ? ' open' : ''}`} aria-hidden={!registering}>
          <button type="button" className="auth-switch" onClick={() => setMode('login')} disabled={!registering}>
            Already learning with us? Log in
          </button>
        </div>
      </form>
    </div>
  )
}
