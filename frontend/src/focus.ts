// What each chapter and session trains. Topics already come from the content (greetings, past tense...);
// this adds the skill: every session leans on one way of learning, and every chapter has a main skill
// that comes back three times. Research section 4: practise retrieval in varied ways (read, hear, write, say).
import type { Chapter } from './content'

export type Focus = 'see' | 'hear' | 'write' | 'build' | 'speak' | 'mix'

export const FOCUS: Record<Focus, { label: string; blurb: string }> = {
  see: { label: 'Reading', blurb: 'Recognise it on sight and read it aloud in your head.' },
  hear: { label: 'Listening', blurb: 'Catch it by ear, with no text to lean on.' },
  write: { label: 'Writing', blurb: 'Produce it yourself: type it and spell it.' },
  build: { label: 'Sentence building', blurb: 'Put words in order and fill the missing piece.' },
  speak: { label: 'Speaking', blurb: 'Hear it, then say it out loud.' },
  mix: { label: 'Mixed review', blurb: 'A bit of everything, to lock the chapter in.' },
}

// Main skill per chapter, matched to what the chapter is about.
const MAIN: Record<number, Focus> = {
  1: 'see', 2: 'hear', 3: 'write', 4: 'hear', 5: 'see', 6: 'write', // kana: shapes, sounds, spelling, rhythm
  7: 'speak', // greetings are said, not written
  8: 'build', 9: 'build', // です sentences, particles
  10: 'write', // past forms: produce the endings
  11: 'build', // future and intentions
  12: 'see', // adjectives: read and understand
  13: 'build', // あります / います sentences
  14: 'write', // て-form conjugation
  15: 'hear', // wants, experience, ability
  16: 'speak', // real conversations
}

export const chapterFocus = (c: Chapter): Focus => c.focus ?? MAIN[c.n] ?? 'mix'

const plans = new WeakMap<Chapter, Focus[]>()

/** Session focus: the chapter's main skill about every third session, other skills in between, mixed review last. */
export function sessionFocus(c: Chapter, index: number): Focus {
  if (!plans.has(c)) plans.set(c, planChapter(c))
  return c.sessions[index].focus ?? plans.get(c)![index]
}

function planChapter(c: Chapter): Focus[] {
  const main = chapterFocus(c)
  const others = (['see', 'hear', 'write', 'build', 'speak'] as Focus[]).filter((f) => f !== main)
  const pattern = [main, others[0], others[1], main, others[2], others[3], main, others[0], others[1]]
  // A session can only build sentences if it has some, and speaking starts once there are words to say (chapter 4).
  const fits = (i: number, f: Focus) => (f !== 'build' || c.sessions[i].items.some((it) => it.kind === 'sentence' && it.jp.includes(' ')))
    && (f !== 'speak' || c.n >= 4)
  const plan: Focus[] = []
  c.sessions.forEach((_, i) => {
    const f = pattern[i % 9]
    const next = pattern[(i + 1) % 9]
    // A skill that doesn't fit gives way to one that does and differs from both neighbours.
    const swap = (['write', 'hear', 'see'] as Focus[]).find((g) => g !== plan[i - 1] && g !== next && fits(i, g)) ?? 'see'
    plan.push(i === c.sessions.length - 1 ? 'mix' : fits(i, f) ? f : swap)
  })
  // Keep the main skill at three sessions or more, moving it to sessions that suit it, never two in a row.
  for (let i = 1; i < plan.length - 1 && plan.filter((f) => f === main).length < 3; i++) {
    if (plan[i] !== main && fits(i, main) && plan[i - 1] !== main && plan[i + 1] !== main) plan[i] = main
  }
  return plan
}
