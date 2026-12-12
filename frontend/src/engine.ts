// Builds lessons, tests and reviews out of content items, and checks answers.
// Structure follows docs/RESEARCH.md: introduce, recognise, then produce; mix in earlier items;
// missed items come back later in the same lesson; the graded test has no hints.
import { isHiragana, isKatakana, toHiragana, toRomaji } from 'wanakana'
import { CHAPTERS, ITEMS, itemsUpTo, type Chapter, type Item } from './content'
import { sessionFocus, type Focus } from './focus'

export type Ex =
  | { t: 'intro'; item: Item }
  | { t: 'choose'; item: Item; mode: 'read' | 'pick' | 'listen' | 'meaning'; options: string[]; answer: string }
  | { t: 'type'; item: Item }
  | { t: 'dictate'; item: Item } // hear it, type the kana
  | { t: 'reading'; item: Item } // see kana, type how it is read in romaji
  | { t: 'spell'; item: Item; tiles: string[] } // build a word from its kana
  | { t: 'cloze'; item: Item; before: string; after: string; answer: string; options: string[] } // fill the gap
  | { t: 'samediff'; item: Item; shown: string } // hear it: is this what you heard?
  | { t: 'tiles'; item: Item; tiles: string[] }
  | { t: 'match'; items: Item[] }
  | { t: 'speak'; item: Item }

export interface Plan {
  kind: 'lesson' | 'chapter_test' | 'review'
  lessonId: string
  title: string
  focus?: Focus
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

// Reading answers are romaji. Compare by sound, so koohii and kouhii both read コーヒー, and wo/o both read を.
const soundKey = (s: string) => toHiragana(s.toLowerCase()).replace(/を/g, 'お').replace(/ぢ/g, 'じ').replace(/づ/g, 'ず')
  .replace(/([おこそとのほもよろごぞどぼぽょ])う/g, '$1お')

export function readingCorrect(given: string, item: Item): boolean {
  const g = normalize(given).toLowerCase()
  const target = normalize(display(item.jp))
  return g.length > 0 && (soundKey(g) === soundKey(target) || g === toRomaji(target))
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

function choose(item: Item, pool: Item[], mode: 'read' | 'pick' | 'listen' | 'meaning'): Ex {
  const field = mode === 'read' || mode === 'meaning' ? 'en' : 'jp'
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

const chars = (jp: string) => [...display(jp).replace(/[。、？！?!]/g, '')]

function spell(item: Item, pool: Item[]): Ex | null {
  const mine = chars(item.jp)
  if (!['word', 'phrase'].includes(item.kind) || item.jp.includes(' ') || mine.length < 2 || mine.length > 8) return null
  // Decoys come from the scripts the word uses, or a stray katakana tile would give a hiragana word away.
  const hira = mine.some((c) => c !== 'ー' && isHiragana(c)), kata = mine.some((c) => isKatakana(c)) // wanakana counts ー as both
  const script = (c: string) => c !== 'ー' && ((hira && isHiragana(c)) || (kata && isKatakana(c)))
  const extra = shuffle(pool.filter((p) => p.id !== item.id).flatMap((p) => chars(p.jp)))
    .filter((c, i, a) => script(c) && !mine.includes(c) && !'ーっッゃゅょャュョ'.includes(c) && a.indexOf(c) === i).slice(0, 2)
  return { t: 'spell', item, tiles: shuffle([...mine, ...extra]) }
}

function cloze(item: Item, pool: Item[]): Ex | null {
  const ws = words(item.jp)
  if (item.kind !== 'sentence' || ws.length < 3) return null
  const at = rand() < 0.5 ? ws.length - 1 : Math.floor(rand() * ws.length) // the last word often carries the tense
  const answer = ws[at]
  const others = shuffle(pool.filter((p) => p.kind === 'sentence' && p.id !== item.id).flatMap((p) => words(p.jp)))
    .filter((w, i, a) => !ws.includes(w) && a.indexOf(w) === i).slice(0, 3)
  if (!others.length) return null
  return { t: 'cloze', item, before: ws.slice(0, at).join(''), after: ws.slice(at + 1).join(''), answer, options: shuffle([answer, ...others]) }
}

function samediff(item: Item, pool: Item[]): Ex | null {
  const other = distractors(item, pool, 1, 'jp')[0]
  if (!other || item.kind === 'sentence') return null
  return { t: 'samediff', item, shown: rand() < 0.5 ? item.jp : other }
}

// Every way of practising an item. Each returns null when it doesn't suit the item.
type Drill = (item: Item, pool: Item[]) => Ex | null
const D = {
  read: (i, p) => choose(i, p, 'read'),
  pick: (i, p) => choose(i, p, 'pick'),
  listen: (i, p) => choose(i, p, 'listen'),
  meaning: (i, p) => (i.kind === 'kana' ? null : choose(i, p, 'meaning')),
  reading: (i) => (i.kind === 'kana' || i.kind === 'word' ? { t: 'reading', item: i } : null),
  samediff,
  dictate: (i) => (i.kind !== 'sentence' || words(i.jp).length <= 3 ? { t: 'dictate', item: i } : null),
  spell,
  type: (i) => ({ t: 'type', item: i }),
  tiles: (i, p) => (i.kind === 'sentence' && i.jp.includes(' ') ? tiles(i, p) : null),
  cloze,
  produce,
  speak: (i) => (i.kind === 'kana' ? null : { t: 'speak', item: i }),
} satisfies Record<string, Drill>
type DrillName = keyof typeof D

// Per focus, ordered from recognising to producing.
export const FOCUS_DRILLS: Record<Focus, DrillName[]> = {
  see: ['read', 'pick', 'reading'],
  hear: ['listen', 'samediff', 'meaning', 'dictate'],
  write: ['spell', 'type', 'dictate'],
  build: ['cloze', 'tiles', 'spell', 'type'],
  speak: ['meaning', 'speak', 'listen'],
  mix: ['read', 'listen', 'cloze', 'spell', 'meaning', 'reading', 'tiles', 'dictate', 'samediff', 'type', 'speak'],
}

/** The first drill from `list` (starting at `start`, wrapping) that suits the item; else a plain recognition. */
function drill(item: Item, pool: Item[], list: DrillName[], start: number): Ex {
  for (let k = 0; k < list.length; k++) {
    const ex = D[list[(start + k) % list.length]](item, pool)
    if (ex) return ex
  }
  return recognise(item, pool)
}

export function chapterOf(lessonId: string): Chapter {
  return CHAPTERS.find((c) => lessonId.startsWith(c.id))!
}

export function buildLesson(chapter: Chapter, index: number, due: Item[] = [], speaking = true, focusOverride?: Focus): Plan {
  const session = chapter.sessions[index]
  const focus = focusOverride ?? sessionFocus(chapter, index)
  const pool = itemsUpTo(chapter.n)
  const fresh = session.items
  const earlier = chapter.sessions.slice(0, index).flatMap((s) => s.items)
  const prior = [...pickN(earlier, 3), ...due.slice(0, 2)].filter((p) => !fresh.includes(p))
  // Speaking needs words to say (chapter 4 on) and the learner's permission; it only runs in speak and mix sessions.
  const list = FOCUS_DRILLS[focus].filter((d) => d !== 'speak' || (speaking && chapter.n >= 4))
  const second = (k: number) => (list.length > 1 ? 1 + (k % (list.length - 1)) : 0) // never the same drill twice for one item

  const practice: Ex[] = []
  for (const item of fresh) practice.push({ t: 'intro', item }, drill(item, pool, list, 0))
  practice.push(...shuffle([
    ...fresh.map((i, k) => drill(i, pool, list, second(k))),
    ...prior.map((i, k) => drill(i, pool, list, k)),
  ]))
  if (fresh.length + prior.length >= 4) practice.push({ t: 'match', items: pickN([...fresh, ...prior], 4) })

  // The test leans on the session's focus (about 5 of 8), the rest is plain recall of new and older items.
  const safe = list.filter((d) => d !== 'speak')
  const focused = Array.from({ length: Math.min(5, fresh.length * safe.length) }, (_, r) => drill(fresh[r % fresh.length], pool, safe, r))
  const older = pickN(earlier.filter((e) => !fresh.includes(e)), 2)
  const general = shuffle([...fresh.map((i) => produce(i, pool)), ...older.map((i) => produce(i, pool))]).slice(0, 8 - focused.length)
  const test = shuffle([...focused, ...general])
  return { kind: 'lesson', lessonId: session.id, title: session.title, focus, practice, test }
}

const rotate = (items: Item[], pool: Item[], list: DrillName[]) => items.map((i, k) => drill(i, pool, list, k % list.length))

export function buildChapterTest(chapter: Chapter): Plan {
  const all = chapter.sessions.flatMap((s) => s.items)
  const pool = itemsUpTo(chapter.n)
  const test = rotate(pickN(all, Math.min(20, all.length)), pool, ['produce', 'listen', 'cloze', 'meaning', 'reading', 'spell', 'dictate', 'read'])
  return { kind: 'chapter_test', lessonId: `${chapter.id}.test`, title: `${chapter.title}: chapter test`, focus: 'mix', practice: [], test }
}

export function buildReview(dueIds: string[]): Plan | null {
  const items = dueIds.map((id) => ITEMS.get(id)).filter((i): i is Item => !!i).slice(0, 15)
  if (!items.length) return null
  const maxN = Math.max(...items.map((i) => chapterOf(sessionIdOf(i.id) ?? 'c01').n))
  const pool = itemsUpTo(maxN)
  return { kind: 'review', lessonId: 'review', title: 'Review', focus: 'mix', practice: [], test: shuffle(rotate(items, pool, ['produce', 'dictate', 'cloze', 'reading'])) }
}

const ITEM_SESSION = new Map<string, string>()
for (const c of CHAPTERS) for (const s of c.sessions) for (const i of s.items) if (!ITEM_SESSION.has(i.id)) ITEM_SESSION.set(i.id, s.id)
export const sessionIdOf = (itemId: string) => ITEM_SESSION.get(itemId)

/** The items an exercise checks, for spaced-repetition results. */
export const exItems = (e: Ex): Item[] => (e.t === 'match' ? e.items : e.t === 'intro' ? [] : [e.item])
