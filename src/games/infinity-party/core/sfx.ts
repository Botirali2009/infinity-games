/**
 * O'yin ovozlari: Kenney (CC0) ovoz fayllari, /party/sfx/*.mp3 (o'yin bilan birga yuklab olinadi, internetsiz ishlaydi).
 * Fayl hali yuklanmagan bo'lsa, o'rniga brauzerda sintez qilingan ovoz chalinadi.
 * Ovoz o'chirilgani qurilmada eslab qolinadi.
 */
const KEY = "ip_mute";
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;

function volumeSetting(key: string, muteKey: string) {
  let value = 100;
  let previous = 100;
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Number.isInteger(stored?.value) && stored.value >= 0 && stored.value <= 100) value = stored.value;
    if (Number.isInteger(stored?.previous) && stored.previous > 0 && stored.previous <= 100) previous = stored.previous;
    if (localStorage.getItem(muteKey) === "1") value = 0;
  } catch {
    // Audio is available even when storage is blocked.
  }
  return {
    get: () => value,
    set(input: number) {
      if (!Number.isFinite(input)) return;
      value = Math.max(0, Math.min(100, Math.round(input)));
      if (value > 0) previous = value;
      try {
        localStorage.setItem(key, JSON.stringify({ value, previous }));
        localStorage.setItem(muteKey, value === 0 ? "1" : "0");
      } catch {
        // Keep the in-memory setting.
      }
    },
    restore: () => previous,
  };
}

const effectsLevel = volumeSetting("ip_effects_volume", KEY);
const musicLevel = volumeSetting("ip_music_volume", "ip_music_off");
export const soundVolume = effectsLevel.get;
export const musicVolume = musicLevel.get;
export function setSoundVolume(value: number) {
  effectsLevel.set(value);
  if (master) master.gain.value = .5 * soundVolume() / 100;
}
export function setMusicVolume(value: number) {
  musicLevel.set(value);
  if (musicBus) musicBus.gain.value = .5 * musicVolume() / 100;
}

const lastAt: Record<string, number> = {};

function ac() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = .5 * soundVolume() / 100;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = .5 * musicVolume() / 100;
    musicBus.connect(ctx.destination);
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
  if (isMuted()) return true;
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

export const isMuted = () => soundVolume() === 0;
export function setMuted(muted: boolean) {
  setSoundVolume(muted ? 0 : effectsLevel.restore());
}

type Wave = OscillatorType;
function tone(freq: number, dur: number, o: { type?: Wave; vol?: number; to?: number; delay?: number } = {}) {
  const c = ac();
  if (!c || !master || isMuted()) return;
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
  if (!c || !master || isMuted()) return;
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
  error: () => tone(165, .18, { to: 82, type: "triangle" }),
  equip: () => {
    tone(420, .07, { type: "sine" });
    tone(620, .09, { delay: .05, type: "sine" });
  },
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

/* ---------- fon musiqasi (Juhani Junkala, CC0): /party/music/*.mp3 ---------- */

/** asl (WAV) uzunligi: mp3 oxiridagi bo'sh joysiz, uzluksiz aylanishi uchun */
const TRACKS = { menu: 11.294, game1: 74.254, game2: 72.796, game3: 81.896, ending: 44.651 } as const;
export type Track = keyof typeof TRACKS;
const MUSIC_VOL = 0.32;
const musicBufs: Partial<Record<Track, Promise<AudioBuffer | null>>> = {};
let current: { name: Track; src: AudioBufferSourceNode; gain: GainNode } | null = null;
let wanted: Track | null = null;

function loadTrack(c: AudioContext, n: Track) {
  musicBufs[n] ??= fetch(`/party/music/${n}.mp3`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
    .then((b) => c.decodeAudioData(b))
    .catch(() => null);
  return musicBufs[n]!;
}

function fadeOut(cur: NonNullable<typeof current>, c: AudioContext, sec = 0.6) {
  const t = c.currentTime;
  cur.gain.gain.cancelScheduledValues(t);
  cur.gain.gain.setValueAtTime(cur.gain.gain.value, t);
  cur.gain.gain.linearRampToValueAtTime(0, t + sec);
  cur.src.stop(t + sec + 0.05);
}

async function startTrack(n: Track) {
  const c = ac();
  if (!c || !musicBus) return;
  const buf = await loadTrack(c, n);
  // yuklanguncha boshqa trek so'ralgan bo'lsa yoki musiqa o'chirilgan bo'lsa — chalmaymiz
  if (!buf || wanted !== n || current?.name === n) return;
  if (current) fadeOut(current, c);
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.loopStart = 0;
  src.loopEnd = Math.min(buf.duration, TRACKS[n]);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(MUSIC_VOL, c.currentTime + 0.8);
  src.connect(gain).connect(musicBus);
  src.start();
  current = { name: n, src, gain };
}

export const music = {
  /** shu trekni chalish (allaqachon chalinayotgan bo'lsa — davom etadi) */
  play(n: Track) {
    wanted = n;
    if (current?.name === n) return;
    void startTrack(n);
  },
  /** o'yin uchun trek: bir o'yin doim bir xil musiqa bilan */
  forGame(id: string) {
    let h = 0;
    for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    music.play((["game1", "game2", "game3"] as const)[h % 3]);
  },
  /** natija oynasida musiqa pasayadi (yutish/yutqazish kuyi eshitilsin) */
  duck(on: boolean) {
    const c = ctx;
    if (!c || !current) return;
    const t = c.currentTime;
    current.gain.gain.cancelScheduledValues(t);
    current.gain.gain.setValueAtTime(current.gain.gain.value, t);
    current.gain.gain.linearRampToValueAtTime(on ? MUSIC_VOL * 0.25 : MUSIC_VOL, t + 0.4);
  },
  stop() {
    wanted = null;
    if (current && ctx) fadeOut(current, ctx, 0.3);
    current = null;
  },
  isOff: () => musicVolume() === 0,
  setOff(off: boolean) {
    setMusicVolume(off ? 0 : musicLevel.restore());
  },
};
