import * as Phaser from "phaser";
import { getMiniGame, MINI_GAMES, type MiniGameId } from "../config/minigames";
import { SCENE_OF } from "../core/match";
import { startTour } from "../core/quick";
import { music, sfx } from "../core/sfx";
import { CUP_NAMES, pickRandom } from "../core/tournament";
import { TANK_MODES, TANK_ZONES, type TankMode } from "../minigames/tank-battle/maps";
import { drawTankMinimap } from "../minigames/tank-battle/minimap";
import { FONT } from "../ui/button";
import { backdrop } from "./MenuScene";

const RW = 290;
const RH = 190;
const MODES: TankMode[] = ["classic", "knockout", "ctf"];

/**
 * Slot-mashina: tasodifiy va tank kuboklari uchun 3 ta o'yin aylanib tanlanadi, keyin turnir darhol boshlanadi.
 * Tank kubogida har g'altakda xaritaning kichik ko'rinishi va rejim.
 */
export class TourSpinScene extends Phaser.Scene {
  private count = 1;
  private bots = true;
  private cup: "random" | "tank" = "random";

  constructor() {
    super("TourSpin");
  }

  init(data: { count?: number; bots?: boolean; cup?: "random" | "tank" } = {}) {
    this.count = data.count ?? 1;
    this.bots = data.bots ?? true;
    this.cup = data.cup ?? "random";
  }

  create() {
    music.play("menu");
    backdrop(this);
    const cupImg = this.add.image(640, 92, `ui-cup-${this.cup}`);
    cupImg.setScale(140 / cupImg.height);
    this.tweens.add({ targets: cupImg, y: 84, duration: 900, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.add.text(640, 186, CUP_NAMES[this.cup], { fontFamily: FONT, fontSize: "36px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 9 }).setOrigin(0.5);

    // mashina tanasi
    const cx = 610, cy = 420, W = 1000, H = 330;
    const body = this.add.graphics();
    body.fillStyle(0x000000, 0.4).fillRoundedRect(cx - W / 2 + 8, cy - H / 2 + 12, W, H, 30);
    body.fillStyle(0x7a4a00).fillRoundedRect(cx - W / 2, cy - H / 2 + 8, W, H, 30);
    body.fillStyle(0xffc93c).fillRoundedRect(cx - W / 2, cy - H / 2, W, H, 30);
    body.fillStyle(0xfff1b8, 0.5).fillRoundedRect(cx - W / 2 + 16, cy - H / 2 + 8, W - 32, 18, 9);
    body.fillStyle(0x1a1033).fillRoundedRect(cx - W / 2 + 26, cy - H / 2 + 44, W - 52, H - 88, 18);
    body.lineStyle(6, 0x1a1033).strokeRoundedRect(cx - W / 2, cy - H / 2, W, H + 8, 30);
    // chiroqlar
    const lights: Phaser.GameObjects.Arc[] = [];
    for (let i = 0; i < 22; i++) {
      const x = cx - W / 2 + 40 + i * ((W - 80) / 21);
      lights.push(this.add.circle(x, cy - H / 2 + 24, 7, 0xffffff), this.add.circle(x, cy + H / 2 - 16, 7, 0xffffff));
    }
    let blink = 0;
    this.time.addEvent({ delay: 140, loop: true, callback: () => {
        lights.forEach((l, i) => l.setFillStyle((i >> 1) % 2 === blink % 2 ? 0xff4d5e : 0xfff2a8));
        blink++;
      },
    });
    // dastak
    const lever = this.add.container(cx + W / 2 + 40, cy);
    const lg = this.add.graphics();
    lg.fillStyle(0x7a4a00).fillRoundedRect(-14, -20, 28, 60, 8);
    lg.fillStyle(0xc0c0d0).fillRect(-5, -120, 10, 110);
    const knob = this.add.circle(0, -126, 20, 0xf04452).setStrokeStyle(4, 0x1a1033);
    lever.add([lg, knob]);
    this.tweens.add({ targets: lever, scaleY: -0.6, duration: 260, yoyo: true, ease: "Quad.in" });

    // natija: o'yinlar (tankda — xarita va rejim)
    const games: MiniGameId[] = this.cup === "tank" ? ["tank-battle", "tank-battle", "tank-battle"] : pickRandom(3, this.count);
    const maps = Phaser.Utils.Array.Shuffle(TANK_ZONES.map((_, i) => i)).slice(0, 3);
    const modes = [0, 1, 2].map(() => Phaser.Utils.Array.GetRandom(MODES));
    const pool = MINI_GAMES.filter((g) => g.status === "ready" && SCENE_OF[g.id] && g.players.max >= this.count).map((g) => g.id);

    games.forEach((id, i) => {
      const x = cx + (i - 1) * (RW + 26), y = cy;
      const frame = this.add.rectangle(x, y, RW + 8, RH + 8, 0x0b0620).setStrokeStyle(5, 0x5a33a8);
      const img = this.add.image(x, y, `thumb-${id}`).setDisplaySize(RW, RH);
      const map = this.add.graphics();
      const label = this.add.text(x, y + RH / 2 - 16, "", { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: "#ffffff", backgroundColor: "#0b0620cc", padding: { x: 8, y: 3 } }).setOrigin(0.5);
      const ic = this.add.image(x - RW / 2 + 26, y - RH / 2 + 26, "ic-flag").setDisplaySize(34, 34).setVisible(false);
      const showTank = (m: number, mode: TankMode) => {
        img.setVisible(false);
        map.clear();
        drawTankMinimap(map, TANK_ZONES[m], x - 130, y - 82, 13, mode === "ctf");
        label.setText(`${TANK_ZONES[m].name} · ${TANK_MODES.find((t) => t.id === mode)!.name}`);
        ic.setTexture(mode === "ctf" ? "ic-flag" : mode === "classic" ? "ic-down" : "a-coin").setVisible(mode !== "knockout");
      };
      const showGame = (g: MiniGameId) => {
        img.setTexture(`thumb-${g}`).setDisplaySize(RW, RH);
        label.setText(getMiniGame(g).title);
      };
      // aylanish: tez almashadi, sekinlashib to'xtaydi
      const stopAt = 1300 + i * 750;
      let t = 0, delay = 60;
      const tick = () => {
        t += delay;
        if (t < stopAt) {
          if (this.cup === "tank") showTank(Phaser.Math.Between(0, TANK_ZONES.length - 1), Phaser.Utils.Array.GetRandom(MODES));
          else showGame(Phaser.Utils.Array.GetRandom(pool));
          sfx.tick();
          // g'altak aylanayotgandek: pastdan yuqoriga siljish
          [img, map].forEach((o) => {
            o.y = o === img ? y + 30 : 30;
            this.tweens.add({ targets: o, y: o === img ? y : 0, duration: Math.min(delay, 160) * 0.9 });
          });
          if (stopAt - t < 600) delay = Math.min(260, delay * 1.35);
          this.time.delayedCall(delay, tick);
          return;
        }
        if (this.cup === "tank") showTank(maps[i], modes[i]);
        else showGame(id);
        img.y = y;
        map.y = 0;
        sfx.pop();
        frame.setStrokeStyle(6, 0xffc93c);
        this.tweens.add({ targets: [frame], scale: 1.06, duration: 120, yoyo: true });
      };
      this.time.delayedCall(250, tick);
    });

    // hammasi to'xtagach turnir boshlanadi
    this.time.delayedCall(1300 + 2 * 750 + 1500, () =>
      startTour(this, {
        count: this.count,
        bots: this.bots,
        cup: this.cup,
        size: 3,
        games,
        opts: this.cup === "tank" ? games.map((_, i) => ({ map: maps[i], tankMode: modes[i] })) : undefined,
      }),
    );
  }
}
