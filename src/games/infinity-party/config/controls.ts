/** Standart boshqaruv (bitta klaviaturada ikki o'yinchi). Phaser KeyCodes nomlari. */

export interface ControlScheme {
  left: string[];
  right: string[];
  jump: string[];
}

export const CONTROLS: Record<"p1" | "p2", ControlScheme> = {
  p1: { left: ["A"], right: ["D"], jump: ["W", "SPACE"] },
  p2: { left: ["LEFT"], right: ["RIGHT"], jump: ["UP", "ENTER"] },
};
