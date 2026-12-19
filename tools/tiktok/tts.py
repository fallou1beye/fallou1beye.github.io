"""Voix off des vidéos TikTok : synthèse Kokoro (voix française ff_siwis).

Usage : python tts.py <modele.onnx> <voix.bin> <lot.json>
lot.json : [{"out": "chemin.wav", "text": "…"}]. Les fichiers déjà présents sont gardés.
Écrit sur stdout un JSON {chemin: durée en secondes}.
"""
import json, os, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

modele, voix, lot = sys.argv[1:4]
k = Kokoro(modele, voix)
durees = {}
for item in json.load(open(lot, encoding="utf-8")):
    out = item["out"]
    if not os.path.exists(out):
        s, sr = k.create(item["text"], voice="ff_siwis", speed=item.get("speed", 1.0), lang="fr-fr")
        # coupe le silence de début et de fin pour des enchaînements nets
        idx = np.where(np.abs(s) > 0.01)[0]
        if len(idx):
            s = s[max(0, idx[0] - int(0.03 * sr)): idx[-1] + int(0.08 * sr)]
        sf.write(out, s, sr)
    info = sf.info(out)
    durees[out] = info.frames / info.samplerate
print(json.dumps(durees))
