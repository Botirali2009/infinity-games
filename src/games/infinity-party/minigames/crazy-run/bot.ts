import type { InputState, Runner } from "../../core/Runner";

/** Trassa haqidagi bot uchun kerakli savollar (sahna javob beradi). */
export interface Surface { left: number; right: number; top: number; moving: boolean }
export interface BotWorld {
  surfaces(): Surface[];
  spikes: { x: number; w: number; y: number }[];
  hammerHeads(): { x: number; y: number; vx: number }[];
}

const MAX_GAP = 200;
const MAX_RISE = 150;

/**
 * Oddiy, lekin halol bot: odam bilan bir xil fizika va bir xil tugmalar.
 * Xatolar: reaksiya kechikishi va ba'zan erta/kech sakrash (skill bilan boshqariladi).
 */
export class Bot {
  private jumpHoldUntil = 0;
  private nextThink = 0;
  private plan: InputState = { left: false, right: true, jump: false };
  private edgeOffset = 0;

  constructor(private runner: Runner, private world: BotWorld, private skill: number) {
    this.rollEdge();
  }

  private rollEdge() {
    // skill 1 → deyarli doim chetidan sakraydi; past skill → ba'zan erta sakraydi
    this.edgeOffset = 8 + Math.random() * (1 - this.skill) * 70;
  }

  think(time: number): InputState {
    const r = this.runner;
    if (time < this.nextThink) return { ...this.plan, jump: time < this.jumpHoldUntil };
    this.nextThink = time + 40 + (1 - this.skill) * 90 * Math.random();

    const x = r.body.center.x;
    const front = r.body.right;
    const feet = r.feetY;
    const surfaces = this.world.surfaces();
    const under =
      surfaces.find((s) => x >= s.left && x <= s.right && Math.abs(s.top - feet) < 14) ??
      surfaces.find((s) => x >= s.left - 24 && x <= s.right + 24 && Math.abs(s.top - feet) < 14);

    let right = true;
    let jump = false;

    if (r.grounded && under) {
      const edgeDist = under.right - front;
      // keyingi sirt
      const next = surfaces
        .filter((s) => s !== under && s.right > under.right + 1 && s.left >= under.right - 4)
        .sort((a, b) => a.left - b.left)[0];

      if (next && next.left <= under.right + 2 && next.top < feet - 4) {
        // oldinda zina (devor)
        if (next.left - front < 40) jump = true;
      } else if (edgeDist < this.edgeOffset + 10) {
        if (next) {
          const gap = next.left - under.right;
          const rise = feet - next.top;
          if (gap <= MAX_GAP && rise <= MAX_RISE) {
            jump = gap > 6 || rise > 6;
            if (!jump) right = true;
          } else {
            // yetib bo'lmaydi: harakatlanuvchi platformani kutamiz
            right = false;
          }
        } else {
          right = false;
        }
        if (jump) this.rollEdge();
      }

      // tikanlar
      for (const sp of this.world.spikes) {
        const d = sp.x - front;
        if (Math.abs(sp.y - feet) < 14 && d > 0 && d < 46 + this.skill * 20) jump = true;
      }
      // bolg'a: boshi pastda va yaqin bo'lsa kutish
      for (const h of this.world.hammerHeads()) {
        const d = h.x - front;
        const low = h.y > feet - 110 && h.y < feet + 10;
        if (low && d > -10 && d < 120 && Math.random() < this.skill) right = false;
      }
    }

    if (r.body.blocked.right && r.grounded) jump = true;

    this.plan = { left: false, right, jump: false };
    if (jump) this.jumpHoldUntil = time + 220;
    return { ...this.plan, jump: jump || time < this.jumpHoldUntil };
  }
}
