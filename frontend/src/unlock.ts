import type { Progress } from './api'
import { CHAPTERS, type Chapter } from './content'

// Unlock rules (docs/RESEARCH.md: mastery gate at 7 on the chapter test).
export const PASS = 7
export const testId = (c: Chapter) => `${c.id}.test`
export function chapterUnlocked(c: Chapter, p: Progress) {
  if (c.n === 1) return true
  const prev = CHAPTERS.find((x) => x.n === c.n - 1)!
  return (p.lessons[testId(prev)]?.best ?? 0) >= PASS
}
export function lessonUnlocked(c: Chapter, i: number, p: Progress) {
  return chapterUnlocked(c, p) && (i === 0 || !!p.lessons[c.sessions[i - 1].id])
}
export function nextUp(p: Progress): { chapter: Chapter; index: number } | null {
  for (const c of CHAPTERS) {
    if (!chapterUnlocked(c, p)) return null
    if ((p.lessons[testId(c)]?.best ?? 0) >= PASS) continue
    const i = c.sessions.findIndex((s) => !p.lessons[s.id])
    return { chapter: c, index: i } // i === -1 means: all lessons done, take the chapter test
  }
  return null
}
