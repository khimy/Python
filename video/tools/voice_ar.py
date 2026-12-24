"""Arabic narration with the free, offline SILMA voice (Apache 2.0). Needs: pip install silma-tts soundfile
usage: voice_ar.py <raw folder> [line id or id:seed ...]   makes the raw lines (slow: allow a minute each)
       voice_ar.py <raw folder> --finish                   trims, sets the pace, writes public/voice/ar and src/voice-ar.json"""
import json, subprocess, sys, time
from pathlib import Path
import numpy as np, soundfile as sf
root = Path(__file__).resolve().parent.parent; raw = Path(sys.argv[1]); script = json.loads((root / "src/script.json").read_text())
lines = {x["id"]: x["sayAr"] for k in script for x in script[k]}
if sys.argv[2:] == ["--finish"]:
    out = {}; (root / "public/voice/ar").mkdir(parents=True, exist_ok=True)
    for k in script:
        for x in script[k]:
            a, sr = sf.read(raw / f"{x['id']}.wav"); loud = np.flatnonzero(np.abs(a) > 0.01); a = a[max(0, loud[0] - 1200): loud[-1] + 3600]
            to = root / f"public/voice/ar/{x['id']}.wav"; sf.write(raw / "_.wav", a / np.abs(a).max() * .85, sr)
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", raw / "_.wav", "-af", f"atempo={1.15 if k == 'howto' else 1.05}", "-ar", "24000", to], check=True)
            out[x["id"]] = round(sf.info(to).duration, 2)
    (root / "src/voice-ar.json").write_text(json.dumps(out, indent=1)); print(out, round(sum(out.values()))); sys.exit()
import torch, torchaudio
def load(f, *a, **k): x, r = sf.read(f, dtype="float32", always_2d=True); return torch.from_numpy(x.T.copy()), r
torchaudio.load = load
import silma_tts
from silma_tts.api import SilmaTTS
ref = str(Path(list(silma_tts.__path__)[0]) / "infer/ref_audio_samples/ar.ref.24k.wav")   # the package's own sample voice
said = "ويدقق النظر في القرآن الكريم وسائر الكتب السماوية ويتبع مسالك الرسل العظام عليهم الصلاة والسلام."
m = SilmaTTS(enable_normalizer=False, force_tashkeel=False); net = m.ema_model.transformer; slow = net.forward
def quick(*a, **k):
    with torch.autocast("cpu", dtype=torch.bfloat16): return slow(*a, **k).float()
net.forward = quick
for arg in sys.argv[2:] or lines:
    i, _, seed = arg.partition(":"); t = time.time(); to = raw / f"{arg.replace(':', '-')}.wav"
    w, sr, _ = m.infer(ref, said, lines[i], file_wave=str(to), seed=int(seed or 7), normalize_numbers=False, force_tashkeel=False)
    print("DONE", arg, round(len(w) / sr, 1), "s of speech in", round(time.time() - t), "s", flush=True)
