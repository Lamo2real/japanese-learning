import { Download, X } from 'lucide-react'
import { useState } from 'react'

export type Platform = 'mac' | 'windows' | 'ios' | 'android' | 'other'

export function detectPlatform(): Platform {
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  if (/Mac/.test(ua)) return 'mac'
  if (/Windows/.test(ua)) return 'windows'
  return 'other'
}

/** True inside the desktop app or a home-screen web app: nothing to download. */
export const isInstalled = () =>
  /KanaPathDesktop/.test(navigator.userAgent) || matchMedia('(display-mode: standalone)').matches ||
  (navigator as unknown as { standalone?: boolean }).standalone === true

export const DOWNLOADS: Partial<Record<Platform, { file: string; label: string }>> = {
  mac: { file: '/downloads/KanaPath.dmg', label: 'Download for Mac (.dmg)' },
  windows: { file: '/downloads/KanaPath-Setup.exe', label: 'Download for Windows (.exe)' },
}

export function InstallHelp({ platform }: { platform: Platform }) {
  if (platform === 'ios') return <p>In Safari, tap the Share button, then <b>Add to Home Screen</b>. The app opens full screen and keeps you logged in.</p>
  if (platform === 'android') return <p>In Chrome, open the menu (three dots) and tap <b>Install app</b>.</p>
  const d = DOWNLOADS[platform]
  if (!d) return <p>Use the Mac or Windows download, or install this page from your browser menu.</p>
  return (
    <a className="btn btn-primary" href={d.file} download onClick={() => localStorage.setItem('kp_downloaded', '1')}>
      <Download size={20} aria-hidden="true" /> {d.label}
    </a>
  )
}

export default function DownloadBanner() {
  const platform = detectPlatform()
  const [hidden, setHidden] = useState(() => isInstalled() || !!localStorage.getItem('kp_downloaded') || !!localStorage.getItem('kp_banner_closed'))
  if (hidden) return null
  const close = () => { localStorage.setItem('kp_banner_closed', '1'); setHidden(true) }
  const app = platform === 'mac' || platform === 'windows' ? 'the desktop app' : 'the app on your home screen'
  return (
    <section className="banner glass" aria-label="Get the app">
      <p><b>Get {app}.</b> <span className="muted">One tap to open, and you stay logged in.</span></p>
      <div onClick={() => DOWNLOADS[platform] && setTimeout(() => setHidden(true), 400)}><InstallHelp platform={platform} /></div>
      <button className="icon-btn close" onClick={close} aria-label="Hide this"><X size={20} /></button>
    </section>
  )
}
