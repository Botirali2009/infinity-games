import type * as Phaser from "phaser";
import type { CharacterId } from "../config/characters";
import type { Difficulty } from "./match";

/**
 * Botlar tezligi qiyinlikka qarab: oson — sezilarli sekin, o'rta — biroz sekin, qiyin — odam bilan teng.
 * Runner va TopDownPlayer o'zini shu ro'yxatga yozadi; o'yin START bo'lganda botlarga qo'llanadi.
 */
const SPEED: Record<Difficulty, number> = { easy: 0.78, medium: 0.9, hard: 1 };

interface Actor {
  def: { id: CharacterId };
  zone: Phaser.GameObjects.Zone;
  speedMul: number;
}
const actors = new WeakMap<Phaser.Scene, Set<Actor>>();

export function registerActor(scene: Phaser.Scene, a: Actor) {
  let set = actors.get(scene);
  if (!set) actors.set(scene, (set = new Set()));
  set.add(a);
}

export function applyBotHandicap(scene: Phaser.Scene, difficulty: Difficulty | undefined, humans: CharacterId[]) {
  const set = actors.get(scene);
  if (!set) return;
  const k = SPEED[difficulty ?? "medium"];
  for (const a of [...set]) {
    if (!a.zone.scene) {
      set.delete(a); // eski o'yindan qolgan
      continue;
    }
    a.speedMul = humans.includes(a.def.id) ? 1 : k;
  }
}
