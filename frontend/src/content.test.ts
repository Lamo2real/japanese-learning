import { describe, expect, it } from 'vitest'
import { CHAPTERS, SCENARIOS } from './content'
import { buildChapterTest, buildLesson, isCorrect, speechMatches } from './engine'

const KANJI = /[一-龯]/

describe('curriculum', () => {
  it('has 16 chapters of 10 sessions, each with items, kana only, valid ids', () => {
    expect(CHAPTERS.map((c) => c.n)).toEqual([...Array(16)].map((_, i) => i + 1))
    for (const c of CHAPTERS) {
      expect(c.sessions, c.id).toHaveLength(10)
      for (const s of c.sessions) {
        expect(s.items.length, s.id).toBeGreaterThanOrEqual(2)
        for (const i of s.items) {
          expect(i.id, s.id).toMatch(/^[a-z0-9][a-z0-9._:-]{0,63}$/)
          expect(KANJI.test(i.jp + (i.alt ?? []).join('') + (s.teach ?? '') + c.jpTitle), i.id).toBe(false)
        }
      }
    }
  })

  it('builds every lesson and chapter test', () => {
    for (const c of CHAPTERS) {
      c.sessions.forEach((_, k) => {
        const p = buildLesson(c, k)
        expect(p.practice.length).toBeGreaterThan(3)
        expect(p.test.length).toBeGreaterThanOrEqual(3)
      })
      expect(buildChapterTest(c).test.length).toBeGreaterThanOrEqual(10)
    }
  })

  it('scenarios are kana only', () => {
    for (const s of SCENARIOS) for (const l of s.lines) expect(KANJI.test(l.jp), s.id).toBe(false)
  })
})

describe('answers', () => {
  const item = { id: 's.x', jp: 'わたし は がくせい です。', en: 'I am a student.', kind: 'sentence' as const, alt: ['ぼく は がくせい です。'], asr: ['私は学生です'] }
  it('ignores spaces and punctuation, accepts alternatives', () => {
    expect(isCorrect('わたしはがくせいです', item)).toBe(true)
    expect(isCorrect('ぼくは がくせいです。', item)).toBe(true)
    expect(isCorrect('わたしはせんせいです', item)).toBe(false)
    expect(isCorrect('', item)).toBe(false)
  })
  it('matches speech leniently, including kanji output', () => {
    expect(speechMatches('私は学生です', item)).toBe(true)
    expect(speechMatches('わたしはがくせいです', item)).toBe(true)
    expect(speechMatches('こんにちは', item)).toBe(false)
  })
})
