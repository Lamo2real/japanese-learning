"""Record every spoken text (scripts/speech-texts.json) to frontend/public/audio/<key>.mp3 with a Japanese neural voice.

Refresh the list first:  cd frontend && DUMP_SPEECH=1 npx vitest run speechTexts
Then:                    python scripts/make_audio.py      (only missing files are made)
"""
import asyncio, json, pathlib
import edge_tts

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "frontend" / "public" / "audio"
VOICE = "ja-JP-NanamiNeural"


def key(text: str) -> str:
    """FNV-1a 32-bit over UTF-8, same as audioKey() in frontend/src/speechTexts.ts."""
    h = 0x811C9DC5
    for b in text.replace(" ", "").encode("utf-8"):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


async def record(text: str, sem: asyncio.Semaphore) -> None:
    path = OUT / f"{key(text)}.mp3"
    if path.exists():
        return
    async with sem:
        for attempt in range(3):
            try:
                await edge_tts.Communicate(text, VOICE, rate="-10%").save(str(path))
                return
            except Exception as e:  # network hiccup: retry, then report
                if attempt == 2:
                    print("failed:", text, e)
                await asyncio.sleep(1 + attempt)


async def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    texts = json.loads((ROOT / "scripts" / "speech-texts.json").read_text(encoding="utf-8"))
    sem = asyncio.Semaphore(8)
    await asyncio.gather(*(record(t, sem) for t in texts))
    print(len(list(OUT.glob("*.mp3"))), "files in", OUT)


asyncio.run(main())
