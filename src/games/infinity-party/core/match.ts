import * as Phaser from "phaser";
import type { CharacterDef, CharacterId } from "../config/characters";
import { CONTROLS } from "../config/controls";
import type { MiniGameId } from "../config/minigames";
import { button, FONT } from "../ui/button";
import type { InputState } from "./Runner";

/** Har bir mini-o'yinga menyudan keladigan sozlama. */
export interface MatchConfig {
  game: MiniGameId;
  mode: "solo" | "duo";
  p1: CharacterId;
  p2: CharacterId;
}

/** Mini-o'yin id → Phaser sahna kaliti */
export const SCENE_OF: Partial<Record<MiniGameId, string>> = {
  "crazy-run": "CrazyRun",
  "bounce-arena": "BounceArena",
};

/** Klaviatura va sensor kirishi: ikkala mini-o'yin bir xil qoidada o'qiydi. */
export class HumanInput {
  private keys: Record<string, Phaser.Input.Keyboard.Key>;
  readonly touch: InputState = { left: false, right: false, jump: false };

  constructor(private scene: Phaser.Scene, private mode: MatchConfig["mode"], onEsc: () => void) {
    const kb = scene.input.keyboard!;
    const names = [...new Set([...Object.values(CONTROLS.p1).flat(), ...Object.values(CONTROLS.p2).flat(), "ESC"])];
    this.keys = kb.addKeys(names.join(",")) as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on("keydown-ESC", onEsc);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
    if (scene.sys.game.device.input.touch) this.buildTouch();
  }

  read(slot: 1 | 2): InputState {
    const down = (list: string[]) => list.some((k) => this.keys[k]?.isDown);
    const p1 = CONTROLS.p1, p2 = CONTROLS.p2;
    if (slot === 2) return { left: down(p2.left), right: down(p2.right), jump: down(p2.jump) };
    const extra = this.mode === "solo"; // yakka rejimda o'qlar ham ishlaydi
    return {
      left: down(p1.left) || (extra && down(p2.left)) || this.touch.left,
      right: down(p1.right) || (extra && down(p2.right)) || this.touch.right,
      jump: down(p1.jump) || (extra && down(p2.jump)) || this.touch.jump,
    };
  }

  private buildTouch() {
    const s = this.scene;
    s.input.addPointer(3);
    const mk = (x: number, y: number, label: string, key: keyof InputState) => {
      const c = s.add.circle(x, y, 58, 0xffffff, 0.22).setStrokeStyle(4, 0xffffff, 0.8).setScrollFactor(0).setDepth(120).setInteractive();
      s.add.text(x, y, label, { fontFamily: FONT, fontSize: "44px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setScrollFactor(0).setDepth(121);
      c.on("pointerdown", () => (this.touch[key] = true));
      c.on("pointerup", () => (this.touch[key] = false));
      c.on("pointerout", () => (this.touch[key] = false));
    };
    mk(110, 630, "◀", "left");
    mk(250, 630, "▶", "right");
    mk(1170, 630, "▲", "jump");
  }
}

/** 3-2-1 START! Tugagach `onGo` chaqiriladi. */
export function countdown(scene: Phaser.Scene, onGo: () => void) {
  const t = scene.add
    .text(640, 300, "3", { fontFamily: FONT, fontSize: "140px", fontStyle: "900", color: "#ffc93c", stroke: "#1a1033", strokeThickness: 14 })
    .setOrigin(0.5)
    .setScrollFactor(0)
    .setDepth(200);
  ["3", "2", "1", "START!"].forEach((s, i) =>
    scene.time.delayedCall(i * 700, () => {
      t.setText(s).setScale(1.4).setAlpha(1);
      scene.tweens.add({ targets: t, scale: 1, duration: 300, ease: "Back.out" });
      if (s === "START!") {
        onGo();
        scene.tweens.add({ targets: t, alpha: 0, delay: 500, duration: 300, onComplete: () => t.destroy() });
      }
    }),
  );
}

export interface ResultRow {
  def: CharacterDef;
  human: 0 | 1 | 2;
  detail: string;
}

/** Natijalar oynasi: o'rinlar, "Qayta" (Enter) va "Menyu" (Esc). */
export function showResults(scene: Phaser.Scene, rows: ResultRow[], mode: MatchConfig["mode"], onRetry: () => void, onMenu: () => void) {
  const ov = scene.add.container(0, 0).setScrollFactor(0).setDepth(300);
  ov.add(scene.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.6).setOrigin(0));
  ov.add(scene.add.rectangle(640, 340, 620, 470, 0x1a1033, 0.96).setStrokeStyle(5, 0xffc93c));
  const w = rows[0];
  const title = w.human ? (mode === "duo" ? `P${w.human} G'OLIB!` : "G'ALABA!") : `${w.def.name} YUTDI`;
  ov.add(scene.add.text(640, 150, title, { fontFamily: FONT, fontSize: "48px", fontStyle: "900", color: "#ffc93c", stroke: "#000000", strokeThickness: 6 }).setOrigin(0.5));
  rows.forEach((r, i) => {
    const y = 230 + i * 56;
    ov.add(scene.add.text(380, y, `${i + 1}`, { fontFamily: FONT, fontSize: "34px", fontStyle: "900", color: i === 0 ? "#ffc93c" : "#ffffff" }).setOrigin(0, 0.5));
    ov.add(scene.add.circle(440, y, 14, r.def.tint).setStrokeStyle(3, 0xffffff));
    ov.add(scene.add.text(468, y, `${r.def.name}${r.human ? ` · P${r.human}` : " · bot"}`, { fontFamily: FONT, fontSize: "24px", fontStyle: "800", color: "#ffffff" }).setOrigin(0, 0.5));
    ov.add(scene.add.text(900, y, r.detail, { fontFamily: FONT, fontSize: "18px", fontStyle: "700", color: "#b9b3e6" }).setOrigin(1, 0.5));
  });
  ov.add(button(scene, 500, 520, "QAYTA", onRetry, { w: 230, hint: "Enter" }));
  ov.add(button(scene, 780, 520, "MENYU", onMenu, { w: 230, color: 0x5a33a8, hint: "Esc" }));
  pinToScreen(ov);
  scene.input.keyboard?.once("keydown-ENTER", onRetry);
}

/**
 * Kamera surilgan sahnada (Crazy Run) bosiladigan UI ham ekranga qotishi kerak:
 * Phaser ichki konteyner bolalarining scrollFactor'ini hit-test uchun alohida hisoblaydi.
 */
export function pinToScreen(obj: Phaser.GameObjects.GameObject) {
  const o = obj as Phaser.GameObjects.GameObject & { setScrollFactor?: (x: number, y?: number) => unknown; list?: Phaser.GameObjects.GameObject[] };
  o.setScrollFactor?.(0, 0);
  o.list?.forEach(pinToScreen);
}
