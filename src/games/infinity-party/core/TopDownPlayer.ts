import { attachHat } from "./cosmetics";
import * as Phaser from "phaser";
import { sfx } from "./sfx";
import { registerActor } from "./handicap";
import type { CharacterDef } from "../config/characters";
import { TD_RIG } from "../config/td-rig.generated";
import { FONT } from "../ui/button";

/**
 * Tepadan ko'rinadigan personaj: shar tana, 2 qo'lqop, 2 krossovka (public/party/td/char_<id>/).
 * Rasmlar yuqoriga qaragan, shuning uchun konteyner harakat yo'nalishiga buriladi.
 * Yurish animatsiyasi protsedural: oyoqlar oldinga-orqaga, qo'llar teskari tebranadi.
 */
export class TopDownPlayer {
  readonly zone: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.Body;
  readonly rig: Phaser.GameObjects.Container;
  readonly label: Phaser.GameObjects.Text;
  readonly def: CharacterDef;

  speed = 230;
  /** botlar uchun qiyinlik bo'yicha tezlik (core/handicap.ts) */
  speedMul = 1;
  facing = -Math.PI / 2;
  stunUntil = 0;
  frozen = true;
  /** qo'lida narsa ko'tarib turibdi: qo'llar oldinga cho'zilgan */
  holding = false;

  private torso: Phaser.GameObjects.Image;
  private gloveL: Phaser.GameObjects.Image;
  private gloveR: Phaser.GameObjects.Image;
  private shoeL: Phaser.GameObjects.Image;
  private shoeR: Phaser.GameObjects.Image;
  private phase = 0;
  private bodyScale = 1;

  static readonly RADIUS = 24;

  constructor(scene: Phaser.Scene, def: CharacterDef, x: number, y: number, tag: string, size = 58) {
    this.def = def;
    const R = TopDownPlayer.RADIUS;
    this.zone = scene.add.zone(x, y, R * 2, R * 2);
    scene.physics.add.existing(this.zone);
    this.body = this.zone.body as Phaser.Physics.Arcade.Body;
    registerActor(scene, this);
    this.body.setCircle(R);
    this.body.setCollideWorldBounds(true);
    this.body.setDamping(true).setDrag(0.0005, 0.0005);
    this.body.setMaxVelocity(600, 600);

    const k = `td-${def.id}`;
    // shar o'lchami bo'yicha: quloqchin yoki kepka personajni kichraytirib yubormaydi
    const m = TD_RIG[def.id];
    this.bodyScale = size / 2 / m.r;
    const gTex = scene.textures.get(`${k}-glove`).getSourceImage() as HTMLImageElement;
    const sTex = scene.textures.get(`${k}-shoe`).getSourceImage() as HTMLImageElement;
    const gs = (size * 0.42) / gTex.width;
    const ss = (size * 0.32) / sTex.width;

    this.shoeL = scene.add.image(-size * 0.2, 0, `${k}-shoe`).setScale(ss);
    this.shoeR = scene.add.image(size * 0.2, 0, `${k}-shoe`).setScale(ss);
    this.gloveL = scene.add.image(-size * 0.55, 0, `${k}-glove`).setScale(gs).setFlipX(true);
    this.gloveR = scene.add.image(size * 0.55, 0, `${k}-glove`).setScale(gs);
    this.torso = scene.add.image(0, 0, `${k}-body`).setOrigin(m.cx / m.w, m.cy / m.h).setScale(this.bodyScale);
    this.rig = scene.add.container(x, y, [this.shoeL, this.shoeR, this.torso, this.gloveL, this.gloveR]).setDepth(20);
    this.rig.setData("size", size);
    attachHat(scene, this.rig, def.id, size, 0, 0, true);

    this.label = scene.add
      .text(x, y, tag, { fontFamily: FONT, fontSize: "14px", fontStyle: "900", color: "#ffffff", stroke: def.color, strokeThickness: 5 })
      .setOrigin(0.5, 1)
      .setDepth(40);
  }

  get x() {
    return this.body.center.x;
  }
  get y() {
    return this.body.center.y;
  }

  /** Har kadrda: yo'nalish (−1..1) → tezlik, burilish va animatsiya. */
  update(time: number, dt: number, dir: { x: number; y: number }, speedMul = 1) {
    const stunned = time < this.stunUntil;
    const b = this.body;
    if (!this.frozen && !stunned) {
      const tx = dir.x * this.speed * speedMul * this.speedMul;
      const ty = dir.y * this.speed * speedMul * this.speedMul;
      // tez, lekin silliq tezlanish
      const k = Math.min(1, dt * 12);
      b.setVelocity(b.velocity.x + (tx - b.velocity.x) * k, b.velocity.y + (ty - b.velocity.y) * k);
    } else if (!stunned) {
      b.setVelocity(b.velocity.x * 0.8, b.velocity.y * 0.8);
    }

    const v = Math.hypot(b.velocity.x, b.velocity.y);
    if (v > 25 && !stunned) {
      const target = Math.atan2(b.velocity.y, b.velocity.x);
      this.facing = Phaser.Math.Angle.RotateTo(this.facing, target, dt * 14);
    }
    this.animate(time, dt, v, stunned);
  }

  private animate(time: number, dt: number, v: number, stunned: boolean) {
    const size = this.rig.getData("size") as number;
    const moving = v > 25;
    this.phase += dt * (moving ? 6 + v / 30 : 2);
    const s = Math.sin(this.phase);
    const step = moving ? s * size * 0.2 : 0;
    // mahalliy koordinatalar: -y = oldinga
    this.shoeL.setPosition(-size * 0.2, size * 0.36 - step);
    this.shoeR.setPosition(size * 0.2, size * 0.36 + step);
    if (this.holding) {
      this.gloveL.setPosition(-size * 0.32, -size * 0.58 + step * 0.15);
      this.gloveR.setPosition(size * 0.32, -size * 0.58 - step * 0.15);
    } else {
      this.gloveL.setPosition(-size * 0.55, -size * 0.02 + step * 0.7);
      this.gloveR.setPosition(size * 0.55, -size * 0.02 - step * 0.7);
    }
    const breathe = moving ? Math.abs(s) * 0.04 : Math.sin(time / 300) * 0.015;
    this.torso.setScale(this.bodyScale * (1 + breathe));

    let rot = this.facing + Math.PI / 2;
    if (stunned) rot += time / 60;
    this.rig.setPosition(this.x, this.y).setRotation(rot);
    this.rig.setAlpha(stunned && Math.floor(time / 80) % 2 ? 0.6 : 1);
    this.label.setPosition(this.x, this.y - size * 0.62);
  }

  stun(time: number, ms: number, fromX: number, fromY: number, force = 380) {
    sfx.hit();
    this.stunUntil = time + ms;
    const a = Math.atan2(this.y - fromY, this.x - fromX);
    this.body.setVelocity(Math.cos(a) * force, Math.sin(a) * force);
  }

  destroy() {
    this.rig.destroy();
    this.label.destroy();
    this.zone.destroy();
  }
}
