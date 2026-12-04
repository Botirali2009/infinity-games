/**
 * O'yin ovozlari: Kenney (CC0) ovoz fayllari, /party/sfx/*.mp3 (o'yin bilan birga yuklab olinadi, internetsiz ishlaydi).
 * Fayl hali yuklanmagan bo'lsa, o'rniga brauzerda sintez qilingan ovoz chalinadi.
 * Ovoz o'chirilgani qurilmada eslab qolinadi.
 */
const KEY = "ip_mute";
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = (() => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
})();
const lastAt: Record<string, number> = {};

function ac() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    loadSamples(ctx);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

const SAMPLES = ["click", "tick", "go", "jump", "hit", "coin", "pop", "whoosh", "out", "win", "lose", "shoot", "boom", "power"] as const;
type Sample = (typeof SAMPLES)[number];
const buffers: Partial<Record<Sample, AudioBuffer>> = {};
let loading = false;

/** fayllarni bir marta yuklab, xotirada saqlaymiz */
function loadSamples(c: AudioContext) {
  if (loading) return;
  loading = true;
  for (const n of SAMPLES)
    fetch(`/party/sfx/${n}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then((b) => c.decodeAudioData(b))
      .then((buf) => (buffers[n] = buf))
      .catch(() => {});
}

/** fayldan chalish; yo'q bo'lsa false (sintezga o'tiladi) */
function play(n: Sample, o: { vol?: number; jitter?: number } = {}) {
  const c = ac();
  const buf = buffers[n];
  if (!c || !master || !buf) return false;
  if (muted) return true;
  const src = c.createBufferSource();
  src.buffer = buf;
  // bir xil ovoz zerikarli bo'lmasin: balandligi biroz o'zgaradi
  src.playbackRate.value = 1 + (Math.random() * 2 - 1) * (o.jitter ?? 0.06);
  const g = c.createGain();
  g.gain.value = o.vol ?? 1;
  src.connect(g).connect(master);
  src.start();
  return true;
}

/** Brauzer ovozni faqat foydalanuvchi bosgandan keyin ruxsat beradi */
if (typeof window !== "undefined") {
  const unlock = () => ac();
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock);
}

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem(KEY, m ? "1" : "0");
  } catch {
    /* */
  }
  if (master) master.gain.value = m ? 0 : 0.5;
}

type Wave = OscillatorType;
function tone(freq: number, dur: number, o: { type?: Wave; vol?: number; to?: number; delay?: number } = {}) {
  const c = ac();
  if (!c || !master || muted) return;
  const t = c.currentTime + (o.delay ?? 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? "square";
  osc.frequency.setValueAtTime(freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.vol ?? 0.25, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur: number, o: { vol?: number; hp?: number; delay?: number } = {}) {
  const c = ac();
  if (!c || !master || muted) return;
  const t = c.currentTime + (o.delay ?? 0);
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = o.hp ?? 800;
  const g = c.createGain();
  g.gain.value = o.vol ?? 0.3;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

/** bir xil ovoz juda tez-tez takrorlanmasin (masalan, 4 kishi bir vaqtda sakrasa) */
function throttle(name: string, ms: number) {
  const now = performance.now();
  if (now - (lastAt[name] ?? 0) < ms) return false;
  lastAt[name] = now;
  return true;
}

export const sfx = {
  click: () => throttle("click", 60) && (play("click", { vol: 0.8 }) || tone(660, 0.06, { type: "triangle", vol: 0.2 })),
  tick: () => play("tick", { jitter: 0 }) || tone(520, 0.12, { type: "square", vol: 0.18 }),
  go: () => {
    if (play("go", { jitter: 0 })) return;
    tone(784, 0.12, { type: "square", vol: 0.2 });
    tone(1046, 0.25, { type: "square", vol: 0.2, delay: 0.1 });
  },
  jump: () => throttle("jump", 90) && (play("jump", { vol: 0.55 }) || tone(320, 0.14, { type: "square", vol: 0.12, to: 640 })),
  hit: () => {
    if (!throttle("hit", 80)) return;
    if (play("hit", { vol: 0.9 })) return;
    noise(0.12, { vol: 0.35, hp: 500 });
    tone(180, 0.12, { type: "sawtooth", vol: 0.15, to: 80 });
  },
  coin: () => {
    if (!throttle("coin", 50)) return;
    if (play("coin", { vol: 0.6 })) return;
    tone(988, 0.07, { type: "square", vol: 0.14 });
    tone(1319, 0.14, { type: "square", vol: 0.14, delay: 0.06 });
  },
  pop: () => throttle("pop", 50) && (play("pop", { vol: 0.8 }) || tone(600, 0.08, { type: "sine", vol: 0.25, to: 200 })),
  whoosh: () => throttle("whoosh", 120) && (play("whoosh", { vol: 0.8 }) || noise(0.2, { vol: 0.18, hp: 1500 })),
  out: () => play("out", { vol: 0.7 }) || tone(400, 0.4, { type: "sawtooth", vol: 0.15, to: 90 }),
  win: () => play("win", { jitter: 0 }) || [523, 659, 784, 1046].forEach((f, i) => tone(f, i === 3 ? 0.4 : 0.14, { type: "square", vol: 0.18, delay: i * 0.12 })),
  lose: () => play("lose", { jitter: 0 }) || [392, 330, 262].forEach((f, i) => tone(f, 0.22, { type: "triangle", vol: 0.2, delay: i * 0.16 })),
  /** o'q uzish (tank) */
  shoot: () => throttle("shoot", 70) && (play("shoot", { vol: 0.35, jitter: 0.1 }) || tone(900, 0.1, { type: "square", vol: 0.1, to: 300 })),
  /** portlash: zarba + past shovqin */
  boom: () => {
    if (!throttle("boom", 90)) return;
    play("boom", { vol: 0.9 });
    noise(0.35, { vol: 0.25, hp: 120 });
  },
  /** bonus olish */
  power: () => throttle("power", 100) && (play("power", { vol: 0.6, jitter: 0 }) || tone(660, 0.2, { type: "square", vol: 0.15, to: 1320 })),
};
