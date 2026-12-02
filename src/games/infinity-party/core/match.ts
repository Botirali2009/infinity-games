import * as Phaser from "phaser";
import type { CharacterDef, CharacterId } from "../config/characters";
import { RIG_METRICS } from "../config/rig.generated";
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

  constructor(
    private scene: Phaser.Scene,
    private mode: MatchConfig["mode"],
    onEsc: () => void,
    p1Def: CharacterDef,
  ) {
    const kb = scene.input.keyboard!;
    const names = [...new Set([...Object.values(CONTROLS.p1).flat(), ...Object.values(CONTROLS.p2).flat(), "ESC", "P"])];
    this.keys = kb.addKeys(names.join(",")) as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on("keydown-ESC", onEsc);
    kb.on("keydown-P", onEsc);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
    if (scene.sys.game.device.input.touch) new Joystick(scene, this.touch, p1Def);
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
}

/**
 * Telefon boshqaruvi: chap tomonda "suzuvchi" joystik (barmoq qo'yilgan joyda paydo bo'ladi),
 * o'ngda sakrash tugmasi. Ikkalasi ham 1-o'yinchining rangida, tutqichda uning yuzi.
 */
class Joystick {
  private readonly R = 78;
  private readonly home = { x: 170, y: 560 };
  private base: Phaser.GameObjects.Container;
  private knob: Phaser.GameObjects.Container;
  private jumpBtn: Phaser.GameObjects.Container;
  private stickId: number | null = null;
  private jumpId: number | null = null;
  private center = { ...this.home };

  constructor(private scene: Phaser.Scene, private out: InputState, def: CharacterDef) {
    scene.input.addPointer(3);
    const tint = def.tint;
    const dark = Phaser.Display.Color.ValueToColor(tint).darken(35).color;

    const ring = scene.add.circle(0, 0, this.R, 0x0b0620, 0.35).setStrokeStyle(6, tint, 0.9);
    const inner = scene.add.circle(0, 0, this.R - 18, tint, 0.12);
    const arrows = scene.add
      .text(0, 0, "◀            ▶", { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff" })
      .setOrigin(0.5)
      .setAlpha(0.55);
    this.base = scene.add.container(this.home.x, this.home.y, [ring, inner, arrows]);

    const shadow = scene.add.circle(0, 6, 42, 0x000000, 0.3);
    const ball = scene.add.circle(0, 0, 42, tint).setStrokeStyle(5, 0xffffff);
    const shine = scene.add.circle(-12, -14, 12, 0xffffff, 0.35);
    const m = RIG_METRICS[def.id].body;
    const face = scene.add.image(0, 2, `${def.id}-body`).setOrigin(m.cx / m.w, m.cy / m.h).setScale(30 / m.r);
    this.knob = scene.add.container(this.home.x, this.home.y, [shadow, ball, face, shine]);

    const jx = 1150, jy = 575;
    const jShadow = scene.add.circle(0, 7, 64, dark, 0.9);
    const jBall = scene.add.circle(0, 0, 64, tint, 0.95).setStrokeStyle(6, 0xffffff);
    const jShine = scene.add.ellipse(-16, -26, 48, 22, 0xffffff, 0.3);
    const jIcon = scene.add.text(0, -4, "▲", { fontFamily: FONT, fontSize: "46px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    const jLabel = scene.add.text(0, 34, "SAKRASH", { fontFamily: FONT, fontSize: "12px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    this.jumpBtn = scene.add.container(jx, jy, [jShadow, jBall, jShine, jIcon, jLabel]);

    for (const o of [this.base, this.knob, this.jumpBtn]) {
      o.setScrollFactor(0, 0, true).setDepth(120);
    }
    this.idle();

    scene.input.on("pointerdown", this.down, this);
    scene.input.on("pointermove", this.move, this);
    scene.input.on("pointerup", this.up, this);
    scene.input.on("pointerupoutside", this.up, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off("pointerdown", this.down, this);
      scene.input.off("pointermove", this.move, this);
      scene.input.off("pointerup", this.up, this);
      scene.input.off("pointerupoutside", this.up, this);
    });
  }

  /** Pauza yoki natijalar oynasi ochiq bo'lsa boshqaruv ishlamaydi. */
  private blocked() {
    return !!this.scene.data?.get("uiOpen");
  }

  private down(p: Phaser.Input.Pointer) {
    if (this.blocked()) return;
    const inJump = Phaser.Math.Distance.Between(p.x, p.y, this.jumpBtn.x, this.jumpBtn.y) < 90;
    if (inJump && this.jumpId === null) {
      this.jumpId = p.id;
      this.out.jump = true;
      this.jumpBtn.setScale(0.9);
      return;
    }
    // chap yarmi (yuqoridagi HUD'dan pastda) — joystik
    if (this.stickId === null && p.x < 640 && p.y > 130) {
      this.stickId = p.id;
      this.center = { x: Phaser.Math.Clamp(p.x, this.R + 10, 600), y: Phaser.Math.Clamp(p.y, 200, 720 - this.R - 10) };
      this.base.setPosition(this.center.x, this.center.y).setAlpha(1);
      this.knob.setPosition(this.center.x, this.center.y).setAlpha(1);
      this.move(p);
    }
  }

  private move(p: Phaser.Input.Pointer) {
    if (p.id !== this.stickId) return;
    const dx = p.x - this.center.x, dy = p.y - this.center.y;
    const len = Math.hypot(dx, dy);
    const k = len > this.R ? this.R / len : 1;
    this.knob.setPosition(this.center.x + dx * k, this.center.y + dy * k);
    const nx = (dx * k) / this.R, ny = (dy * k) / this.R;
    this.out.left = nx < -0.28;
    this.out.right = nx > 0.28;
    // tutqichni yuqoriga tortish ham sakratadi
    this.stickJump = ny < -0.6;
    this.syncJump();
  }

  private stickJump = false;
  private syncJump() {
    this.out.jump = this.jumpId !== null || this.stickJump;
  }

  private up(p: Phaser.Input.Pointer) {
    if (p.id === this.jumpId) {
      this.jumpId = null;
      this.jumpBtn.setScale(1);
      this.syncJump();
    }
    if (p.id === this.stickId) {
      this.stickId = null;
      this.out.left = this.out.right = false;
      this.stickJump = false;
      this.syncJump();
      this.idle();
    }
  }

  private idle() {
    this.center = { ...this.home };
    this.base.setPosition(this.home.x, this.home.y).setAlpha(0.6);
    this.knob.setPosition(this.home.x, this.home.y).setAlpha(0.75);
  }
}

/** Pauza tugmasi (yuqorida). Telefon va sichqoncha uchun. */
export function pauseButton(scene: Phaser.Scene, x: number, y: number, onClick: () => void) {
  const bg = scene.add.circle(0, 0, 24, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff);
  const bars = scene.add.graphics();
  bars.fillStyle(0xffffff).fillRoundedRect(-9, -10, 6, 20, 2).fillRoundedRect(3, -10, 6, 20, 2);
  const c = scene.add.container(x, y, [bg, bars]).setDepth(150);
  pinToScreen(c);
  bg.setInteractive({ useHandCursor: true }).on("pointerup", onClick);
  return c;
}

/** Pauza oynasi: davom etish, qayta boshlash, menyu. */
export function showPause(scene: Phaser.Scene, h: { resume: () => void; restart: () => void; menu: () => void }) {
  const ov = scene.add.container(0, 0).setDepth(320);
  ov.add(scene.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.65).setOrigin(0).setInteractive());
  ov.add(scene.add.rectangle(640, 350, 460, 420, 0x1a1033, 0.97).setStrokeStyle(5, 0x9b5cff));
  ov.add(scene.add.text(640, 200, "PAUZA", { fontFamily: FONT, fontSize: "52px", fontStyle: "900", color: "#ffffff", stroke: "#3d2280", strokeThickness: 8 }).setOrigin(0.5));
  ov.add(button(scene, 640, 300, "DAVOM ETISH", h.resume, { w: 320, hint: "Esc / P" }));
  ov.add(button(scene, 640, 390, "QAYTA BOSHLASH", h.restart, { w: 320, color: 0x1769ff }));
  ov.add(button(scene, 640, 480, "MENYU", h.menu, { w: 320, color: 0x5a33a8 }));
  pinToScreen(ov);
  return ov;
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
  ov.addAt(scene.add.rectangle(0, 0, 1280, 720, 0, 0.001).setOrigin(0).setInteractive(), 0);
  pinToScreen(ov);
  scene.data.set("uiOpen", true);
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
