import * as Phaser from "phaser";
import { getMiniGame, MINI_GAMES, type MiniGameId } from "../config/minigames";
import { SCENE_OF } from "../core/match";
import { startTour } from "../core/quick";
import { music, sfx } from "../core/sfx";
import { CUP_NAMES, pickRandom } from "../core/tournament";
import { TANK_MODES, TANK_ZONES, type TankMode } from "../minigames/tank-battle/maps";
import { drawTankMinimap } from "../minigames/tank-battle/minimap";
import { sceneBackdrop } from "../ui/kit";
import { keepTourNavClear, tourCard, tourText } from "../ui/tourUi";

const RW = 274;
const RH = 152;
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
    keepTourNavClear(this, "spin");
    sceneBackdrop(this, "dark");
    const cupImg = this.add.image(640, 65, `ui-cup-${this.cup}`);
    cupImg.setScale(80 / cupImg.height);
    tourText(this, 640, 124, CUP_NAMES[this.cup], 32, "#ffffff", "italic 900");
    tourText(this, 640, 154, "3 ta o‘yin aniqlanmoqda", 15, "#bcbdd4");

    // natija: o'yinlar (tankda — xarita va rejim)
    const games: MiniGameId[] = this.cup === "tank" ? ["tank-battle", "tank-battle", "tank-battle"] : pickRandom(3, this.count);
    const maps = Phaser.Utils.Array.Shuffle(TANK_ZONES.map((_, i) => i)).slice(0, 3);
    const modes = [0, 1, 2].map(() => Phaser.Utils.Array.GetRandom(MODES));
    const pool = MINI_GAMES.filter((g) => g.status === "ready" && SCENE_OF[g.id] && g.players.max >= this.count).map((g) => g.id);

    games.forEach((id, i) => {
      const x = 640 + (i - 1) * 336, y = 391;
      tourCard(this, x, y, 306, 334, 0x0c0a23, .5);
      const frame = this.add.graphics({ x, y }).setDepth(3);
      tourText(this, x, 202, `${i + 1}-O‘YIN`, 13, "#bcbdd4").setLetterSpacing(1.5);
      const img = this.add.image(x, y, `thumb-${id}`).setDisplaySize(RW, RH);
      const map = this.add.graphics();
      const shade = this.add.graphics({ x, y });
      shade.fillStyle(0x9998b3, .11).fillRoundedRect(-137, -159, 274, 25, 12).fillRoundedRect(-137, 134, 274, 25, 12);
      const label = tourText(this, x, 589, "Aylanmoqda…", 16, "#bcbdd4");
      const ic = this.add.image(x - RW / 2 + 18, y - RH / 2 + 18, "ic-flag").setDisplaySize(24, 24).setVisible(false);
      const showTank = (m: number, mode: TankMode, stopped = false) => {
        img.setVisible(false);
        map.clear();
        drawTankMinimap(map, TANK_ZONES[m], x - 130, y - 72, 13, mode === "ctf");
        if (stopped) label.setText(`${TANK_ZONES[m].name} · ${TANK_MODES.find((t) => t.id === mode)!.name}`);
        ic.setTexture(mode === "ctf" ? "ic-flag" : mode === "classic" ? "ic-down" : "a-coin").setVisible(mode !== "knockout");
      };
      const showGame = (g: MiniGameId) => img.setTexture(`thumb-${g}`).setDisplaySize(RW, RH);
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
        if (this.cup === "tank") showTank(maps[i], modes[i], true);
        else {
          showGame(id);
          label.setText(getMiniGame(id).title);
        }
        label.setColor("#ffffff").setFontSize(this.cup === "tank" ? 18 : 24).setFontStyle("italic 900");
        img.y = y;
        map.y = 0;
        sfx.pop();
        label.setScale(Math.min(1, 305 / label.width));
        frame.setName("stopped-reel");
        frame.lineStyle(10, 0xffd23f, .22).strokeRoundedRect(-153, -167, 306, 334, 25);
        frame.lineStyle(3, 0xffd23f).strokeRoundedRect(-153, -167, 306, 334, 25);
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
