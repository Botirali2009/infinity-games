import { titleShortcut } from "./titleButton";
import { arcade, arcadePanel } from "./arcadePanel";
import * as Phaser from "phaser";
import { addCoins, getCoins, onCoins } from "../core/coins";
import { sfx } from "../core/sfx";
import { FONT } from "./button";

/**
 * Kundalik bonus (5 kunlik zanjir) va omad g'ildiragi (har 5 soatda bitta bepul aylantirish).
 * Hammasi shu qurilmada saqlanadi.
 */

const DAILY = [20, 30, 50, 80, 150];
const DAILY_KEY = "ip_daily"; // { day: "2026-12-06", streak: 3 }
const WHEEL_KEY = "ip_wheel"; // oxirgi aylantirish vaqti (ms)
const WHEEL_MS = 5 * 60 * 60 * 1000;
const WHEEL = [10, 50, 20, 100, 15, 30, 25, 200];
const WHEEL_COLORS = [0xf04452, 0x1fb6ff, 0xffc93c, 0x22cc4d, 0xb06cff, 0xff7a1a, 0x3fd0c9, 0xff4fa8];

const read = <T>(k: string, d: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : d;
  } catch {
    return d;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* */
  }
};
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const yesterday = () => {
  const d = new Date(Date.now() - 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** bugun olinmaganmi va bugun nechanchi kun */
export function dailyState() {
  const s = read<{ day: string; streak: number }>(DAILY_KEY, { day: "", streak: 0 });
  const claimed = s.day === today();
  // kecha olingan bo'lsa zanjir davom etadi, aks holda 1-kundan
  const cont = s.day === yesterday();
  const next = claimed ? s.streak : cont ? (s.streak % DAILY.length) + 1 : 1;
  return { claimed, day: next };
}

export function wheelReadyIn() {
  return Math.max(0, read<number>(WHEEL_KEY, 0) + WHEEL_MS - Date.now());
}

const fmt = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** Tanga hisoblagichi (tepada) */
export function coinPill(scene: Phaser.Scene, x: number, y: number) {
  const c = scene.add.container(x, y);
  const bg = arcadePanel(scene, 0, 0, 170, 48, 0x263454, 0x94733d);
  const warning = scene.add.graphics().setName("warning").setVisible(false);
  warning.lineStyle(3, 0xff5478).strokeRoundedRect(-85, -24, 170, 48, 14);
  const ic = scene.add.image(-60, 0, "a-coin").setDisplaySize(36, 36);
  const t = scene.add.text(-36, 0, String(getCoins()), { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0, 0.5);
  c.add([bg, warning, ic, t]);
  const off = onCoins((n) => {
    if (!t.active) return;
    scene.tweens.addCounter({ from: Number(t.text) || 0, to: n, duration: 600, onUpdate: (tw) => t.setText(String(Math.round(tw.getValue() ?? n))) });
    scene.tweens.add({ targets: ic, scale: ic.scale * 1.3, duration: 120, yoyo: true });
  });
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
  return c;
}

/** Sovg'a qutisi va g'ildirak tugmalari (bosh sahifada) */
export function rewardButtons(scene: Phaser.Scene, x: number, y: number) {
  const gift = titleShortcut(scene, x, y, "ui-gift", "BONUS", () => openDaily(scene));
  const wheel = titleShortcut(scene, x, y + 96, "ui-wheel", "G‘ILDIRAK", () => openWheel(scene));
  const giftDot = scene.add.circle(29, -31, 6, 0xffcc69).setStrokeStyle(3, 0x532545);
  const wheelDot = scene.add.circle(29, -31, 6, 0x67f3db).setStrokeStyle(3, 0x153858);
  gift.c.add(giftDot);
  wheel.c.add(wheelDot);
  const upd = () => {
    giftDot.setVisible(!dailyState().claimed);
    wheelDot.setVisible(wheelReadyIn() === 0);
  };
  upd();
  scene.time.addEvent({ delay: 1000, loop: true, callback: upd });
  scene.events.on("rewards:update", upd);
  scene.events.once("shutdown", () => scene.events.off("rewards:update", upd));
  // bugungi bonus olinmagan bo'lsa, bir marta o'zi ochiladi
  if (!dailyState().claimed && !scene.registry.get("dailyShown")) {
    scene.registry.set("dailyShown", true);
    scene.time.delayedCall(700, () => openDaily(scene));
  }
  return { gift, wheel };
}

function panel(scene: Phaser.Scene, w: number, h: number, key: string, title: string) {
  // orqa fon alohida obyekt (konteynerdan tashqarida): ostidagi tugmalarni to'sadi, panel tugmalarini emas
  const blocker = scene.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.8).setOrigin(0).setDepth(599).setInteractive();
  const ov = scene.add.container(0, 0).setDepth(600);
  ov.once("destroy", () => blocker.destroy());
  const top = 360 - h / 2;
  const gift = key === "ui-gift";
  const rim = gift ? 0x8370b9 : 0x688cd0;
  ov.add(arcadePanel(scene, 640, 360, w, h, arcade.navy, rim));

  const im = scene.add.image(640 - w / 2 + 68, top + 50, key);
  im.setScale(66 / Math.max(im.width, im.height));
  const heading = scene.add.text(640, top + 50, title, {
    fontFamily: FONT, fontSize: "32px", fontStyle: "900", color: gift ? "#ffd6ad" : "#a5efff",
  }).setOrigin(0.5);
  ov.add([im, heading]);
  const close = scene.add.container(640 + w / 2 - 55, top + 50);
  const cb = scene.add.circle(0, 0, 24, 0x334466).setStrokeStyle(1, 0x768dbd).setInteractive({ useHandCursor: true });
  const cx = scene.add.graphics();
  cx.lineStyle(5, 0xffffff).beginPath().moveTo(-8, -8).lineTo(8, 8).moveTo(8, -8).lineTo(-8, 8).strokePath();
  close.add([cb, cx]);
  ov.add(close);
  const shut = () => {
    ov.destroy();
    scene.events.emit("rewards:update");
  };
  cb.on("pointerup", shut);
  return { ov, shut };
}

/** Kundalik bonus: 5 ta kun kartasi, bugungisi yonib turadi */
export function openDaily(scene: Phaser.Scene) {
  sfx.click();
  const { ov, shut } = panel(scene, 900, 450, "ui-gift", "KUNLIK BONUS");
  const st = dailyState();
  DAILY.forEach((amt, i) => {
    const day = i + 1;
    const x = 640 + (i - 2) * 166, y = 370;
    const done = day < st.day || (st.claimed && day === st.day);
    const now = day === st.day && !st.claimed;
    const card = scene.add.container(x, y);
    const bg = arcadePanel(scene, 0, 0, 150, 180, now ? 0x71529c : done ? 0x245952 : arcade.panel, now ? arcade.gold : done ? 0x51ab96 : 0x6b79a5);
    const big = day === DAILY.length;
    const coin = scene.add.image(0, -10, "a-coin").setDisplaySize(big ? 84 : 64, big ? 84 : 64);
    const amtT = scene.add.text(0, 52, `+${amt}`, { fontFamily: FONT, fontSize: "28px", fontStyle: "900", color: now ? "#ffe0a1" : "#ffffff" }).setOrigin(0.5);
    const dayT = scene.add.text(0, -76, `${day}-KUN`, { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: now ? "#ffe0a1" : "#d8d4ff" }).setOrigin(0.5);
    const state = scene.add.text(0, 73, done ? "Olindi" : now ? "Bugun" : "Keyingi", {
      fontFamily: FONT, fontSize: "14px", color: done ? "#a5f4ce" : now ? "#ffe0a1" : "#9aabd4",
    }).setOrigin(.5);
    card.add([bg, coin, amtT, dayT, state]);
    if (done) {
      const ck = scene.add.graphics();
      ck.fillStyle(0x22cc4d).fillCircle(46, -66, 18).lineStyle(5, 0xffffff).beginPath().moveTo(37, -66).lineTo(44, -58).lineTo(56, -74).strokePath();
      card.add(ck);
    }
    ov.add(card);
  });
  if (!st.claimed) {
    const btn = scene.add.container(640, 520);
    const face = arcadePanel(scene, 0, 0, 260, 58, arcade.blue, 0x9abaee);
    const bg = scene.add.rectangle(0, 0, 260, 58).setInteractive({ useHandCursor: true });
    const t = scene.add.text(0, 0, "OLISH", { fontFamily: FONT, fontSize: "30px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 6 }).setOrigin(0.5);
    btn.add([face, bg, t]);
    ov.add(btn);
    bg.on("pointerup", () => {
      bg.disableInteractive();
      t.setText("OLINDI");
      const amt = DAILY[st.day - 1];
      write(DAILY_KEY, { day: today(), streak: st.day });
      addCoins(amt);
      sfx.coin();
      burst(scene, 640, 370, ov);
      scene.time.delayedCall(900, shut);
    });
  } else {
    ov.add(scene.add.text(640, 520, "BUGUNGI BONUS OLINGAN", {
      fontFamily: FONT, fontSize: "20px", fontStyle: "900", color: "#a6dfcb",
    }).setOrigin(0.5));
  }
}

/** Omad g'ildiragi: 8 bo'lak, aylanib bittasida to'xtaydi */
export function openWheel(scene: Phaser.Scene) {
  sfx.click();
  const { ov, shut } = panel(scene, 930, 548, "ui-wheel", "OMAD G‘ILDIRAGI");
  const cx = 438, cy = 392, R = 167;
  const controlX = 844;
  const wheel = scene.add.container(cx, cy);
  const seg = (Math.PI * 2) / WHEEL.length;
  const artKey = "arcade-wheel-face";
  if (!scene.textures.exists(artKey)) {
    const size = (R + 16) * 2;
    const texture = scene.textures.createCanvas(artKey, size, size)!;
    const ctx = texture.context;
    const center = size / 2;
    const ring = ctx.createLinearGradient(0, 0, size, size);
    ring.addColorStop(0, "#ffe8a5");
    ring.addColorStop(.48, "#dda34e");
    ring.addColorStop(1, "#a96436");
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.arc(center, center, R + 12, 0, Math.PI * 2);
    ctx.fill();
    WHEEL_COLORS.forEach((color, i) => {
      const angle = -Math.PI / 2 - seg / 2 + i * seg;
      const gradient = ctx.createRadialGradient(center, center, 20, center, center, R);
      gradient.addColorStop(0, `#${color.toString(16).padStart(6, "0")}`);
      gradient.addColorStop(1, `#${Phaser.Display.Color.IntegerToColor(color).darken(24).color.toString(16).padStart(6, "0")}`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.arc(center, center, R, angle, angle + seg);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#182646";
      ctx.stroke();
    });
    texture.refresh();
  }
  wheel.add(scene.add.image(0, 0, artKey));
  WHEEL.forEach((amt, i) => {
    const angle = -Math.PI / 2 + i * seg;
    const label = scene.add.text(Math.cos(angle) * R * .7, Math.sin(angle) * R * .7, String(amt), {
      fontFamily: FONT, fontSize: "27px", fontStyle: "900", color: "#fff9ed", stroke: "#182646", strokeThickness: 4,
    }).setOrigin(.5).setRotation(angle + Math.PI / 2);
    wheel.add(label);
  });
  const hub = scene.add.circle(0, 0, 30, 0xffc93c).setStrokeStyle(5, 0x1a1033);
  const hubCoin = scene.add.circle(0, 0, 22, 0xf2b64f).setStrokeStyle(2, 0xffde9d);
  const infinity = scene.add.text(0, 0, "∞", {
    fontFamily: FONT, fontSize: "34px", fontStyle: "900", color: "#fff6db", stroke: "#b5742b", strokeThickness: 2,
  }).setOrigin(.5);
  const pointer = scene.add.graphics();
  pointer.fillStyle(0xf04452).fillTriangle(-15, -R - 30, 15, -R - 30, 0, -R + 5).lineStyle(2, 0xffafad).strokeTriangle(-15, -R - 30, 15, -R - 30, 0, -R + 5);
  const fixed = scene.add.container(cx, cy, [hub, hubCoin, infinity, pointer]);
  ov.add([wheel, fixed]);

  const status = scene.add.text(controlX, 316, "Bepul aylantirish", {
    fontFamily: FONT, fontSize: "28px", fontStyle: "900", color: "#ffc979",
  }).setOrigin(0.5);
  const detail = scene.add.text(controlX, 369, "Har 5 soatda bir marta", {
    fontFamily: FONT, fontSize: "19px", color: "#b7c9e7",
  }).setOrigin(0.5);
  const btn = scene.add.container(controlX, 449);
  const ready = wheelReadyIn() === 0;
  const face = arcadePanel(scene, 0, 0, 290, 58, ready ? arcade.blue : arcade.panel, ready ? 0x9abaee : 0x677ea9);
  const bg = scene.add.rectangle(0, 0, 290, 58).setInteractive({ useHandCursor: ready });
  const t = scene.add.text(0, 0, ready ? "AYLANTIRISH" : `YANA ${fmt(wheelReadyIn())}`, { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 5 }).setOrigin(0.5);
  btn.add([face, bg, t]);
  ov.add([status, detail, btn]);
  if (!ready) {
    status.setText("Keyingi aylantirish");
    const tm = scene.time.addEvent({ delay: 1000, loop: true, callback: () => t.active && t.setText(`YANA ${fmt(wheelReadyIn())}`) });
    ov.once("destroy", () => tm.remove());
    return;
  }
  let spinning = false;
  bg.on("pointerup", () => {
    if (spinning) return;
    spinning = true;
    write(WHEEL_KEY, Date.now());
    bg.disableInteractive();
    t.setText("AYLANMOQDA…");
    // natija: kichik summalar ko'proq tushadi
    const weights = WHEEL.map((v) => 1 / Math.sqrt(v));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    let pick = 0;
    for (; pick < WHEEL.length - 1; pick++) if ((r -= weights[pick]) <= 0) break;
    const target = Phaser.Math.RadToDeg(-pick * seg) + 360 * 6 + Phaser.Math.Between(-15, 15);
    let lastSeg = -1;
    scene.tweens.add({
      targets: wheel,
      angle: target,
      duration: 4200,
      ease: "Cubic.out",
      onUpdate: () => {
        const s = Math.floor((((-wheel.angle % 360) + 360) % 360) / (360 / WHEEL.length));
        if (s !== lastSeg) {
          lastSeg = s;
          sfx.tick();
        }
      },
      onComplete: () => {
        const amt = WHEEL[pick];
        addCoins(amt);
        if (!ov.active) return;
        sfx.win();
        burst(scene, controlX, 316, ov);
        status.setText(`+${amt} tanga`);
        detail.setText("Hisobingizga qo‘shildi");
        btn.setVisible(false);
        scene.time.delayedCall(1800, shut);
      },
    });
  });
}

/** tangalar har tomonga sochiladi */
function burst(scene: Phaser.Scene, x: number, y: number, ov: Phaser.GameObjects.Container) {
  for (let i = 0; i < 26; i++) {
    const c = scene.add.image(x, y, "a-coin").setDisplaySize(30, 30);
    ov.add(c);
    const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 220;
    scene.tweens.add({ targets: c, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, angle: 360, alpha: 0, duration: 800 + Math.random() * 400, ease: "Cubic.out" });
  }
}
