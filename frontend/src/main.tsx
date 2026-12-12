import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { tap } from './speech'
import './styles.css'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js')

// Every button press gets a soft click. A tap on a disabled button (it lets taps fall through, see styles.css)
// gets the "not yet" sound and a small shake instead, so a locked button never feels dead.
addEventListener('pointerdown', (e) => {
  const hit = (e.target as Element).closest?.('button')
  if (hit) return tap('click')
  for (const b of document.querySelectorAll<HTMLButtonElement>('button:disabled')) {
    const r = b.getBoundingClientRect()
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
      tap('denied')
      b.classList.remove('shake')
      void b.offsetWidth // restart the animation
      b.classList.add('shake')
      return
    }
  }
}, { capture: true })
