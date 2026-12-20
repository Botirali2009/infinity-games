import { attachHat } from "./cosmetics";
import * as Phaser from "phaser";
import { sfx } from "./sfx";
import { registerActor } from "./handicap";
import type { AnimationId } from "../config/animations";
import type { CharacterDef } from "../config/characters";
import { RIG_METRICS } from "../config/rig.generated";

export interface InputState {
  left: boolean;
  right: boolean;
  jump: boolean;
}

/** Fizika sozlamalari: sakrash balandligi ≈ 190px, uchish masofasi ≈ 290px. */
export const RUN_SPEED = 320;
export const JUMP_VELOCITY = -840;
const ACCEL = 2600;
const AIR_ACCEL = 1700;
const DRAG = 2400;
const COYOTE_MS = 90;
const JUMP_BUFFER_MS = 110;

const R = 36; // shar radiusi o'yinda (px)
const GLOVE_W = 30;
const SHOE_W = 34;

/**
 * O'yinchi: ko'rinmas fizika jismi + qismlardan yig'ilgan rig (tana, 2 qo'lqop, 2 krossovka).
 * Animatsiyalar kadr emas, protsedural: 8 holat (idle, run, jump, fall, land, hit, win, lose).
 */
export class Runner {
  readonly zone: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.Body;
  readonly rig: Phaser.GameObjects.Container;
  readonly def: CharacterDef;
  readonly label: Phaser.GameObjects.Text;

  private torso: Phaser.GameObjects.Image;
  private gloveL: Phaser.GameObjects.Image;
  private gloveR: Phaser.GameObjects.Image;
  private shoeL: Phaser.GameObjects.Image;
  private hat?: Phaser.GameObjects.Image;
  private hatY = 0;
  private shoeR: Phaser.GameObjects.Image;

  state: AnimationId = "idle";
  facing = 1;
  finished = false;
  /** botlar uchun qiyinlik bo'yicha tezlik (core/handicap.ts) */
  speedMul = 1;
  finishTime: number | null = null;
  checkpoint = { x: 0, y: 0 };
  boostUntil = 0;
  stunUntil = 0;
  frozen = true;

  private bodyScale = 1;
  private launchUntil = 0;
  private phase = 0;
  private stateTime = 0;
  private lastGrounded = 0;
  private jumpPressedAt = -1000;
  private prevJump = false;
  private wasGrounded = true;

  constructor(scene: Phaser.Scene, def: CharacterDef, x: number, y: number, tag: string) {
    this.def = def;
    this.zone = scene.add.zone(x, y, 44, 82);
    scene.physics.add.existing(this.zone);
    this.body = this.zone.body as Phaser.Physics.Arcade.Body;
    registerActor(scene, this);
    this.body.setMaxVelocity(900, 1400);
    this.body.setCollideWorldBounds(false);

    const k = def.id;
    const m = RIG_METRICS[k];
    this.bodyScale = R / m.body.r;
    const gs = GLOVE_W / m.glove.w;
    const ss = SHOE_W / m.shoe.w;
    this.shoeL = scene.add.image(0, 0, `${k}-shoe`).setScale(ss).setFlipX(true);
    this.shoeR = scene.add.image(0, 0, `${k}-shoe`).setScale(ss);
    this.gloveL = scene.add.image(0, 0, `${k}-glove`).setScale(gs).setFlipX(true);
    // shar markazi rasm markazi emas (kepka/quloqchin) → origin shar markaziga
    this.torso = scene.add.image(0, 0, `${k}-body`).setOrigin(m.body.cx / m.body.w, m.body.cy / m.body.h).setScale(this.bodyScale);
    this.gloveR = scene.add.image(0, 0, `${k}-glove`).setScale(gs);
    // orqa qo'l tanadan oldin chiziladi, old qo'l keyin
    this.rig = scene.add.container(x, y, [this.gloveL, this.shoeL, this.shoeR, this.torso, this.gloveR]).setDepth(10);

    this.hat = attachHat(scene, this.rig, k, R * 2);
    this.hatY = this.hat?.y ?? 0;
    this.label = scene.add
      .text(x, y, tag, { fontFamily: "system-ui, sans-serif", fontSize: "15px", fontStyle: "900", color: "#ffffff", stroke: def.color, strokeThickness: 5 })
      .setOrigin(0.5, 1)
      .setDepth(11);
    this.checkpoint = { x, y };
  }

  get grounded() {
    return this.body.blocked.down || this.body.touching.down;
  }

  get feetY() {
    return this.body.bottom;
  }

  /** Har kadrda: kirish → harakat → animatsiya. */
  update(time: number, dt: number, input: InputState) {
    const b = this.body;
    const grounded = this.grounded;
    if (grounded) this.lastGrounded = time;

    const stunned = time < this.stunUntil;
    const controllable = !this.frozen && !stunned && !this.finished;

    const jumpEdge = input.jump && !this.prevJump;
    this.prevJump = input.jump;
    if (controllable && jumpEdge) this.jumpPressedAt = time;

    const boost = time < this.boostUntil ? 1.55 : 1;
    let dir = 0;
    if (controllable) dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir) this.facing = dir;

    const target = dir * RUN_SPEED * boost * this.speedMul;
    const accel = grounded ? ACCEL : AIR_ACCEL;
    if (dir) {
      b.setAccelerationX(Math.sign(target - b.velocity.x) * accel);
      if (Math.abs(target - b.velocity.x) < accel * dt) {
        b.setAccelerationX(0);
        b.setVelocityX(target);
      }
      b.setDragX(0);
    } else {
      b.setAccelerationX(0);
      b.setDragX(stunned ? 300 : DRAG);
    }

    const canJump = time - this.lastGrounded <= COYOTE_MS;
    if (controllable && time - this.jumpPressedAt <= JUMP_BUFFER_MS && canJump) {
      b.setVelocityY(JUMP_VELOCITY);
      sfx.jump();
      this.jumpPressedAt = -1000;
      this.lastGrounded = -1000;
    }
    // qisqa bosish = past sakrash
    if (!input.jump && b.velocity.y < -300 && !stunned && time > this.launchUntil) b.setVelocityY(b.velocity.y * 0.86);

    this.pickState(time, grounded);
    this.wasGrounded = grounded;
    this.animate(dt, time);
  }

  private setState(s: AnimationId) {
    if (this.state !== s) {
      this.state = s;
      this.stateTime = 0;
    }
  }

  private pickState(time: number, grounded: boolean) {
    if (this.state === "win" || this.state === "lose") return;
    if (time < this.stunUntil) return this.setState("hit");
    if (grounded && !this.wasGrounded && this.state === "fall") return this.setState("land");
    if (this.state === "land" && this.stateTime < 0.14) return;
    if (!grounded) return this.setState(this.body.velocity.y < 0 ? "jump" : "fall");
    this.setState(Math.abs(this.body.velocity.x) > 40 ? "run" : "idle");
  }

  /** Rig pozasi: koordinatalar oyoq ostidagi nuqtaga nisbatan. */
  private animate(dt: number, time: number) {
    this.stateTime += dt;
    const t = this.stateTime;
    const speed = Math.abs(this.body.velocity.x);
    this.phase += dt * (this.state === "run" ? 6 + speed / 34 : 3);
    const p = this.phase;

    let bodyY = -50, bodyRot = 0, sx = 1, sy = 1;
    let lx = -15, ly = -9, rx = 15, ry = -9; // krossovkalar
    let glx = -R + 4, gly = -46, grx = R - 2, gry = -44; // qo'lqoplar (tana chetida)
    let glr = 0, grr = 0;

    switch (this.state) {
      case "idle": {
        const br = Math.sin(time / 260);
        bodyY += br * 1.6;
        sy = 1 + br * 0.015;
        gly += br * 1.2;
        gry += br * 1.2;
        break;
      }
      case "run": {
        const s = Math.sin(p), c = Math.cos(p);
        lx = -4 + s * 17;
        rx = 4 - s * 17;
        ly = -9 - Math.max(0, c) * 9;
        ry = -9 - Math.max(0, -c) * 9;
        bodyY += -Math.abs(c) * 4;
        bodyRot = 0.12;
        glx = -R + 8 - s * 9;
        gly = -44 + c * 4;
        grx = R - 6 + s * 9;
        gry = -44 - c * 4;
        break;
      }
      case "jump":
        lx = -12; rx = 14; ly = -16; ry = -20;
        glx = -R; gly = -70; grx = R; gry = -74; glr = -0.5; grr = 0.5;
        sy = 1.05; sx = 0.96;
        break;
      case "fall": {
        const f = Math.sin(time / 60);
        lx = -14; rx = 14; ly = -6; ry = -8;
        glx = -R - 4; gly = -66 + f * 4; grx = R + 4; gry = -66 - f * 4; glr = -0.7; grr = 0.7;
        break;
      }
      case "land": {
        const k = 1 - Math.min(1, t / 0.14);
        sx = 1 + 0.1 * k; sy = 1 - 0.12 * k; bodyY += 5 * k;
        lx = -18; rx = 18;
        break;
      }
      case "hit": {
        bodyRot = Math.sin(t * 40) * 0.25 * Math.max(0, 1 - t / 0.5) - 0.2;
        glx = -R - 6; gly = -58; grx = R + 6; gry = -56; glr = -1; grr = 1;
        lx = -16; rx = 18; ly = -12; ry = -6;
        break;
      }
      case "win": {
        const hop = Math.abs(Math.sin(t * 6));
        bodyY -= hop * 22; ly -= hop * 22; ry -= hop * 22;
        glx = -R + 2; grx = R - 2;
        gly = -82 - hop * 22 + Math.sin(t * 12) * 4; gry = -82 - hop * 22 - Math.sin(t * 12) * 4;
        glr = -0.3; grr = 0.3;
        break;
      }
      case "lose":
        bodyY += 6; bodyRot = -0.08 + Math.sin(t * 2) * 0.03; sy = 0.95;
        glx = -R + 2; gly = -30; grx = R - 2; gry = -30;
        break;
    }

    this.torso.setPosition(0, bodyY).setRotation(bodyRot).setScale(this.bodyScale * sx, this.bodyScale * sy);
    this.shoeL.setPosition(lx, ly);
    this.shoeR.setPosition(rx, ry);
    const lift = bodyY + 50;
    this.gloveL.setPosition(glx, gly + lift).setRotation(glr);
    this.gloveR.setPosition(grx, gry + lift).setRotation(grr);

    const blink = this.state === "hit" && Math.floor(t * 16) % 2 === 0;
    this.torso.setAlpha(blink ? 0.55 : 1);
    this.hat?.setY(bodyY + this.hatY * sy).setRotation(bodyRot).setAlpha(this.torso.alpha);

    this.rig.setPosition(this.body.center.x, this.body.bottom);
    this.rig.scaleX = this.facing;
    this.label.setPosition(this.body.center.x, this.body.bottom - 104 + (this.state === "win" ? bodyY + 50 : 0));
  }

  hit(time: number, fromX: number) {
    sfx.hit();
    if (time < this.stunUntil || this.finished) return;
    this.stunUntil = time + 550;
    const dir = this.body.center.x < fromX ? -1 : 1;
    this.body.setVelocity(dir * 520, -520);
  }

  /** Batut yoki boshdan sakrash: past sakrash qoidasi bu zarbni kesmaydi. */
  launch(time: number, vy: number) {
    this.body.setVelocityY(vy);
    this.launchUntil = time + 400;
    this.lastGrounded = -1000;
  }

  respawn() {
    this.body.reset(this.checkpoint.x, this.checkpoint.y - 41);
    this.body.setVelocity(0, 0);
    this.stunUntil = 0;
    this.setState("idle");
  }

  finish(time: number, won: boolean) {
    this.finished = true;
    this.finishTime = time;
    this.body.setAccelerationX(0);
    this.body.setDragX(DRAG);
    this.setState(won ? "win" : "lose");
  }

  celebrate(won: boolean) {
    this.setState(won ? "win" : "lose");
  }

  destroy() {
    this.rig.destroy();
    this.label.destroy();
    this.zone.destroy();
  }
}
