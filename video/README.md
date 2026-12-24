# Rawdah Quest videos

Two Remotion videos: `HowTo` (1920x1080 guide) and `Ad` (1080x1920 opening ad). All words are in `src/script.json`.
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

See `CREDITS.md` for photo, voice, font and licence details.
