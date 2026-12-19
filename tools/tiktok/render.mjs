/* Fabrique les vidéos TikTok du chapitre « Second degré ».
   node tools/tiktok/render.mjs [id…] [--apercu] [--sortie=dossier]
   Prérequis (voir README.md) : Python avec kokoro-onnx, le modèle Kokoro, ffmpeg, Playwright. */
import { spawnSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { VIDEOS } from "./videos.mjs";

const ICI = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = k => (args.find(a => a.startsWith(`--${k}=`)) || "").split("=")[1];
const APERCU = args.includes("--apercu");
const SORTIE = path.resolve(opt("sortie") || path.join(ICI, "sortie"));
const CACHE = path.resolve(opt("cache") || process.env.TIKTOK_CACHE || path.join(ICI, ".cache"));
const PY = process.env.TIKTOK_PYTHON || "python3";
const MODELE = process.env.KOKORO_MODELE || path.join(CACHE, "kokoro.onnx");
const VOIX = process.env.KOKORO_VOIX || path.join(CACHE, "voices.bin");
const FPS = 30, GAP = 0.3, GAP_SCENE = 0.55;
const choix = args.filter(a => !a.startsWith("--"));
const liste = VIDEOS.filter(v => !choix.length || choix.some(c => v.id.startsWith(c)));
fs.mkdirSync(path.join(CACHE, "voix"), { recursive: true });
fs.mkdirSync(SORTIE, { recursive: true });

/* ---------- texte affiché → texte prononcé ---------- */
const speak = s => s
  .replace(/falloubeye\.com/g, "Fallou Bèye point com")
  .replace(/JolofMaths/g, "Jolof Maths")
  .replace(/TikTok/g, "Tik Tok")
  .replace(/\b4ac\b/g, "4 a c")
  .replace(/(\d*)([a-zA-Z])²/g, (_, n, l) => `${n} ${l} au carré`)
  .replace(/(\d*)([a-zA-Z])⁴/g, (_, n, l) => `${n} ${l} puissance 4`)
  .replace(/(\d)([a-zA-Z])\b/g, "$1 $2")
  .replace(/x₁/g, "x 1").replace(/x₂/g, "x 2")
  .replace(/\s+/g, " ").trim();

const mots = s => s.split(/\s+/).filter(Boolean);
const norm = w => w.toLowerCase().replace(/[.,:;?!«»"()]/g, "");

/* ---------- 1. voix off ---------- */
function beatsOf(v) {
  return [{ ...v.hook, kind: "hook" }, ...v.scenes.flatMap((sc, i) => sc.beats.map(b => ({ ...b, scene: i }))), { ...v.outro, kind: "outro" }];
}
function voix(list) {
  const lot = list.map(b => {
    const text = b.tts || speak(b.s);
    const h = createHash("sha1").update("v1|" + text + (/Jolof/.test(text) ? "|dʒɔlɔf" : "")).digest("hex").slice(0, 16);
    b.wav = path.join(CACHE, "voix", h + ".wav");
    return { out: b.wav, text };
  });
  const f = path.join(CACHE, "lot.json"); fs.writeFileSync(f, JSON.stringify(lot));
  const r = spawnSync(PY, [path.join(ICI, "tts.py"), MODELE, VOIX, f], { encoding: "utf8", maxBuffer: 1 << 26 });
  if (r.status) { console.error(r.stderr); process.exit(1); }
  const d = JSON.parse(r.stdout.trim().split("\n").pop());
  for (const b of list) b.dur = d[b.wav];
}

/* ---------- 2. chronologie ---------- */
function timeline(v) {
  const all = beatsOf(v); voix(all);
  let t = 0.15; const clips = [];
  const place = b => {
    b.t0 = t; b.t1 = t + b.dur; clips.push({ wav: b.wav, t: b.t0 });
    /* minutage mot à mot, pondéré par la longueur prononcée */
    const W = mots(b.s), poids = W.map(w => speak(w).length + 2), tot = poids.reduce((a, c) => a + c, 0);
    let acc = 0; b.words = W.map((w, i) => { const wt = b.t0 + (acc / tot) * b.dur; acc += poids[i]; return { w, t: wt }; });
    for (const a of b.do || []) {
      if (a.w) { const i = b.words.findIndex(x => norm(x.w).includes(norm(a.w))); if (i < 0) throw new Error(`${v.id} : mot « ${a.w} » absent de « ${b.s} »`); a.t = Math.max(b.t0, b.words[i].t - 0.08); }
      else a.t = b.t0 + (a.at || 0) * b.dur;
    }
    t = b.t1 + GAP + (b.hold || 0);
  };
  const hook = all[0]; place(hook); t += 0.25;
  const scenes = v.scenes.map((sc, i) => {
    const s0 = t; t += 0.3; const beats = all.filter(b => b.scene === i); beats.forEach(place);
    t += GAP_SCENE - GAP; return { title: sc.title, top: sc.top, gap: sc.gap, t0: s0, t1: t, beats };
  });
  scenes.forEach((s, i) => { if (i) s.t0 = scenes[i - 1].t1; });
  scenes[0].t0 = hook.t1 + 0.15;
  const outro = all[all.length - 1]; t += 0.2; place(outro);
  const total = outro.t1 + 1.6;
  const TL = { header: v.header, kicker: v.kicker, hook: { title: v.hook.title, math: v.hook.math, size: v.hook.size, t0: hook.t0, t1: hook.t1, words: hook.words },
    scenes: scenes.map(s => ({ ...s, beats: s.beats.map(b => ({ t0: b.t0, t1: b.t1, words: b.words, do: b.do })) })),
    outro: { t0: outro.t0, t1: outro.t1, words: outro.words }, total };
  return { TL, clips, total };
}

/* ---------- 3. son ---------- */
function mix(clips, total, out) {
  const f = out + ".json"; fs.writeFileSync(f, JSON.stringify({ clips, total }));
  const code = `
import json,sys,numpy as np,soundfile as sf
d=json.load(open(sys.argv[1])); sr=24000
buf=np.zeros(int(d["total"]*sr)+sr,dtype=np.float32)
for c in d["clips"]:
    s,r=sf.read(c["wav"],dtype="float32"); i=int(c["t"]*sr); buf[i:i+len(s)]+=s
pk=np.abs(buf).max() or 1; buf=buf/pk*0.89
sf.write(sys.argv[2],buf,sr)`;
  const r = spawnSync(PY, ["-c", code, f, out], { encoding: "utf8" });
  if (r.status) { console.error(r.stderr); process.exit(1); }
  fs.rmSync(f);
}

/* ---------- 4. images + encodage ---------- */
async function render(v, browser) {
  const { TL, clips, total } = timeline(v);
  const base = path.join(SORTIE, `JolofMaths_2ndeS_second-degre_${v.id}`);
  const wav = base + ".wav"; mix(clips, total, wav);
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on("pageerror", e => { console.error(v.id, e); process.exitCode = 1; });
  await page.addInitScript(tl => { window.TL = tl; }, TL);
  await page.goto(pathToFileURL(path.join(ICI, "page.html")).href);
  await page.evaluate(() => window.ready);
  if (APERCU) {
    const marks = [0.5, ...TL.scenes.map(s => (s.beats.at(-1).t1 + .2)), TL.outro.t1 + 1];
    for (const [i, t] of marks.entries()) { await page.evaluate(t => seek(t), t); await page.screenshot({ path: `${base}_apercu${i}.png` }); }
    await page.close(); return;
  }
  const n = Math.ceil(total * FPS);
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", FPS, "-c:v", "mjpeg", "-i", "-", "-i", wav,
    "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-r", FPS, "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-shortest", "-movflags", "+faststart", base + ".mp4"], { stdio: ["pipe", "inherit", "inherit"] });
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    await page.evaluate(t => seek(t), i / FPS);
    const img = await page.screenshot({ type: "jpeg", quality: 93 });
    if (!ff.stdin.write(img)) await new Promise(r => ff.stdin.once("drain", r));
    if (i % 300 === 0) console.log(`${v.id} : ${i}/${n} images (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on("close", r));
  fs.rmSync(wav);
  await page.close();
  console.log(`${v.id} : ${total.toFixed(1)} s → ${base}.mp4`);
}

const browser = await chromium.launch();
const PAR = Number(opt("parallele") || 2);
const file = [...liste];
await Promise.all(Array.from({ length: PAR }, async () => { while (file.length) await render(file.shift(), browser); }));
await browser.close();
