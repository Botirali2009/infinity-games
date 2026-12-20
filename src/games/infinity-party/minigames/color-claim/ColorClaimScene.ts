import * as Phaser from "phaser";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { botSkill } from "../../core/match";
import { FONT } from "../../ui/button";
import { closeTerritory } from "./territory";

const COLS = 28, ROWS = 15, SIZE = 38;
const LEFT = (1280 - COLS * SIZE) / 2, TOP = 81;
const ROUND = 65_000;
const START = [[3, 3], [24, 11], [3, 11], [24, 3]] as const;
const SHIFTS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const BONUS = {
  boost: { symbol: "»", color: "#ffd268", label: "Tezlik" },
  freeze: { symbol: "❄", color: "#9ce7ff", label: "Muzlatish" },
  slow: { symbol: "−", color: "#e8abff", label: "Sekinlatish" },
  shield: { symbol: "◆", color: "#8fffc1", label: "Qalqon" },
} as const;
type Bonus = keyof typeof BONUS;
type Claimant = {
  seat: Seat; x: number; y: number; direction: number; due: number;
  trail: Set<number>; botPath: number[]; boost: number; freeze: number; slow: number; shield: number;
  token: Phaser.GameObjects.Image; score: Phaser.GameObjects.Text;
};
const index = (x: number, y: number) => y * COLS + x;
const px = (x: number) => LEFT + (x + .5) * SIZE;
const py = (y: number) => TOP + (y + .5) * SIZE;

export class ColorClaimScene extends MatchScene {
  private owner = new Int8Array(COLS * ROWS);
  private players: Claimant[] = [];
  private cells: Phaser.GameObjects.Rectangle[] = [];
  private timer!: Phaser.GameObjects.Text;
  private feed!: Phaser.GameObjects.Text;
  private pickups: { x: number; y: number; kind: Bonus; ends: number; art: Phaser.GameObjects.Text | Phaser.GameObjects.Image }[] = [];
  private nextPickup = 0;

  constructor() { super("ColorClaim"); }

  create() {
    this.owner.fill(-1);
    this.pickups = [];
    this.nextPickup = 4500;
    this.add.image(640, 360, "new-color-claim").setDisplaySize(1280, 720);
    this.add.rectangle(640, 366, COLS * SIZE + 16, ROWS * SIZE + 16, 0x121a2f).setStrokeStyle(3, 0x6383a8);
    this.cells = Array.from(this.owner, (_, i) =>
      this.add.rectangle(px(i % COLS), py(Math.floor(i / COLS)), SIZE - 2, SIZE - 2, i % 2 ? 0x24344d : 0x2a3a53));
    this.players = this.seats().map((seat) => ({
      seat, x: 0, y: 0, direction: -1, due: 0, trail: new Set(), botPath: [],
      boost: 0, freeze: 0, slow: 0, shield: 0,
      token: this.add.image(0, 0, `td-${seat.def.id}-body`).setDisplaySize(40, 40).setDepth(9),
      score: this.add.text(80 + 240 * seat.index, 32, "", { fontFamily: FONT, fontSize: "21px", color: seat.def.color, fontStyle: "900" }),
    }));
    this.timer = this.add.text(1095, 32, "", { fontFamily: FONT, fontSize: "23px", color: "#ffffff", fontStyle: "900" });
    this.feed = this.add.text(640, 678, "Iz chizing va o‘z rangingizga qaytib, hududni yoping.", {
      fontFamily: FONT, fontSize: "18px", color: "#d9edff", fontStyle: "bold",
    }).setOrigin(.5);
    this.players.forEach((p) => this.respawn(p, 0));
    this.refreshBoard();
    this.setupMatch({ x: 1220, y: 39 });
  }

  private respawn(p: Claimant, time: number) {
    [p.x, p.y] = START[p.seat.index];
    if (!p.seat.human && time > 0) {
      const home = this.owner.findIndex((owner) => owner === p.seat.index);
      if (home !== -1) {
        p.x = home % COLS;
        p.y = Math.floor(home / COLS);
      }
    }
    if (this.owner[index(p.x, p.y)] !== p.seat.index) {
      for (let y = p.y - 1; y <= p.y + 1; y++) for (let x = p.x - 1; x <= p.x + 1; x++) this.owner[index(x, y)] = p.seat.index;
    }
    p.trail.clear();
    p.botPath = [];
    p.direction = -1;
    p.due = time + (time ? 650 : 0);
    p.boost = p.freeze = p.slow = p.shield = 0;
    p.token.setPosition(px(p.x), py(p.y)).setAlpha(1);
  }

  private botDirection(p: Claimant) {
    if (!p.botPath.length) {
      const loops = [[0, 1, 2, 3], [0, 3, 2, 1], [2, 1, 0, 3], [2, 3, 0, 1]];
      const size = 3 + Math.round(botSkill(this.cfg, p.seat.index) * 3);
      const safe = loops.filter((loop) => {
        const [dx, dy] = SHIFTS[loop[0]], [, vy] = SHIFTS[loop[1]];
        return p.x + dx * size >= 0 && p.x + dx * size < COLS && p.y + (dy + vy) * size >= 0 && p.y + (dy + vy) * size < ROWS;
      });
      const loop = Phaser.Utils.Array.GetRandom(safe);
      if (loop) p.botPath = loop.flatMap((dir) => Array<number>(size).fill(dir));
      else return p.x > COLS / 2 ? 2 : 0;
    }
    return p.botPath.shift() ?? -1;
  }

  private refreshBoard() {
    const trails = new Map<number, number>();
    for (const p of this.players) for (const cell of p.trail) trails.set(cell, p.seat.index);
    const totals = Array<number>(this.players.length).fill(0);
    for (let i = 0; i < this.owner.length; i++) {
      const own = this.owner[i], trail = trails.get(i);
      if (own >= 0) totals[own]++;
      const tint = trail !== undefined ? this.players[trail].seat.def.tint : own >= 0 ? this.players[own].seat.def.tint : i % 2 ? 0x24344d : 0x2a3a53;
      this.cells[i].setFillStyle(tint, own >= 0 && trail === undefined ? .66 : 1);
    }
    for (const p of this.players) p.score.setText(`${p.seat.def.name}  ${Math.round(totals[p.seat.index] * 100 / this.owner.length)}%`);
    return totals;
  }

  private spawn(time: number) {
    const free = Array.from(this.owner.keys()).filter((i) => this.owner[i] === -1
      && !this.pickups.some((b) => index(b.x, b.y) === i) && !this.players.some((p) => p.trail.has(i)));
    if (!free.length) return;
    const cell = Phaser.Utils.Array.GetRandom(free), x = cell % COLS, y = Math.floor(cell / COLS);
    const kind = Phaser.Utils.Array.GetRandom(Object.keys(BONUS) as Bonus[]);
    const { symbol, color } = BONUS[kind];
    const art = kind === "shield"
      ? this.add.text(px(x), py(y), symbol, {
        fontFamily: FONT, color, backgroundColor: "#11192c", fontSize: "25px", fontStyle: "900", padding: { x: 5 },
      }).setOrigin(.5)
      : this.add.image(px(x), py(y), `new-${kind}`).setDisplaySize(35, 35);
    art.setDepth(5);
    this.pickups.push({ x, y, kind, ends: time + 9500, art });
  }

  update(_now: number, delta: number) {
    if (this.tick(delta) === null || !this.running || this.ended) return;
    const time = this.elapsed();
    let dirty = false;
    if (time >= this.nextPickup) {
      this.nextPickup += 3500;
      this.spawn(time);
    }
    this.pickups = this.pickups.filter((b) => {
      if (b.ends > time) return true;
      b.art.destroy();
      return false;
    });
    for (const p of this.players) {
      p.token.setAlpha(p.freeze > time ? .58 : 1);
      if (p.freeze > time) p.token.setTint(0x9ce7ff);
      else if (p.shield > time) p.token.setTint(0xa9ffc7);
      else p.token.clearTint();
      if (p.due > time || p.freeze > time) continue;
      const input = p.seat.human ? this.input2.vec(p.seat.human) : null;
      const direction = input
        ? Math.max(Math.abs(input.x), Math.abs(input.y)) < .35 ? (p.trail.size ? p.direction : -1)
          : Math.abs(input.x) > Math.abs(input.y) ? (input.x > 0 ? 0 : 2) : (input.y > 0 ? 1 : 3)
        : this.botDirection(p);
      if (direction < 0) continue;
      p.direction = direction;
      p.due = time + (p.boost > time ? 95 : p.slow > time ? 275 : 155);
      const [dx, dy] = SHIFTS[direction], x = p.x + dx, y = p.y + dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) {
        if (p.trail.size) { this.respawn(p, time); dirty = true; }
        continue;
      }
      const cell = index(x, y);
      if (p.trail.has(cell)) {
        this.respawn(p, time);
        dirty = true;
        continue;
      }
      for (const rival of this.players) {
        if (rival === p || !rival.trail.has(cell)) continue;
        if (rival.shield <= time) this.respawn(rival, time);
      }
      p.x = x; p.y = y;
      p.token.setPosition(px(x), py(y));
      if (this.owner[cell] !== p.seat.index) p.trail.add(cell);
      else if (p.trail.size) {
        closeTerritory(this.owner, p.trail, p.seat.index, COLS);
        p.trail.clear();
      }
      const bonusIndex = this.pickups.findIndex((b) => b.x === x && b.y === y);
      if (bonusIndex !== -1) {
        const [bonus] = this.pickups.splice(bonusIndex, 1);
        bonus.art.destroy();
        this.feed.setText(`${p.seat.def.name} · ${BONUS[bonus.kind].label}`).setColor(BONUS[bonus.kind].color);
        if (bonus.kind === "boost") p.boost = time + 3600;
        if (bonus.kind === "shield") p.shield = time + 4400;
        if (bonus.kind === "freeze") for (const rival of this.players) if (rival !== p) rival.freeze = time + 1500;
        if (bonus.kind === "slow") for (const rival of this.players) if (rival !== p) rival.slow = time + 3200;
      }
      dirty = true;
    }
    if (dirty) this.refreshBoard();
    this.timer.setText(`${Math.max(0, Math.ceil((ROUND - time) / 1000))} s`);
    if (time < ROUND) return;
    const totals = this.refreshBoard();
    this.finish([...this.players].sort((a, b) => totals[b.seat.index] - totals[a.seat.index]).map(({ seat }) => ({
      def: seat.def, human: seat.human, place: 1 + totals.filter((n) => n > totals[seat.index]).length, detail: `${totals[seat.index]} katak`,
    })));
  }
}
