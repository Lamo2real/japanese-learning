// Builds lessons, tests and reviews out of content items, and checks answers.
// Structure follows docs/RESEARCH.md: introduce, recognise, then produce; mix in earlier items;
// missed items come back later in the same lesson; the graded test has no hints.
import { isKatakana, toRomaji } from 'wanakana'
import { CHAPTERS, ITEMS, itemsUpTo, type Chapter, type Item } from './content'

export type Ex =
  | { t: 'intro'; item: Item }
  | { t: 'choose'; item: Item; mode: 'read' | 'pick' | 'listen'; options: string[]; answer: string }
  | { t: 'type'; item: Item }
  | { t: 'tiles'; item: Item; tiles: string[] }
  | { t: 'match'; items: Item[] }
  | { t: 'speak'; item: Item }

export interface Plan {
  kind: 'lesson' | 'chapter_test' | 'review'
  lessonId: string
  title: string
  practice: Ex[]
  test: Ex[]
}

const CONFUSABLE = ['さきち', 'ぬめねれわ', 'るろ', 'はほけ', 'いり', 'こにた', 'うらつ', 'おあめ', 'よまほ',
  'シツソンノ', 'クタケワフウラ', 'チテナ', 'ユコヨロ', 'マムア', 'ヌメ']

let seed = Date.now() % 2147483647
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
export function shuffle<T>(a: T[]): T[] {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]]
  }
  return b
}
const pickN = <T,>(a: T[], n: number) => shuffle(a).slice(0, n)

export const display = (jp: string) => jp.replace(/ /g, '')
export const romaji = (jp: string) => toRomaji(display(jp))
export const isKataAnswer = (jp: string) => isKatakana(display(jp).replace(/[ー。？、]/g, '').slice(0, 1))

export function normalize(s: string): string {
  return s.normalize('NFKC').replace(/[\s。、.,!?！？「」『』・~〜]/g, '').trim()
}

export function isCorrect(given: string, item: Item): boolean {
  const g = normalize(given)
  return g.length > 0 && [item.jp, ...(item.alt ?? [])].some((a) => normalize(a) === g)
}

/** Lenient check for speech recognition: kana or kanji, punctuation ignored, ~70% character overlap. */
export function speechMatches(heard: string, item: { jp: string; alt?: string[]; asr?: string[] }): boolean {
  const h = normalize(heard)
  const targets = [item.jp, ...(item.alt ?? []), ...(item.asr ?? [])].map(normalize)
  return targets.some((t) => similarity(h, t) >= 0.7)
}

export function similarity(a: string, b: string): number {
  if (!a.length && !b.length) return 1
  const d: number[] = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]
    d[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j]
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return 1 - d[b.length] / Math.max(a.length, b.length)
}

/** What the learner sees as the "meaning" of an item: romaji for single kana, English otherwise. */
export const meaning = (i: Item) => i.en

function distractors(item: Item, pool: Item[], n: number, field: 'jp' | 'en'): string[] {
  const same = pool.filter((p) => p.kind === item.kind && p.id !== item.id && p[field] !== item[field])
  let picks: Item[] = []
  if (item.kind === 'kana') {
    const group = CONFUSABLE.find((g) => g.includes(item.jp[0]))
    if (group) picks = same.filter((p) => group.includes(p.jp[0]) && p.jp.length === item.jp.length)
  }
  const seen = new Set([item[field]])
  const out: string[] = []
  for (const p of [...shuffle(picks), ...shuffle(same), ...shuffle(pool)]) {
    if (out.length >= n) break
    if (!seen.has(p[field])) {
      seen.add(p[field])
      out.push(p[field])
    }
  }
  return out
}

function choose(item: Item, pool: Item[], mode: 'read' | 'pick' | 'listen'): Ex {
  const field = mode === 'read' ? 'en' : 'jp'
  const answer = item[field]
  return { t: 'choose', item, mode, answer, options: shuffle([answer, ...distractors(item, pool, 3, field)]) }
}

// Punctuation stays off tiles (a "か。" tile would give away the last word); answers ignore it anyway.
const words = (jp: string) => jp.split(' ').map((w) => w.replace(/[。、？！?!]/g, '')).filter(Boolean)

function tiles(item: Item, pool: Item[]): Ex {
  const mine = words(item.jp)
  const extra = shuffle(pool.filter((p) => p.kind === 'sentence' && p.id !== item.id).flatMap((p) => words(p.jp)))
    .filter((w, i, a) => !mine.includes(w) && a.indexOf(w) === i).slice(0, Math.min(3, Math.max(2, mine.length >> 1)))
  return { t: 'tiles', item, tiles: shuffle([...mine, ...extra]) }
}

/** A production exercise suited to the item. */
function produce(item: Item, pool: Item[]): Ex {
  if (item.kind === 'sentence' && item.jp.includes(' ')) return tiles(item, pool)
  return { t: 'type', item }
}

function recognise(item: Item, pool: Item[]): Ex {
  return choose(item, pool, rand() < 0.5 ? 'read' : 'pick')
}

export function chapterOf(lessonId: string): Chapter {
  return CHAPTERS.find((c) => lessonId.startsWith(c.id))!
}

export function buildLesson(chapter: Chapter, index: number, due: Item[] = [], speaking = true): Plan {
  const session = chapter.sessions[index]
  const pool = itemsUpTo(chapter.n)
  const fresh = session.items
  const earlier = chapter.sessions.slice(0, index).flatMap((s) => s.items)
  const prior = [...pickN(earlier, 3), ...due.slice(0, 2)].filter((p) => !fresh.includes(p))

  const practice: Ex[] = []
  for (const item of fresh) practice.push({ t: 'intro', item }, recognise(item, pool))
  const mixed: Ex[] = [
    ...fresh.map((i) => (i.kind === 'kana' ? choose(i, pool, 'listen') : produce(i, pool))),
    ...prior.map((i) => recognise(i, pool)),
  ]
  practice.push(...shuffle(mixed))
  if (fresh.length + prior.length >= 4) practice.push({ t: 'match', items: pickN([...fresh, ...prior], 4) })
  const sayable = fresh.filter((i) => i.kind !== 'kana')
  if (speaking && sayable.length && chapter.n >= 4) practice.push({ t: 'speak', item: sayable[sayable.length - 1] })

  // Each new item is tested twice (produce it, and recognise it by ear or eye), plus a couple of older ones.
  const older = pickN(earlier.filter((e) => !fresh.includes(e)), 2)
  const test = shuffle([
    ...fresh.map((i) => produce(i, pool)),
    ...fresh.map((i) => choose(i, pool, i.kind === 'sentence' ? 'read' : 'listen')),
    ...older.map((i) => produce(i, pool)),
  ]).slice(0, 8)
  return { kind: 'lesson', lessonId: session.id, title: session.title, practice, test }
}

export function buildChapterTest(chapter: Chapter): Plan {
  const all = chapter.sessions.flatMap((s) => s.items)
  const pool = itemsUpTo(chapter.n)
  const items = pickN(all, Math.min(20, all.length))
  const test = items.map((i, k) => (k % 5 < 3 ? produce(i, pool) : k % 5 === 3 ? choose(i, pool, 'listen') : choose(i, pool, 'read')))
  return { kind: 'chapter_test', lessonId: `${chapter.id}.test`, title: `${chapter.title}: chapter test`, practice: [], test }
}

export function buildReview(dueIds: string[]): Plan | null {
  const items = dueIds.map((id) => ITEMS.get(id)).filter((i): i is Item => !!i).slice(0, 15)
  if (!items.length) return null
  const maxN = Math.max(...items.map((i) => chapterOf(sessionIdOf(i.id) ?? 'c01').n))
  const pool = itemsUpTo(maxN)
  return { kind: 'review', lessonId: 'review', title: 'Review', practice: [], test: shuffle(items.map((i) => produce(i, pool))) }
}

const ITEM_SESSION = new Map<string, string>()
for (const c of CHAPTERS) for (const s of c.sessions) for (const i of s.items) if (!ITEM_SESSION.has(i.id)) ITEM_SESSION.set(i.id, s.id)
export const sessionIdOf = (itemId: string) => ITEM_SESSION.get(itemId)

/** The items an exercise checks, for spaced-repetition results. */
export const exItems = (e: Ex): Item[] => (e.t === 'match' ? e.items : e.t === 'intro' ? [] : [e.item])
