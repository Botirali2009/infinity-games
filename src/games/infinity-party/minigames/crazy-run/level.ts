/**
 * CRAZY RUN trassasi. Barcha o'lchamlar piksel, y pastga qarab o'sadi.
 * Statik oraliqlar ≤ 180px (sakrab o'tsa bo'ladi). Kengroq joylar faqat harakatlanuvchi platforma orqali.
 */

export interface Ground { x: number; w: number; y: number }
export interface Mover { x: number; y: number; w: number; axis: "x" | "y"; range: number; speed: number }
export interface Hammer { x: number; y: number; length: number; amp: number; period: number; phase: number }
export interface Spikes { x: number; w: number; y: number }
export interface Booster { x: number; w: number; y: number }

export const WORLD_HEIGHT = 720;
export const WATER_Y = 690;

export const LEVEL = {
  width: 6600,
  start: { x: 120, y: 560 },
  finishX: 6150,
  ground: [
    { x: -200, w: 1100, y: 560 },
    { x: 1040, w: 470, y: 560 },
    { x: 1670, w: 300, y: 500 },
    { x: 1970, w: 410, y: 440 },
    { x: 2800, w: 620, y: 520 },
    { x: 3570, w: 240, y: 560 },
    { x: 4010, w: 620, y: 360 },
    { x: 4790, w: 430, y: 440 },
    { x: 5370, w: 1300, y: 560 },
  ] as Ground[],
  movers: [
    { x: 2420, y: 470, w: 150, axis: "x", range: 220, speed: 120 },
    { x: 3840, y: 560, w: 140, axis: "y", range: 200, speed: 90 },
  ] as Mover[],
  hammers: [
    { x: 1290, y: 300, length: 200, amp: 1.05, period: 2200, phase: 0 },
    { x: 3240, y: 270, length: 190, amp: 1.0, period: 2000, phase: 0.6 },
    { x: 4230, y: 110, length: 190, amp: 1.0, period: 1900, phase: 0 },
    { x: 4490, y: 110, length: 190, amp: 1.0, period: 1900, phase: 1.5 },
    { x: 5700, y: 300, length: 200, amp: 1.1, period: 1800, phase: 0.3 },
  ] as Hammer[],
  spikes: [
    { x: 2180, w: 70, y: 440 },
    { x: 3090, w: 80, y: 520 },
    { x: 4980, w: 70, y: 440 },
    { x: 5950, w: 70, y: 560 },
  ] as Spikes[],
  boosters: [
    { x: 2860, w: 180, y: 520 },
    { x: 5420, w: 220, y: 560 },
  ] as Booster[],
  checkpoints: [120, 1060, 1990, 2820, 3590, 4030, 4810, 5390, 5880, 6040],
};
