// Release notes, newest first. Add an entry with every release that changes what learners see;
// the app shows the unseen entries once, right after the learner updates.
export type Change = {
  kind: 'new' | 'improved' | 'fixed' | 'removed'
  title: string
  text: string
  /** Where "Show me" takes the learner, and the element it highlights there. */
  to?: string
  spot?: string
  adminOnly?: boolean
}
export type Release = { id: string; date: string; changes: Change[] }

export const RELEASES: Release[] = [
  {
    id: '2026.12.18',
    date: '18 December 2026',
    changes: [
      { kind: 'improved', title: 'Anyone can join', text: 'New learners sign up on their own with New here. No invite needed.' },
      { kind: 'improved', title: 'Easier log in', text: 'Signed up before? The sign-in screen now notices and takes you straight to log in with your email filled in.' },
    ],
  },
  {
    id: '2026.12.16.2',
    date: '16 December 2026',
    changes: [
      { kind: 'improved', title: 'Smoother sign-in screen', text: 'Switching between New here and I have an account now slides instead of jumping. The buttons stay in place.' },
    ],
  },
  {
    id: '2026.12.16',
    date: '16 December 2026',
    changes: [
      { kind: 'new', title: 'What’s new', text: 'After every update, this window shows what changed. You can open it again any time from Settings, App.', to: '/settings', spot: '[data-spot="whats-new"]' },
      { kind: 'new', title: 'Admin panel', text: 'Add, edit and remove learners and their progress.', to: '/admin', spot: '.admin-list', adminOnly: true },
      { kind: 'improved', title: 'A real Japanese voice', text: 'Every kana, word and sentence is now spoken by a natural Japanese voice, on every device. Tap any kana to hear it.', to: '/kana', spot: '.kana-cell' },
      { kind: 'fixed', title: 'Sound no longer cuts out', text: 'Words play from start to finish, even when you tap twice.' },
      { kind: 'improved', title: 'Tidier progress page', text: 'Your numbers sit in an even grid that is easier to scan.', to: '/progress', spot: '.stat-row' },
    ],
  },
]

export const LATEST = RELEASES[0].id
