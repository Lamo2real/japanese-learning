// The desktop app is a window onto the hosted web app: one codebase, always the latest lessons.
// Cookies persist in the app's profile, so the 30-day sliding login keeps you signed in.
const { app, BrowserWindow, shell, session } = require('electron')
const path = require('path')

const APP_URL = process.env.KANA_PATH_URL || require(path.join(__dirname, 'app-url.json')).url
const origin = new URL(APP_URL).origin

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 420, minHeight: 640,
    backgroundColor: '#15142a',
    title: 'Kana Path',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: { contextIsolation: true, sandbox: true },
  })
  // The web app hides its download banner when it sees this marker.
  win.webContents.setUserAgent(`${win.webContents.getUserAgent()} KanaPathDesktop/${app.getVersion()}`)
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' } })
  win.webContents.on('will-navigate', (e, url) => { if (new URL(url).origin !== origin) { e.preventDefault(); shell.openExternal(url) } })
  win.webContents.on('did-fail-load', (_e, code) => {
    if (code === -3) return // aborted by a redirect, not a real failure
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(
      '<body style="background:#15142a;color:#f3efe8;font:18px system-ui;display:grid;place-items:center;height:100vh;margin:0">' +
      '<div style="text-align:center"><p style="font-size:40px;margin:0">さくらみち</p><p>No connection right now.</p>' +
      `<button onclick="location.href='${APP_URL}'" style="font:inherit;padding:12px 24px;border-radius:99px;border:0;background:#e2552d;color:white">Try again</button></div></body>`))
  })
  win.loadURL(APP_URL)
}

app.whenReady().then(() => {
  // Allow the microphone and speaker only for our own site.
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => {
    cb(['media', 'speaker-selection'].includes(permission) && wc.getURL().startsWith(origin))
  })
  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
