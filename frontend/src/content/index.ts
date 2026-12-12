import { kanaChapters } from './kana'
import type { Chapter, Item, Scenario } from './types'
import scenariosJson from './scenarios.json'

const jsonChapters = import.meta.glob<{ default: Chapter }>('./ch*.json', { eager: true })

export const CHAPTERS: Chapter[] = [...kanaChapters(), ...Object.values(jsonChapters).map((m) => m.default)]
  .sort((a, b) => a.n - b.n)

export const SCENARIOS = scenariosJson as Scenario[]

export const ITEMS = new Map<string, Item>()
for (const c of CHAPTERS) for (const s of c.sessions) for (const i of s.items) if (!ITEMS.has(i.id)) ITEMS.set(i.id, i)

/** Items taught up to and including this chapter (for distractors and review). */
export function itemsUpTo(chapterN: number): Item[] {
  return CHAPTERS.filter((c) => c.n <= chapterN).flatMap((c) => c.sessions.flatMap((s) => s.items))
}

export type { Chapter, Item, Scenario, Session } from './types'
