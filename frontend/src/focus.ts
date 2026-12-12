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

/** Session focus: the chapter's main skill on sessions 1, 4 and 7, other skills in between, mixed review last. */
export function sessionFocus(c: Chapter, index: number): Focus {
  const s = c.sessions[index]
  if (s.focus) return s.focus
  if (index === c.sessions.length - 1) return 'mix'
  const main = chapterFocus(c)
  const others = (['see', 'hear', 'write', 'build', 'speak'] as Focus[]).filter((f) => f !== main)
  const slot = [main, others[0], others[1], main, others[2], others[3], main, others[0], others[1]][index % 9]
  const sentences = s.items.some((i) => i.kind === 'sentence' && i.jp.includes(' '))
  if (slot === 'build' && !sentences) return 'write' // nothing to build: spell and type instead
  if (slot === 'speak' && c.n < 4) return 'hear' // speaking starts once there are words to say
  return slot
}
