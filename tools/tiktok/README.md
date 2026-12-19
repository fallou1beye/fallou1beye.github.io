# Vidéos TikTok JolofMaths

Fabrique les vidéos verticales (1080 × 1920, 30 images/s) du chapitre « Second degré » de 2nde S,
dans le style des vidéos du barycentre : fond vert, accents or, équations KaTeX qui apparaissent
au fil de la voix off, sous-titres mot à mot, carte finale avec le lien vers falloubeye.com et
le rappel « le lien du site est dans la bio TikTok ».

- `videos.mjs` : le contenu. Chaque phrase de voix off (`s`) porte ses actions (`do`) : une ligne
  d'équation (`m`), une puce (`chip`), une figure (`fig`), une ellipse dorée (`box`), une rature
  (`strike`)… Une action part au début de la phrase, ou au mot `w`.
- `page.html` + `page.js` : le rendu, avec l'API Web Animations en pause ; chaque image est
  obtenue en plaçant toutes les animations au même instant.
- `tts.py` : la voix off, synthétisée par Kokoro (voix française `ff_siwis`).
- `render.mjs` : voix, minutage, capture des images avec Playwright, encodage avec ffmpeg.

## Préparer

```sh
cd tools/tiktok && npm install
python3 -m venv .venv && .venv/bin/pip install kokoro-onnx soundfile
mkdir -p .cache
curl -L -o .cache/kokoro.onnx https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -L -o .cache/voices.bin  https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
```

Il faut aussi ffmpeg et Playwright (Chromium).

## Fabriquer

```sh
TIKTOK_PYTHON=.venv/bin/python node render.mjs            # les six vidéos, dans sortie/
TIKTOK_PYTHON=.venv/bin/python node render.mjs 2 --apercu # captures PNG de la vidéo 2
```

Les voix déjà synthétisées restent dans `.cache/voix` : changer une phrase ne refait que celle-là.
