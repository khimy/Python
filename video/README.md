# Rawdah Quest videos

Two Remotion videos, each in English and Arabic: `HowTo` / `HowToArabic` (1920x1080 guide) and `Ad` / `AdArabic` (1080x1920 opening ad). All words are in `src/script.json`.
The app screens are recorded from a local copy of the game with sample players, never from the live site.

```
npm install
python3 tools/voice.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin>   # narration (pip install kokoro-onnx soundfile)
python3 tools/music.py                                                       # music and sounds
python3 tools/stage.py /tmp/stage tools/answers.json 8772 tecoma_c &         # use date_palm_2 for the ad
node tools/record.js 8772 howto /tmp/frames                                  # or: ad (needs Playwright; make the folder first)
node tools/art.js
npx remotion render src/index.ts Ad out/ad.mp4 --offthreadvideo-cache-size-in-bytes=700000000
```

For Arabic, make the voice with `tools/voice_ar.py` (see the top of that file), then add `ar` at the end of the `stage.py` and `record.js` commands.
The ad uses `a4:3` and `a5:2` as its takes of those two lines (rename them to `a4.wav` and `a5.wav` before `--finish`).
Long renders: use `--concurrency=1` or `2`, and `--frames` to render in parts, or memory can run out.

See `CREDITS.md` for photo, voice, font and licence details.
