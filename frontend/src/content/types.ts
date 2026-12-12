import type { Focus } from '../focus'

// Curriculum schema. All Japanese text is kana only (hiragana/katakana), never kanji.
export type ItemKind = 'kana' | 'word' | 'phrase' | 'sentence'

export interface Item {
  id: string // globally unique, lowercase, matches ^[a-z0-9][a-z0-9._:-]{0,63}$
  jp: string // kana only. Sentences: words separated by single spaces (spaces become answer tiles, hidden on display)
  en: string // natural English meaning
  kind: ItemKind
  hint?: string // short memory hook or usage note (English)
  alt?: string[] // other accepted Japanese answers (kana, same spacing rule)
  asr?: string[] // hidden: how speech recognition may spell it (may contain kanji); used only for matching, never shown
}

export interface Session {
  id: string // e.g. "c07.s03"
  title: string // short, friendly English
  goal: string // one sentence: "You'll be able to ..."
  teach?: string // optional short explanation shown before practice. Plain text, paragraphs separated by \n\n, max ~120 words
  items: Item[] // 3 to 6 new items
  focus?: Focus // optional override; normally sessionFocus() picks it
}

export interface Chapter {
  id: string // "c07"
  n: number
  title: string
  jpTitle: string // kana only
  summary: string
  sessions: Session[] // exactly 10
  focus?: Focus // optional override of the chapter's main skill
}

export interface Line {
  who: 'them' | 'you'
  jp: string // kana only, words separated by spaces
  en: string
  asr?: string[]
}

export interface Scenario {
  id: string // "sc.restaurant"
  title: string
  icon: string // one emoji
  setting: string // one sentence scene description
  minChapter: number // chapter number after which it unlocks
  lines: Line[] // 6 to 10 lines, alternating, the learner speaks the 'you' lines
}
