import { describe, expect, it } from 'vitest'
import type { Progress } from './api'
import { CHAPTERS } from './content'
import { chapterUnlocked, lessonUnlocked, nextUp, testId } from './unlock'

const progress = (lessons: Record<string, number>): Progress => ({
  lessons: Object.fromEntries(Object.entries(lessons).map(([id, best]) => [id, { best, last: best, attempts: 1 }])),
  history: [], srs: {}, due: [],
})
const [c1, c2] = CHAPTERS

describe('unlock rules', () => {
  it('opens chapter 2 only after a chapter 1 test grade of 7 or more', () => {
    expect(chapterUnlocked(c1, progress({}))).toBe(true)
    expect(chapterUnlocked(c2, progress({}))).toBe(false)
    expect(chapterUnlocked(c2, progress({ [testId(c1)]: 6 }))).toBe(false)
    expect(chapterUnlocked(c2, progress({ [testId(c1)]: 7 }))).toBe(true)
  })

  it('opens lessons in order', () => {
    const p = progress({ [c1.sessions[0].id]: 3 })
    expect(lessonUnlocked(c1, 0, p)).toBe(true)
    expect(lessonUnlocked(c1, 1, p)).toBe(true)
    expect(lessonUnlocked(c1, 2, p)).toBe(false)
    expect(lessonUnlocked(c2, 0, p)).toBe(false)
  })

  it('points at the next lesson, then the chapter test, then the next chapter', () => {
    expect(nextUp(progress({}))).toEqual({ chapter: c1, index: 0 })
    const allDone = Object.fromEntries(c1.sessions.map((s) => [s.id, 5]))
    expect(nextUp(progress(allDone))).toEqual({ chapter: c1, index: -1 })
    expect(nextUp(progress({ ...allDone, [testId(c1)]: 6 }))).toEqual({ chapter: c1, index: -1 })
    expect(nextUp(progress({ ...allDone, [testId(c1)]: 8 }))).toEqual({ chapter: c2, index: 0 })
  })
})
