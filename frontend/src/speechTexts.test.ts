import { describe, expect, it } from 'vitest'
import { audioKey, speechTexts } from './speechTexts'

// Lazy glob: lists the files without loading them.
const files = new Set(Object.keys(import.meta.glob('../public/audio/*.mp3')).map((p) => p.slice(-12, -4)))
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env

describe('bundled audio', async () => {
  const texts = speechTexts()
  if (env.DUMP_SPEECH) {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as { writeFileSync(p: string, d: string): void }
    fs.writeFileSync('../scripts/speech-texts.json', JSON.stringify(texts, null, 1))
  }

  it('gives every spoken text its own file key', () => {
    expect(new Set(texts.map(audioKey)).size).toBe(texts.length)
  })

  it('has a recording for every spoken text (run scripts/make_audio.py if this fails)', () => {
    expect(texts.filter((t) => !files.has(audioKey(t)))).toEqual([])
  })
})
