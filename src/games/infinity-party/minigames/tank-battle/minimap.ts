import * as Phaser from "phaser";
import { FLAG_CELL, type TankZone } from "./maps";

const SLOT = [0x1769ff, 0xf04452, 0xffcc00, 0x22cc4d];

/** Xaritaning kichik ko'rinishi: kataklardan chiziladi (pol, devorlar, suv, butalar, boshlanish joylari; bayroq rejimida bayroqlar) */
export function drawTankMinimap(g: Phaser.GameObjects.Graphics, z: TankZone, px: number, py: number, cs: number, ctf = false) {
  const W = 20 * cs, H = 11 * cs;
  g.fillStyle(Phaser.Display.Color.HexStringToColor(z.floor).color).fillRect(px, py, W, H);
  z.map.forEach((line, r) =>
    [...line].forEach((ch, c) => {
      const x = px + c * cs, y = py + r * cs;
      if (ch === "S") g.fillStyle(0x4a4f5c).fillRect(x, y, cs, cs).lineStyle(1, 0x2b2e36).strokeRect(x, y, cs, cs);
      else if (ch === "B") g.fillStyle(0xb5533c).fillRect(x + 1, y + 1, cs - 2, cs - 2);
      else if (ch === "C") g.fillStyle(0xd89a4a).fillRect(x + cs * 0.18, y + cs * 0.18, cs * 0.64, cs * 0.64);
      else if (ch === "G") g.fillStyle(0x2f8a3a).fillCircle(x + cs / 2, y + cs / 2, cs / 2);
      else if (ch === "W") g.fillStyle(0x2f7fd0).fillRect(x, y, cs, cs);
      else if ("1234".includes(ch)) g.fillStyle(SLOT[Number(ch) - 1]).fillCircle(x + cs / 2, y + cs / 2, cs / 2 - 1).lineStyle(Math.max(1, cs / 9), 0xffffff).strokeCircle(x + cs / 2, y + cs / 2, cs / 2 - 1);
    }),
  );
  if (ctf)
    FLAG_CELL.forEach((f, i) => {
      const x = px + f.c * cs + cs / 2, y = py + f.r * cs + cs / 2;
      g.fillStyle(0xffffff).fillRect(x - cs * 0.25, y - cs * 0.5, Math.max(2, cs * 0.12), cs);
      g.fillStyle(i ? 0xff4d5e : 0x3b8bff).fillTriangle(x - cs * 0.15, y - cs * 0.5, x + cs * 0.5, y - cs * 0.28, x - cs * 0.15, y - cs * 0.05);
    });
}
