import * as Phaser from "phaser";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { FONT } from "../../ui/button";

const ROUND = 48_000, BOUNDS = { left: 112, right: 1168, top: 105, bottom: 631 };
type Collector = { seat: Seat; player: TopDownPlayer; field: Phaser.GameObjects.Arc; magnet: Phaser.GameObjects.Image; points: number; hud: Phaser.GameObjects.Text };
type Orb = { sprite: Phaser.GameObjects.Image; weight: number };

export class MagnetsScene extends MatchScene {
  private collectors: Collector[] = [];
  private orbs: Orb[] = [];
  private timer!: Phaser.GameObjects.Text;
  private spawnAt = 0;
  constructor() { super("Magnets"); }

  create() {
    this.orbs = [];
    this.spawnAt = 2700;
    const { left, right, top, bottom } = BOUNDS;
    this.physics.world.setBounds(left, top, right-left, bottom-top);
    this.add.image(640, 360, "new-magnets").setDisplaySize(1280, 720);
    this.add.rectangle(640, 368, right-left, bottom-top, 0x102a41, .31).setStrokeStyle(4, 0x75a9bb);
    const homes = [[235, 220], [1045, 516], [235, 516], [1045, 220]];
    this.collectors = this.seats().map((seat) => {
      const [x, y] = homes[seat.index];
      const player = new TopDownPlayer(this, seat.def, x, y, seat.def.name, 49);
      player.speed = 235;
      const field = this.add.circle(x, y, 126, seat.def.tint, .12).setStrokeStyle(2, seat.def.tint, .75).setDepth(1);
      const hud = this.add.text(115 + seat.index * 231, 52, "", { fontFamily: FONT, fontSize: "21px", color: "#f1faff", fontStyle: "900" });
      const magnet = this.add.image(x, y + 30, "new-magnet").setDisplaySize(35, 35).setTint(seat.def.tint).setDepth(21);
      return { seat, player, field, magnet, points: 0, hud };
    });
    for (let i = 0; i < 23; i++) this.spawn(i % 6 === 0 ? 0 : i % 3 + 1);
    this.timer = this.add.text(1050, 48, "", { fontFamily: FONT, fontSize: "25px", color: "#f1faff", fontStyle: "900" });
    this.add.text(640, 672, "Maydonga yaqinlashtiring · tikanli shar ochkoni kamaytiradi", {
      fontFamily: FONT, fontSize: "19px", fontStyle: "bold", color: "#e5f8ff", stroke: "#13233d", strokeThickness: 4,
    }).setOrigin(.5);
    this.setupMatch({ x: 1221, y: 50 });
  }

  protected onGo() {
    for (const { player } of this.collectors) player.frozen = false;
  }

  private spawn(weight: number) {
    const x = Phaser.Math.Between(335, 945), y = Phaser.Math.Between(141, 586);
    const size = weight ? 17 + weight * 6 : 36;
    const sprite = this.add.image(x, y, weight ? "new-orb" : "new-mine").setDisplaySize(size, size).setDepth(4);
    this.orbs.push({ weight, sprite });
  }

  update(_now: number, delta: number) {
    const clock = this.tick(delta);
    if (clock === null || this.ended) return;
    const time = this.elapsed(), dt = Math.min(delta, 50) / 1000;
    if (this.running && time >= this.spawnAt) {
      this.spawnAt += 2300;
      if (this.orbs.length < 28) {
        this.spawn(Phaser.Math.Between(1, 3));
        if (Math.random() < .45) this.spawn(0);
      }
    }
    const positions = this.collectors.map((c) => {
      const { player, seat, field } = c;
      let x = 0, y = 0;
      const input = seat.human ? this.input2.vec(seat.human) : null;
      let radius = 119;
      if (input) {
        ({ x, y } = input);
        if (input.action) radius = 159;
      } else {
        let best = Infinity;
        for (const orb of this.orbs) {
          if (!orb.weight) continue;
          const dx = orb.sprite.x - player.x, dy = orb.sprite.y - player.y;
          const distance = Math.hypot(dx, dy);
          if (distance >= best) continue;
          best = distance;
          x = dx / (distance || 1);
          y = dy / (distance || 1);
        }
        if (this.orbs.some((orb) => !orb.weight && Math.hypot(orb.sprite.x - player.x, orb.sprite.y - player.y) < 55)) {
          x = -x; y = -y;
        }
      }
      player.update(clock, dt, this.running ? { x, y } : { x: 0, y: 0 });
      field.setPosition(player.x, player.y).setRadius(radius);
      c.magnet.setPosition(player.x, player.y + 28);
      return { collector: c, x: player.x, y: player.y, radius };
    });
    if (!this.running) return;
    this.orbs = this.orbs.filter(({ sprite, weight }) => {
      let nearest: (typeof positions)[number] | undefined;
      let distance = Infinity;
      for (const p of positions) {
        const d = Math.hypot(p.x - sprite.x, p.y - sprite.y);
        if (d < distance && d < (weight ? p.radius : 30)) { nearest = p; distance = d; }
      }
      if (!nearest) return true;
      if (distance <= 29) {
        nearest.collector.points = Math.max(0, nearest.collector.points + (weight || -3));
        if (!weight) {
          const player = nearest.collector.player;
          player.body.setVelocity(0, 0);
          player.stunUntil = clock + 380;
        }
        sprite.destroy();
        return false;
      }
      const travel = Math.min(distance - 26, (260 - weight * 35) * dt);
      sprite.setPosition(sprite.x + (nearest.x - sprite.x) * travel / distance, sprite.y + (nearest.y - sprite.y) * travel / distance);
      return true;
    });
    this.collectors.forEach((c) => c.hud.setText(`${c.seat.def.name}  ${c.points}`).setColor(c.seat.def.color));
    this.timer.setText(`${Math.max(0, Math.ceil((ROUND - time) / 1000))} s`);
    if (time >= ROUND) this.finish([...this.collectors].sort((a, b) => b.points - a.points).map(({ seat, points }) => ({
      def: seat.def, human: seat.human, detail: `${points} ochko`,
    })));
  }
}
