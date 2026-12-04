import * as Phaser from "phaser";
import { music } from "../core/sfx";
import { getCharacter } from "../config/characters";
import { backdrop } from "../scenes/MenuScene";
import { button, FONT } from "../ui/button";
import { StripeBar } from "../ui/stripebar";
import { onlineSession } from "./session";
import { launchHost } from "./start";
import { hostSync } from "./sync";

const SKIP_AFTER = 12_000;
const AUTO_START = 60_000;

/**
 * Host: o'yin boshlanishidan oldin hamma mehmon assetlarni yuklab bo'lishini kutadi.
 * Har o'yinchining yuklanish foizi ko'rinadi (mehmonlar ham shu ekranni ko'radi).
 * Kimdir juda sekin bo'lsa, 12 soniyadan keyin "Kutmasdan boshlash" chiqadi; 60 soniyada o'zi boshlanadi.
 */
export class OnlineWaitScene extends Phaser.Scene {
  private rows: { id: string; bar: StripeBar; state: Phaser.GameObjects.Text }[] = [];
  private t0 = 0;
  private done = false;
  private skip?: Phaser.GameObjects.Container;

  constructor() {
    super("OnlineWait");
  }

  create() {
    music.play("menu");
    const s = onlineSession.get();
    if (!s) return;
    this.rows = [];
    this.done = false;
    this.skip = undefined;
    this.t0 = this.time.now;
    backdrop(this);
    this.add.text(640, 92, "O'YINCHILAR YUKLANMOQDA", { fontFamily: FONT, fontSize: "40px", fontStyle: "900", color: "#ffc93c", stroke: "#1a1033", strokeThickness: 10 }).setOrigin(0.5);
    this.add.text(640, 140, "Hamma tayyor bo'lishi bilan o'yin boshlanadi", { fontFamily: FONT, fontSize: "18px", fontStyle: "700", color: "#d8d4ff" }).setOrigin(0.5);

    const ids = Object.entries(s.slotOf).sort((a, b) => a[1] - b[1]);
    const n = ids.length;
    const cw = 260;
    ids.forEach(([id, slot], i) => {
      const x = 640 + (i - (n - 1) / 2) * (cw + 24);
      const def = getCharacter(s.humans[slot - 1]);
      const card = this.add.rectangle(x, 380, cw, 330, 0x1a1033, 0.9).setStrokeStyle(4, def.tint);
      void card;
      const img = this.add.image(x, 330, `lobby-${def.id}`);
      img.setScale(Math.min(200 / img.width, 200 / img.height));
      this.tweens.add({ targets: img, y: 320, duration: 900 + i * 120, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.add.text(x, 456, (s.names[slot - 1] || def.name).slice(0, 12).toUpperCase(), { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: def.color }).setOrigin(0.5);
      const bar = new StripeBar(this, x, 498, cw - 50, 20, 0x2ecc40);
      const state = this.add.text(x, 528, "", { fontFamily: FONT, fontSize: "15px", fontStyle: "800", color: "#b9b3e6" }).setOrigin(0.5);
      if (slot === 1) bar.setValue(1, true);
      this.rows.push({ id: slot === 1 ? "" : id, bar, state });
    });
  }

  update() {
    if (this.done || !this.rows.length) return;
    let all = true;
    for (const r of this.rows) {
      const p = r.id ? (hostSync?.loads.get(r.id) ?? 0) : 100;
      if (p < 0) {
        r.bar.setValue(0).setColor(0x6b6680);
        r.state.setText("Chiqib ketdi").setColor("#ff8a8a");
        continue;
      }
      r.bar.setValue(p / 100);
      r.state.setText(p >= 100 ? "Tayyor" : `${p}%`).setColor(p >= 100 ? "#7dff9a" : "#b9b3e6");
      if (p < 100) all = false;
    }
    const waited = this.time.now - this.t0;
    if (all && waited > 600) return this.go();
    if (waited > AUTO_START) return this.go();
    if (!this.skip && waited > SKIP_AFTER) this.skip = button(this, 640, 640, "KUTMASDAN BOSHLASH", () => this.go(), { w: 360, color: 0x1769ff });
  }

  private go() {
    if (this.done) return;
    this.done = true;
    this.time.delayedCall(300, () => launchHost(this));
  }
}
