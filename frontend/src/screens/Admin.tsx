import { ArrowLeft, RotateCcw, Search, Trash2, UserPlus } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, type Progress } from '../api'
import { navigate, type Ctx } from '../App'

type Learner = { id: string; email: string; name: string; created?: number; xp: number; streak: number; last_day?: string; admin: boolean }
type Detail = Learner & { progress: Progress }

/** Admin only: every learner's account and progress. The server checks the role on every call. */
export default function Admin({ ctx, path }: { ctx: Ctx; path: string }) {
  const id = path.match(/^\/admin\/([0-9a-f]{32})$/)?.[1]
  if (!ctx.me.admin) return <p className="muted">This page is for the admin.</p>
  return id ? <LearnerDetail id={id} /> : <LearnerList />
}

function LearnerList() {
  const [list, setList] = useState<Learner[] | null>(null)
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback(() => api<Learner[]>('/api/admin/users').then(setList).catch((e) => setError(e.message)), [])
  useEffect(() => { load() }, [load])

  const q = query.trim().toLowerCase()
  const shown = list?.filter((u) => !q || u.email.includes(q) || u.name.toLowerCase().includes(q))

  return (
    <div className="stack">
      <div className="row spread">
        <h1 className="screen-title flush">Learners</h1>
        <button className="btn btn-primary" onClick={() => setAdding(!adding)} aria-expanded={adding}><UserPlus size={18} aria-hidden="true" /> Add learner</button>
      </div>
      {adding && <AddLearner onDone={() => { setAdding(false); load() }} />}
      <label className="search glass"><Search size={18} aria-hidden="true" /><input className="input" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search learners" /></label>
      {error && <p className="error" role="alert">{error}</p>}
      {!list && !error && <p className="muted">Loading…</p>}
      {shown && (
        <ul className="admin-list">
          {shown.map((u) => (
            <li key={u.id}>
              <button className="learner glass" onClick={() => navigate(`/admin/${u.id}`)}>
                <span className="grow"><b>{u.name}</b>{u.admin && <span className="tag">Admin</span>}<br /><span className="small muted">{u.email}</span></span>
                <span className="small muted num">{u.xp} XP · {u.last_day ? `last seen ${u.last_day}` : 'not started'}</span>
              </button>
            </li>
          ))}
          {!shown.length && <li className="muted">No learner matches “{query}”.</li>}
        </ul>
      )}
      {list && <p className="small muted num">{list.length} {list.length === 1 ? 'account' : 'accounts'}</p>}
    </div>
  )
}

function AddLearner({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/api/admin/users', { method: 'POST', body: JSON.stringify(f) })
      onDone()
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }
  return (
    <form className="panel glass stack" onSubmit={submit}>
      <h2 className="panel-title">New learner</h2>
      <Field label="Name"><input className="input" required maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Email"><input className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <Field label="First password" help="At least 8 characters. Give it to the learner; they log in with it.">
        <input className="input" required minLength={8} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      </Field>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add learner'}</button>
    </form>
  )
}

function LearnerDetail({ id }: { id: string }) {
  const [u, setU] = useState<Detail | null>(null)
  const [edit, setEdit] = useState({ name: '', email: '', password: '', xp: 0, streak: 0 })
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const load = useCallback(() => api<Detail>(`/api/admin/users/${id}`).then((d) => {
    setU(d)
    setEdit({ name: d.name, email: d.email, password: '', xp: d.xp, streak: d.streak })
  }).catch((e) => setError(e.message)), [id])
  useEffect(() => { load() }, [load])

  const run = async (what: () => Promise<unknown>, done: string) => {
    setError('')
    setNote('')
    try { await what(); setNote(done) } catch (e) { setError((e as Error).message) }
  }
  const save = (e: FormEvent) => {
    e.preventDefault()
    const body: Record<string, unknown> = { name: edit.name, email: edit.email, xp: edit.xp, streak: edit.streak }
    if (edit.password) body.password = edit.password
    run(() => api(`/api/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }).then(load), 'Saved.')
  }
  const reset = () => confirm(`Erase all of ${u!.name}'s progress? Lessons, reviews, history, XP and streak go back to zero. This cannot be undone.`)
    && run(() => api(`/api/admin/users/${id}/progress`, { method: 'DELETE' }).then(load), 'Progress erased.')
  const remove = () => confirm(`Delete ${u!.name} (${u!.email}) and all their data? This cannot be undone.`)
    && run(() => api(`/api/admin/users/${id}`, { method: 'DELETE' }).then(() => navigate('/admin')), '')

  const back = <button className="icon-btn" onClick={() => navigate('/admin')} aria-label="Back to all learners"><ArrowLeft size={22} /></button>
  if (!u) return <div className="stack"><div className="row">{back}</div>{error ? <p className="error" role="alert">{error}</p> : <p className="muted">Loading…</p>}</div>

  const p = u.progress
  return (
    <div className="stack">
      <div className="row">{back}<div><h1 className="screen-title flush">{u.name}</h1><p className="small muted">{u.email}</p></div></div>
      <div className="stat-row">
        {[['Lessons done', Object.keys(p.lessons).length], ['Words & kana', Object.keys(p.srs).length], ['Sessions', p.history.length]]
          .map(([label, value]) => <div key={label} className="stat glass"><span className="small muted">{label}</span><b className="num">{value}</b></div>)}
      </div>

      <form className="panel glass stack" onSubmit={save}>
        <h2 className="panel-title">Account</h2>
        <Field label="Name"><input className="input" required maxLength={40} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
        <Field label="Email"><input className="input" type="email" required value={edit.email} disabled={u.admin} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
        <Field label="New password" help="Leave empty to keep the current one.">
          <input className="input" minLength={8} autoComplete="new-password" value={edit.password} onChange={(e) => setEdit({ ...edit, password: e.target.value })} />
        </Field>
        <div className="row">
          <Field label="XP"><input className="input num" type="number" min={0} value={edit.xp} onChange={(e) => setEdit({ ...edit, xp: +e.target.value })} /></Field>
          <Field label="Streak (days)"><input className="input num" type="number" min={0} value={edit.streak} onChange={(e) => setEdit({ ...edit, streak: +e.target.value })} /></Field>
        </div>
        <button className="btn btn-primary">Save changes</button>
      </form>

      {note && <p className="small muted" role="status">{note}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      <section className="panel glass stack danger-zone">
        <h2 className="panel-title">Erase or delete</h2>
        <button className="btn btn-ghost" onClick={reset}><RotateCcw size={18} aria-hidden="true" /> Erase progress, keep the account</button>
        {!u.admin && <button className="btn btn-ghost danger" onClick={remove}><Trash2 size={18} aria-hidden="true" /> Delete learner and all data</button>}
      </section>
    </div>
  )
}

function Field({ label, help, children }: { label: string; help?: string; children: React.ReactNode }) {
  return <label className="field grow"><span className="field-label">{label}</span>{children}{help && <span className="small muted">{help}</span>}</label>
}
