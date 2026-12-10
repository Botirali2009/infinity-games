import { gamePlate } from "./gamePlate";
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
  const bg = gamePlate(scene, 0, 0, 170, 48, 0x263454, 0x94733d);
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
  const gift = iconButton(scene, x, y, "ui-gift", "BONUS", () => openDaily(scene));
  const wheel = iconButton(scene, x, y + 78, "ui-wheel", "G‘ILDIRAK", () => openWheel(scene));
  const giftDot = scene.add.circle(x + 61, y - 26, 7, 0xffcc69).setStrokeStyle(3, 0x532545);
  const wheelT = scene.add.text(x + 23, y + 95, "", { fontFamily: FONT, fontSize: "14px", fontStyle: "900", color: "#ffffff",  }).setOrigin(0.5);
  const wheelDot = scene.add.circle(x + 61, y + 52, 7, 0x67f3db).setStrokeStyle(3, 0x153858);
  const upd = () => {
    giftDot.setVisible(!dailyState().claimed);
    const ms = wheelReadyIn();
    wheelDot.setVisible(ms === 0);
    wheelT.setText(ms ? fmt(ms) : "").setVisible(ms > 0);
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

function iconButton(scene: Phaser.Scene, x: number, y: number, key: string, label: string, onClick: () => void) {
  const c = scene.add.container(x, y);
  const wheel = key === "ui-wheel";
  const bg = gamePlate(scene, 0, 0, 152, 58, wheel ? 0x236077 : 0x713967, wheel ? 0x5bd3df : 0xe99867);
  const im = scene.add.image(-45, 0, key);
  im.setScale(61 / Math.max(im.width, im.height));
  const title = scene.add.text(23, key === "ui-wheel" ? -8 : 0, label, {
    fontFamily: FONT, fontSize: "15px", fontStyle: "900", color: "#ffffff",
  }).setOrigin(.5);
  const hit = scene.add.rectangle(0, 0, 152, 58).setInteractive({ useHandCursor: true });
  c.add([bg, im, title, hit]);
  hit.on("pointerover", () => c.setScale(1.045)).on("pointerout", () => c.setScale(1)).on("pointerup", onClick);
  return c;
}

function panel(scene: Phaser.Scene, w: number, h: number, key: string, title: string) {
  // orqa fon alohida obyekt (konteynerdan tashqarida): ostidagi tugmalarni to'sadi, panel tugmalarini emas
  const blocker = scene.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.8).setOrigin(0).setDepth(599).setInteractive();
  const ov = scene.add.container(0, 0).setDepth(600);
  ov.once("destroy", () => blocker.destroy());
  const top = 360 - h / 2;
  const gift = key === "ui-gift";
  const rim = gift ? 0xc87a8d : 0x4d9cbd;
  ov.add(gamePlate(scene, 640, 360, w, h, gift ? 0x302242 : 0x172d4b, rim));

  const im = scene.add.image(640 - w / 2 + 68, top + 50, key);
  im.setScale(66 / Math.max(im.width, im.height));
  const heading = scene.add.text(640, top + 50, title, {
    fontFamily: FONT, fontSize: "32px", fontStyle: "900", color: gift ? "#ffd6ad" : "#a5efff",
  }).setOrigin(0.5);
  ov.add([im, heading]);
  const close = scene.add.container(640 + w / 2 - 55, top + 50);
  const cb = scene.add.circle(0, 0, 24, 0xf04452).setStrokeStyle(3, 0x1a1033).setInteractive({ useHandCursor: true });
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
function openDaily(scene: Phaser.Scene) {
  sfx.click();
  const { ov, shut } = panel(scene, 900, 450, "ui-gift", "KUNLIK BONUS");
  const st = dailyState();
  DAILY.forEach((amt, i) => {
    const day = i + 1;
    const x = 640 + (i - 2) * 166, y = 370;
    const done = day < st.day || (st.claimed && day === st.day);
    const now = day === st.day && !st.claimed;
    const card = scene.add.container(x, y);
    const bg = gamePlate(scene, 0, 0, 150, 180, now ? 0xffc365 : done ? 0x245955 : 0x423353, now ? 0xe98c4d : done ? 0x51ab96 : 0x6b527e);
    const big = day === DAILY.length;
    const coin = scene.add.image(0, -10, "a-coin").setDisplaySize(big ? 84 : 64, big ? 84 : 64);
    const amtT = scene.add.text(0, 52, `+${amt}`, { fontFamily: FONT, fontSize: "28px", fontStyle: "900", color: now ? "#1a1033" : "#ffffff" }).setOrigin(0.5);
    const dayT = scene.add.text(0, -76, `${day}-KUN`, { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: now ? "#1a1033" : "#d8d4ff" }).setOrigin(0.5);
    card.add([bg, coin, amtT, dayT]);
    if (done) {
      const ck = scene.add.graphics();
      ck.fillStyle(0x22cc4d).fillCircle(46, -66, 18).lineStyle(5, 0xffffff).beginPath().moveTo(37, -66).lineTo(44, -58).lineTo(56, -74).strokePath();
      card.add(ck);
    }
    ov.add(card);
  });
  if (!st.claimed) {
    const btn = scene.add.container(640, 520);
    const face = gamePlate(scene, 0, 0, 260, 58, 0x228e70, 0x6ce0af);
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
function openWheel(scene: Phaser.Scene) {
  sfx.click();
  const { ov, shut } = panel(scene, 930, 548, "ui-wheel", "OMAD G‘ILDIRAGI");
  const cx = 438, cy = 392, R = 167;
  const controlX = 844;
  const wheel = scene.add.container(cx, cy);
  const g = scene.add.graphics();
  const seg = (Math.PI * 2) / WHEEL.length;
  WHEEL.forEach((amt, i) => {
    const a0 = -Math.PI / 2 - seg / 2 + i * seg;
    g.fillStyle(WHEEL_COLORS[i]).slice(0, 0, R, a0, a0 + seg, false).fillPath();
    g.fillStyle(0xffffff, .11).slice(0, 0, R, a0 + .055, a0 + seg - .055, false).fillPath();
    g.fillStyle(WHEEL_COLORS[i]).slice(0, 0, R - 16, a0, a0 + seg, false).fillPath();
    g.lineStyle(3, 0x192a48).slice(0, 0, R, a0, a0 + seg, false).strokePath();
    const am = a0 + seg / 2;
    const t = scene.add.text(Math.cos(am) * R * 0.68, Math.sin(am) * R * 0.68, String(amt), { fontFamily: FONT, fontSize: "28px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 6 }).setOrigin(0.5).setRotation(am + Math.PI / 2);
    wheel.add(t);
  });
  wheel.addAt(g, 0);
  const rim = scene.add.graphics();
  rim.lineStyle(16, 0xb87532).strokeCircle(0, 0, R + 7)
    .lineStyle(9, 0xf5bc60).strokeCircle(0, -2, R + 7)
    .lineStyle(2, 0xffe2a0).strokeCircle(0, 0, R + 13);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    rim.fillStyle(0xfff2a8).fillCircle(Math.cos(a) * (R + 6), Math.sin(a) * (R + 6), 4);
  }
  const hub = scene.add.circle(0, 0, 30, 0xffc93c).setStrokeStyle(5, 0x1a1033);
  const hubCoin = scene.add.image(0, 0, "a-coin").setDisplaySize(40, 40);
  const pointer = scene.add.graphics();
  pointer.fillStyle(0xf04452).fillTriangle(-20, -R - 34, 20, -R - 34, 0, -R + 6).lineStyle(4, 0x1a1033).strokeTriangle(-20, -R - 34, 20, -R - 34, 0, -R + 6);
  wheel.add(rim);
  const fixed = scene.add.container(cx, cy, [hub, hubCoin, pointer]);
  ov.add([wheel, fixed]);

  const status = scene.add.text(controlX, 316, "Bepul aylantirish", {
    fontFamily: FONT, fontSize: "28px", fontStyle: "900", color: "#ffc979",
  }).setOrigin(0.5);
  const detail = scene.add.text(controlX, 369, "Har 5 soatda bir marta", {
    fontFamily: FONT, fontSize: "19px", color: "#b7c9e7",
  }).setOrigin(0.5);
  const btn = scene.add.container(controlX, 449);
  const ready = wheelReadyIn() === 0;
  const face = gamePlate(scene, 0, 0, 290, 58, ready ? 0x237d83 : 0x243d5d, ready ? 0x57d1ca : 0x4e779d);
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
