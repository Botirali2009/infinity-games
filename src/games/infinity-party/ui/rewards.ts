import { titleShortcut } from "./titleButton";
import { arcadePanel } from "./arcadePanel";
import * as Phaser from "phaser";
import { addCoins, getCoins, onCoins } from "../core/coins";
import { sfx } from "../core/sfx";
import { FONT } from "./button";
import { partyVibrate } from "./haptics";
import { ctaButton, glassPanel, menuModal, menuModalOpen } from "./kit";
import { tourText } from "./tourUi";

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
    return true;
  } catch {
    return false;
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
  if (!s || !Number.isInteger(s.streak) || s.streak < 1 || s.streak > DAILY.length) return { claimed: false, day: 1 };
  const claimed = s.day === today();
  // kecha olingan bo'lsa zanjir davom etadi, aks holda 1-kundan
  const cont = s.day === yesterday();
  const next = claimed ? s.streak : cont ? (s.streak % DAILY.length) + 1 : 1;
  return { claimed, day: next };
}

export function wheelReadyIn() {
  const last = read<number>(WHEEL_KEY, 0);
  return Number.isFinite(last) ? Math.max(0, last + WHEEL_MS - Date.now()) : 0;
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

function rewardPanel(scene: Phaser.Scene, name: string, w: number, h: number) {
  sfx.click();
  const shut = () => ov.destroy();
  const ov = menuModal(scene, name, w, h, shut);
  const keyboard = scene.input.keyboard;
  keyboard?.on("keydown-ESC", shut);
  ov.once("destroy", () => keyboard?.off("keydown-ESC", shut));
  return { ov, shut };
}

function claimReward(run: () => number) {
  return navigator.locks?.request ? navigator.locks.request("infinity-party-rewards", run) : Promise.resolve(run());
}

export function openDaily(scene: Phaser.Scene) {
  if (menuModalOpen(scene)) return;
  const { ov } = rewardPanel(scene, "party-daily", 924, 446);
  ov.add([
    scene.add.image(-406, -166, "ui-gift").setDisplaySize(56, 56),
    tourText(scene, -368, -177, "KUNLIK BONUS", 32, "#ffffff", "italic 900", 0),
    tourText(scene, -368, -151, "Har kuni kir — 5-kunda katta sovg‘a", 15, "#c1bed9", "700", 0),
  ]);
  const cards = scene.add.container();
  ov.add(cards);
  let pending = false;
  const paint = () => {
    cards.removeAll(true);
    const state = dailyState();
    DAILY.forEach((amt, i) => {
      const day = i + 1;
      const done = day < state.day || (state.claimed && day === state.day);
      const now = day === state.day && !state.claimed;
      const last = day === DAILY.length;
      const x = last ? 322 : -359 + i * 161;
      const width = last ? 220 : 148;
      const card = scene.add.container(x, -4);
      card.add(glassPanel(scene, 0, 0, width, 222, 23));
      const face = scene.add.graphics();
      face.fillStyle(done ? 0x2fd36b : now ? 0xffd23f : 0xffffff, done ? .1 : now ? .16 : .04)
        .fillRoundedRect(-width / 2, -111, width, 222, 23);
      if (now) {
        face.lineStyle(10, 0xffd23f, .16).strokeRoundedRect(-width / 2, -111, width, 222, 23);
        face.lineStyle(3, 0xffd23f).strokeRoundedRect(-width / 2, -111, width, 222, 23);
      }
      const art = scene.add.image(0, -5, last ? "ui-gift" : "a-coin").setDisplaySize(last ? 104 : 66, last ? 104 : 66);
      art.setAlpha(done || now || last ? 1 : .44);
      card.add([
        face, art,
        tourText(scene, 0, last ? -74 : -59, `${day}-KUN`, 14, now ? "#ffdc62" : "#aaa6c6").setLetterSpacing(1.4),
        tourText(scene, 0, last ? 69 : 53, `+${amt}`, 24, now || done ? "#ffdc62" : last ? "#ffffff" : "#aaa6c6", "800"),
      ]);
      const mark = scene.add.graphics({ x: width / 2 - 24, y: -86 });
      if (done) {
        mark.fillStyle(0x2fd36b).fillCircle(0, 0, 13);
        mark.lineStyle(2, 0xffffff).beginPath().moveTo(-5, 0).lineTo(-1, 4).lineTo(6, -5).strokePath();
        card.add(mark);
      } else if (!now) {
        mark.lineStyle(1.6, 0x918bad).strokeRoundedRect(-5, -1, 10, 8, 2)
          .beginPath().arc(0, -1, 3, Math.PI, Math.PI * 2).strokePath();
        card.add(mark);
      } else mark.destroy();
      cards.add(card);
    });
    const amount = DAILY[state.day - 1];
    if (state.claimed) {
      cards.add(glassPanel(scene, 0, 165, 865, 62, 20));
      cards.add(tourText(scene, 0, 165, "BONUS OLINDI", 21, "#83e6ad", "italic 900"));
    } else cards.add(ctaButton(scene, 0, 165, 865, 62, `Olish +${amount}`, async () => {
      if (pending) return;
      pending = true;
      const won = await claimReward(() => {
        const current = dailyState();
        if (current.claimed || current.day !== state.day) return 0;
        if (!write(DAILY_KEY, { day: today(), streak: current.day })) return 0;
        addCoins(amount);
        return amount;
      }).catch(() => 0);
      pending = false;
      if (!ov.active) return;
      if (won) { sfx.coin(); partyVibrate(38); }
      scene.events.emit("rewards:update");
      paint();
    }, { fontSize: 25 }).setName("daily-claim"));
  };
  paint();
}

const SEGMENT = Math.PI * 2 / WHEEL.length;
const WHEEL_R = 160;
function wheelArt(scene: Phaser.Scene) {
  const key = "party-wheel-face";
  if (scene.textures.exists(key)) return key;
  const size = 364;
  const texture = scene.textures.createCanvas(key, size, size)!;
  const ctx = texture.context;
  const center = size / 2;
  const circle = (radius: number, paint: string | CanvasGradient) => {
    ctx.fillStyle = paint;
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  const metal = ctx.createLinearGradient(24, 10, size - 22, size - 9);
  metal.addColorStop(0, "#71380f");
  metal.addColorStop(.19, "#ffe7a0");
  metal.addColorStop(.33, "#c48228");
  metal.addColorStop(.51, "#fff4c8");
  metal.addColorStop(.72, "#d7983b");
  metal.addColorStop(.88, "#a96022");
  metal.addColorStop(1, "#ffdd90");
  circle(181, "#321e23");
  circle(179, metal);
  circle(167, "#70431e");
  circle(164, "#22162d");
  WHEEL_COLORS.forEach((color, i) => {
    const a = -Math.PI / 2 - SEGMENT / 2 + i * SEGMENT;
    const ray = a + SEGMENT / 2;
    const gradient = ctx.createRadialGradient(
      center + Math.cos(ray) * 118, center + Math.sin(ray) * 118, 8, center, center, WHEEL_R,
    );
    const shade = (amount: number) => `#${Phaser.Display.Color.IntegerToColor(color).darken(amount).color.toString(16).padStart(6, "0")}`;
    gradient.addColorStop(0, shade(0));
    gradient.addColorStop(.66, shade(17));
    gradient.addColorStop(1, shade(47));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(center, center);
    ctx.arc(center, center, WHEEL_R, a + .009, a + SEGMENT - .009);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(center, center, WHEEL_R - 5, a + .038, a + SEGMENT - .038);
    ctx.strokeStyle = "rgba(255,246,208,.31)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const x = center + Math.cos(ray) * 172, y = center + Math.sin(ray) * 172;
    const stud = ctx.createRadialGradient(x - 1.5, y - 1.5, .5, x, y, 5);
    stud.addColorStop(0, "#ffffe9");
    stud.addColorStop(.5, "#ffd77f");
    stud.addColorStop(1, "#83431a");
    ctx.fillStyle = stud;
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.beginPath();
  ctx.arc(center, center, 177, Math.PI, Math.PI * 1.64);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255,253,219,.8)";
  ctx.stroke();
  texture.refresh();
  return key;
}

export function openWheel(scene: Phaser.Scene) {
  if (menuModalOpen(scene)) return;
  const { ov } = rewardPanel(scene, "party-wheel", 844, 436);
  const wheel = scene.add.container(-201, -2, [scene.add.image(0, 0, wheelArt(scene))]).setName("wheel-face");
  WHEEL.forEach((amount, i) => {
    const a = -Math.PI / 2 + i * SEGMENT;
    wheel.add(tourText(scene, Math.cos(a) * 119, Math.sin(a) * 119, String(amount), 27, "#fff7e1", "900")
      .setStroke("#23152f", 3).setRotation(a + Math.PI / 2));
  });
  const pointer = scene.add.graphics({ x: -201, y: -187 });
  pointer.fillStyle(0x211735, .55).fillTriangle(-21, 2, 21, 2, 1, 43).fillCircle(0, 3, 21);
  pointer.fillStyle(0xf9dc8b).fillTriangle(-18, -1, 18, -1, 0, 39).fillCircle(0, 1, 18);
  pointer.fillStyle(0x9f3b54).fillTriangle(-12, 2, 12, 2, 0, 29).fillCircle(0, 1, 13);
  pointer.fillStyle(0xfc6479).fillCircle(-2, -2, 6);
  pointer.fillStyle(0xffe3b0).fillCircle(-4, -5, 2.5);
  ov.add([
    wheel, pointer,
    scene.add.circle(-201, 1, 40, 0x1b1430, .65),
    scene.add.circle(-201, -2, 36, 0x684827).setStrokeStyle(2, 0xf8dd8a),
    scene.add.image(-201, -2, "a-coin").setDisplaySize(63, 63),
    tourText(scene, 18, -102, "OMAD\nG‘ILDIRAGI", 35, "#ffffff", "italic 900", 0),
    tourText(scene, 18, -30, "Har 5 soatda bir marta bepul.\nEng katta yutuq — 200 tanga.", 15, "#c1bed9", "500", 0),
  ]);
  const status = tourText(scene, 53, 29, "", 16, "#e8e7f5", "700", 0);
  const dot = scene.add.circle(37, 29, 5, 0x2fd36b);
  ov.add([glassPanel(scene, 205, 29, 374, 42, 17), dot, status]);
  let spinning = false;
  let won = 0;
  const roll = async () => {
    if (spinning || wheelReadyIn() > 0) return;
    spinning = true;
    paint();
    const pick = await claimReward(() => {
      if (wheelReadyIn() > 0) return -1;
      const weights = WHEEL.map((v) => 1 / Math.sqrt(v));
      let r = Math.random() * weights.reduce((a, b) => a + b, 0);
      let i = 0;
      for (; i < WHEEL.length - 1; i++) if ((r -= weights[i]) <= 0) break;
      if (!write(WHEEL_KEY, Date.now())) return -1;
      addCoins(WHEEL[i]);
      return i;
    }).catch(() => -1);
    if (!ov.active) return;
    if (pick < 0) { spinning = false; paint(); return; }
    scene.events.emit("rewards:update");
    const target = Phaser.Math.RadToDeg(-pick * SEGMENT) + 360 * 6 + Phaser.Math.Between(-15, 15);
    let last = -1;
    const tween = scene.tweens.add({
      targets: wheel, angle: target, duration: 4200, ease: "Cubic.out",
      onUpdate: () => {
        const s = Math.floor(Phaser.Math.Wrap(-wheel.angle + 22.5, 0, 360) / 45);
        if (s !== last) { last = s; sfx.tick(); }
      },
      onComplete: () => {
        spinning = false;
        won = WHEEL[pick];
        sfx.win();
        partyVibrate(55);
        paint();
      },
    });
    ov.once("destroy", () => tween.remove());
  };
  const btn = ctaButton(scene, 205, 98, 374, 62, "Aylantirish", roll, { fontSize: 25 }).setName("wheel-spin");
  const disabled = glassPanel(scene, 205, 98, 374, 62, 20);
  const waiting = tourText(scene, 205, 98, "", 21, "#c1bed9", "italic 900");
  ov.add([btn, disabled, waiting]);
  function paint() {
    const left = wheelReadyIn();
    const ready = !left && !spinning;
    btn.setVisible(ready);
    btn.getAt<Phaser.GameObjects.Zone>(2).input!.enabled = ready;
    disabled.setVisible(!ready);
    waiting.setVisible(!ready).setText(spinning ? "AYLANMOQDA…" : fmt(left));
    dot.setFillStyle(ready || won ? 0x2fd36b : 0xa5a1bc);
    status.setText(spinning ? "G‘ildirak aylanmoqda" : won ? `+${won} tanga` : ready ? "Aylantirish mumkin" : "Keyingi aylantirish");
  }
  paint();
  const timer = scene.time.addEvent({ delay: 1000, loop: true, callback: paint });
  ov.once("destroy", () => timer.remove());
}
