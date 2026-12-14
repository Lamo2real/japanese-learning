import { describe, expect, it } from 'vitest'
import { CHAPTERS, SCENARIOS } from './content'
import { toRomaji } from 'wanakana'
import { buildChapterTest, buildLesson, buildReview, display, isCorrect, readingCorrect, speechMatches, type Ex } from './engine'
import { chapterFocus, sessionFocus, type Focus } from './focus'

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

  it('every lesson builds for every focus, and every exercise is well formed', () => {
    const foci: Focus[] = ['see', 'hear', 'write', 'build', 'speak', 'mix']
    const seen = new Set<string>()
    const check = (e: Ex, where: string) => {
      seen.add(e.t === 'choose' ? `choose:${e.mode}` : e.t)
      if (e.t === 'choose') expect(e.options, where).toContain(e.answer)
      if (e.t === 'cloze') {
        expect(e.options, where).toContain(e.answer)
        expect(new Set(e.options).size, where).toBe(e.options.length)
        expect(isCorrect(e.before + e.answer + e.after, e.item), where).toBe(true)
      }
      if (e.t === 'spell') {
        for (const ch of display(e.item.jp).replace(/[。、？！?!]/g, '')) expect(e.tiles, where).toContain(ch)
        const hira = /[ぁ-ゟ]/.test(e.item.jp), kata = /[ァ-ヿ]/.test(e.item.jp)
        for (const t of e.tiles) if (t !== 'ー') expect((hira && /[ぁ-ゟ]/.test(t)) || (kata && /[ァ-ヿ]/.test(t)), `${where} decoy ${t}`).toBe(true)
      }
      if (e.t === 'reading') expect(readingCorrect(toRomaji(display(e.item.jp)), e.item), where).toBe(true)
      if (e.t === 'samediff') expect(e.shown.length, where).toBeGreaterThan(0)
    }
    for (const c of CHAPTERS) {
      c.sessions.forEach((s, k) => {
        for (const f of foci) {
          const p = buildLesson(c, k, [], true, f)
          expect(p.practice.length, `${s.id} ${f}`).toBeGreaterThan(3)
          expect(p.practice.length, `${s.id} ${f}`).toBeLessThanOrEqual(26)
          expect(p.test.length, `${s.id} ${f}`).toBeGreaterThanOrEqual(3)
          expect(p.test.length, `${s.id} ${f}`).toBeLessThanOrEqual(8)
          expect(p.test.some((e) => e.t === 'speak' || e.t === 'match' || e.t === 'intro'), `${s.id} ${f}`).toBe(false)
          for (const e of [...p.practice, ...p.test]) check(e, `${s.id} ${f} ${e.t}`)
          if (f !== 'speak' && f !== 'mix') expect(p.practice.some((e) => e.t === 'speak'), `${s.id} ${f}`).toBe(false)
        }
      })
      for (const e of buildChapterTest(c).test) check(e, `${c.id} test`)
    }
    for (const e of buildReview(CHAPTERS.slice(6, 12).flatMap((c) => c.sessions[0].items.map((i) => i.id)))!.test) check(e, 'review')
    // All twelve kinds of practice actually get used somewhere.
    expect([...seen].sort()).toEqual(['choose:listen', 'choose:meaning', 'choose:pick', 'choose:read', 'cloze', 'dictate', 'intro',
      'match', 'reading', 'samediff', 'speak', 'spell', 'tiles', 'type'].sort())
  }, 30_000) // builds every lesson for every focus, slow on a busy machine

  it('gives each chapter its main skill 3+ times and ends with a mixed review', () => {
    for (const c of CHAPTERS) {
      const foci = c.sessions.map((_, k) => sessionFocus(c, k))
      expect(foci.at(-1), c.id).toBe('mix')
      expect(foci.filter((f) => f === chapterFocus(c)).length, c.id).toBeGreaterThanOrEqual(3)
      expect(new Set(foci).size, c.id).toBeGreaterThanOrEqual(4) // and plenty of variety around it
    }
  })

  it('reads romaji by sound', () => {
    const coffee = { id: 'kw.x', jp: 'コーヒー', en: 'coffee', kind: 'word' as const }
    expect(readingCorrect('koohii', coffee)).toBe(true)
    expect(readingCorrect('kouhii', coffee)).toBe(true)
    expect(readingCorrect('kohi', coffee)).toBe(false)
    expect(readingCorrect('o', { id: 'k.wo', jp: 'を', en: 'wo', kind: 'kana' })).toBe(true)
    expect(readingCorrect('shi', { id: 'k.shi', jp: 'し', en: 'shi', kind: 'kana' })).toBe(true)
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
