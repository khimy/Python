"""Narration with the free, offline Kokoro voice. usage: voice.py <model folder>"""
import json, sys, re
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
root = Path(__file__).resolve().parent.parent
k = Kokoro(f"{sys.argv[1]}/kokoro-v1.0.onnx", f"{sys.argv[1]}/voices-v1.0.bin")
out = {}
def phonemes(text):   # names the voice gets wrong: rawdah rhymes with "powder", ver-SELL
    p = k.tokenizer.phonemize(text, "en-us")
    for word, right in (("Rawda", "ɹˈaʊdə"), ("rawda", "ɹˈaʊdə"), ("vercel", "vɚsˈɛl")):
        if word in text: p = p.replace(k.tokenizer.phonemize(word, "en-us").strip(), right)
    return p
for video, speed in (("howto", 1.0), ("ad", 1.05)):
    for line in json.loads((root / "src/script.json").read_text())[video]:
        if any(w in line["say"].lower() for w in ("rawda", "vercel")): print(phonemes(line["say"]))
        a, sr = k.create(phonemes(line["say"]), voice="af_heart", speed=speed, is_phonemes=True)
        loud = np.flatnonzero(np.abs(a) > 0.01)
        a = a[max(0, loud[0] - 1200): loud[-1] + 3600]
        sf.write(root / f"public/voice/{line['id']}.wav", a / np.abs(a).max() * 0.85, sr)
        out[line["id"]] = round(len(a) / sr, 2)
if "--keep-times" not in sys.argv: (root / "src/voice.json").write_text(json.dumps(out, indent=1))
print(out)
