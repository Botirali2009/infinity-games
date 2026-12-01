/**
 * Animatsiya ta'riflari: barcha to'rt personaj uchun umumiy.
 * Kadrlar soni loyiha tavsifidagi jadvalga mos (jami 38 kadr).
 * Kadrlar Bolt rig'idan (qismlardan yig'ilgan model) generatsiya qilinadi: PHASE 2.
 */

export type AnimationId = "idle" | "run" | "jump" | "fall" | "land" | "hit" | "win" | "lose";

export interface AnimationDef {
  id: AnimationId;
  frames: number;
  fps: number;
  loop: boolean;
}

export const ANIMATIONS: readonly AnimationDef[] = [
  { id: "idle", frames: 4, fps: 6, loop: true },
  { id: "run", frames: 8, fps: 12, loop: true },
  { id: "jump", frames: 6, fps: 12, loop: false },
  { id: "fall", frames: 2, fps: 8, loop: true },
  { id: "land", frames: 3, fps: 12, loop: false },
  { id: "hit", frames: 5, fps: 12, loop: false },
  { id: "win", frames: 6, fps: 10, loop: true },
  { id: "lose", frames: 4, fps: 6, loop: true },
] as const;

export const TOTAL_FRAMES = ANIMATIONS.reduce((n, a) => n + a.frames, 0); // 38

/** Barcha kadrlar uchun yagona o'lcham va pivot (oyoq ostidagi nuqta) */
export const FRAME_SIZE = { width: 256, height: 256 } as const;
export const FRAME_ORIGIN = { x: 0.5, y: 0.9 } as const;
