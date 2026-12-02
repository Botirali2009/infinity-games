/**
 * Klaviatura boshqaruvi (Phaser KeyCodes nomlari).
 * Yon ko'rinishli o'yinlar: left/right/jump. Tepadan ko'rinishli o'yinlar: left/right/up/down + action.
 * Bitta klaviaturada 4 kishigacha: WASD, o'qlar, IJKL, numpad.
 */

export interface ControlScheme {
  left: string[];
  right: string[];
  up: string[];
  down: string[];
  jump: string[];
  action: string[];
}

export type SlotKey = "p1" | "p2" | "p3" | "p4";

export const CONTROLS: Record<SlotKey, ControlScheme> = {
  p1: { left: ["A"], right: ["D"], up: ["W"], down: ["S"], jump: ["W", "SPACE"], action: ["SPACE"] },
  p2: { left: ["LEFT"], right: ["RIGHT"], up: ["UP"], down: ["DOWN"], jump: ["UP", "ENTER"], action: ["ENTER"] },
  p3: { left: ["J"], right: ["L"], up: ["I"], down: ["K"], jump: ["I"], action: ["U"] },
  p4: { left: ["NUMPAD_FOUR"], right: ["NUMPAD_SIX"], up: ["NUMPAD_EIGHT"], down: ["NUMPAD_FIVE"], jump: ["NUMPAD_EIGHT"], action: ["NUMPAD_ZERO"] },
};

export const SLOT_KEYS: SlotKey[] = ["p1", "p2", "p3", "p4"];
