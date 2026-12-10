import * as Phaser from "phaser";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { botSkill, headIcon } from "../../core/match";
import { FONT } from "../../ui/button";
import { CONTROLS, SLOT_KEYS } from "../../config/controls";

const START = 162, FINISH = 1090, GOAL = 86, ROUND = 30_000;
type Racer = {
  seat: Seat; distance: number; energy: number; held: boolean; nextTap: number;
  finishAt: number; taps: number; runner: Phaser.GameObjects.Container; lane: number;
};

export class SpeedTapScene extends MatchScene {
  private racers: Racer[] = [];
  private readout!: Phaser.GameObjects.Text;
  constructor() { super("SpeedTap"); }

  create() {
    this.add.image(640, 360, "new-speed-tap").setDisplaySize(1280, 720);
    this.add.rectangle(640, 370, 1080, 432, 0x251a32, .89).setStrokeStyle(3, 0xe19168);
    for (let i = 0; i < 4; i++) {
      const y = 208 + i * 108;
      this.add.rectangle(640, y, 1070, 104, i % 2 ? 0x842c44 : 0xa1374e);
      this.add.line(0, 0, 112, y + 52, 1168, y + 52, 0xffded2, .56).setOrigin(0);
    }
    this.add.rectangle(START, 370, 6, 426, 0xffe6c9);
    for (let i = 0; i < 36; i++) {
      this.add.rectangle(FINISH - 6, 160 + 12 * i, 12, 12, i % 2 ? 0x211933 : 0xfff1dd);
      this.add.rectangle(FINISH + 6, 160 + 12 * i, 12, 12, i % 2 ? 0xfff1dd : 0x211933);
    }
    this.racers = this.seats().map((seat) => {
      const lane = 208 + seat.index * 108;
      this.add.text(111, lane, String(seat.index + 1), { fontFamily: FONT, fontSize: "25px", color: "#fff9ed", fontStyle: "900" }).setOrigin(.5);
      const runner = headIcon(this, START, lane, seat.def.id, 23);
      runner.setDepth(10);
      this.add.text(1154, lane, seat.def.name, { fontFamily: FONT, fontSize: "14px", fontStyle: "900", color: "#fff9ed" }).setOrigin(.5);
      return { seat, distance: 0, energy: 0, held: false, nextTap: 0, finishAt: Infinity, taps: 0, runner, lane };
    });
    this.readout = this.add.text(640, 67, "SPEED TAP", { fontFamily: FONT, fontSize: "40px", fontStyle: "900", color: "#ffe0a0", stroke: "#292139", strokeThickness: 6 }).setOrigin(.5);
    this.add.text(640, 647, "Harakat tugmasini takror bosib tezlaning", { fontFamily: FONT, fontSize: "23px", fontStyle: "bold", color: "#fff2df", stroke: "#281834", strokeThickness: 5 }).setOrigin(.5);
    this.setupMatch({ x: 1215, y: 46 });
    const keyCodes = Phaser.Input.Keyboard.KeyCodes as Record<string, number>;
    this.input.keyboard?.on("keydown", (event: KeyboardEvent) => {
      if (event.repeat || !this.running || this.paused || this.ended) return;
      for (const racer of this.racers) {
        const slot = racer.seat.human;
        if (!slot || (this.cfg.online && slot > 1)) continue;
        const primary = CONTROLS[SLOT_KEYS[slot - 1]];
        const keys = [...primary.action, ...primary.jump];
        if (slot === 1 && (this.cfg.humans.length === 1 || this.cfg.online)) keys.push(...CONTROLS.p2.action, ...CONTROLS.p2.jump);
        if (!keys.some((key) => keyCodes[key] === event.keyCode)) continue;
        racer.taps++;
        racer.held = true;
      }
    });
  }

  update(_now: number, delta: number) {
    if (this.tick(delta) === null || this.ended) return;
    const time = this.elapsed();
    const dt = Math.min(delta, 50) / 1000;
    for (const racer of this.racers) {
      let taps = racer.taps;
      racer.taps = 0;
      if (racer.seat.human) {
        const input = this.input2.vec(racer.seat.human);
        const press = input.action || this.input2.read(racer.seat.human).jump;
        if (press && !racer.held) taps++;
        racer.held = press;
      } else if (this.running && time >= racer.nextTap) {
        racer.nextTap = time + 380 - 165 * botSkill(this.cfg, racer.seat.index) + Phaser.Math.Between(-46, 46);
        taps++;
      }
      if (!this.running || racer.finishAt < Infinity) continue;
      racer.energy = Math.min(4.2, racer.energy + taps * 1.05);
      racer.energy = Math.max(0, racer.energy - dt * 2.8);
      racer.distance = Math.min(GOAL, racer.distance + dt * racer.energy * 2.2);
      if (racer.distance >= GOAL) racer.finishAt = time;
      racer.runner.setPosition(Phaser.Math.Linear(START, FINISH, racer.distance / GOAL), racer.lane - Math.abs(Math.sin(time / 65)) * racer.energy * 1.5);
    }
    if (!this.running) return;
    this.readout.setText(`SPEED TAP   ·   ${Math.max(0, Math.ceil((ROUND - time) / 1000))} s`);
    if (time < ROUND && this.racers.every((r) => r.finishAt === Infinity)) return;
    this.finish([...this.racers].sort((a, b) => b.distance - a.distance).map(({ seat, distance }) => ({
      def: seat.def, human: seat.human, detail: distance >= GOAL ? "Marraga yetdi" : `${Math.floor(100 * distance / GOAL)}% yo‘l`,
    })));
  }
}
