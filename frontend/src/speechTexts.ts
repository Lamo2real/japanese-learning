// Every Japanese text the app can speak, so each one can ship as a recorded audio file (public/audio/<key>.mp3).
import { CHAPTERS, SCENARIOS } from './content'
import { DAKUTEN_TABLE, HIRAGANA_TABLE, KATAKANA_TABLE, toKatakana } from './content/kana'

/** Spaces only help reading; they are not spoken. */
export const spoken = (jp: string) => jp.replace(/ /g, '')

/** File key for a text: FNV-1a 32-bit over its UTF-8 bytes, as 8 hex digits (same in scripts/make_audio.py). */
export function audioKey(text: string) {
  let h = 0x811c9dc5
  for (const b of new TextEncoder().encode(spoken(text))) h = Math.imul(h ^ b, 0x01000193) >>> 0
  return h.toString(16).padStart(8, '0')
}

export function speechTexts(): string[] {
  const all = new Set<string>(['こんにちは', 'はじめまして。よろしく おねがいします。'])
  for (const c of CHAPTERS) for (const s of c.sessions) for (const i of s.items) all.add(i.jp)
  for (const sc of SCENARIOS) for (const l of sc.lines) all.add(l.jp)
  for (const [k] of [...HIRAGANA_TABLE, ...DAKUTEN_TABLE]) { all.add(k); all.add(toKatakana(k)) }
  for (const [k] of KATAKANA_TABLE) all.add(k)
  return [...new Set([...all].map(spoken))].filter(Boolean)
}
