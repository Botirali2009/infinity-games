import * as Phaser from "phaser";
import { music } from "../core/sfx";
import { CHARACTERS, type CharacterId } from "../config/characters";
import { recordLocal, recordTour, type MatchRow } from "../core/stats";
import { HumanInput, type MatchConfig } from "../core/match";
import { FONT } from "../ui/button";
import { stream } from "./net";
import { hostUi, noSync, onlineSession, remoteInput } from "./session";

/**
 * Onlayn o'yin ekranini uzatish ("ko'zgu").
 *
 * Host o'yinni oddiygidek o'ynaydi. HostSync har 50 ms da faol sahnadagi barcha ko'rinadigan obyektlarni
 * (rasm, matn, shakl, chizma, konteyner) o'qiydi va faqat o'zgargan xususiyatlarni yuboradi; har 2 soniyada
 * to'liq holat (keyframe) ishonchli kanal orqali ketadi. Mehmonning MirrorScene'i shu ma'lumotdan ekranni
 * qayta quradi va harakatni silliqlaydi. Mehmonning tugmalari hostga boradi va u yerda P2..P4 bo'lib o'ynaydi.
 * Shu tufayli har bir mini-o'yinni alohida tarmoqqa moslash shart emas.
 */


type Rec = Record<string, unknown> & { i: number };
const SKIP_SCENES = new Set(["Boot", "Preload", "Mirror"]);
const rd = (v: number) => Math.round(v * 10) / 10;
const rd3 = (v: number) => Math.round(v * 1000) / 1000;

function hashBuf(b: number[]) {
  let h = b.length;
  for (let i = 0; i < b.length; i++) {
    const v = b[i];
    h = (h * 31 + (typeof v === "number" ? Math.round(v * 100) : 7)) | 0;
  }
  return h;
}

type AnyGO = Phaser.GameObjects.GameObject & Record<string, unknown>;

function fillStroke(o: AnyGO, r: Record<string, unknown>) {
  r.fc = o.fillColor;
  r.fa = rd3(o.fillAlpha as number);
  r.if = o.isFilled ? 1 : 0;
  r.sc = o.strokeColor;
  r.sa = rd3(o.strokeAlpha as number);
  r.lw = o.lineWidth;
  r.is = o.isStroked ? 1 : 0;
}

/** Obyektning uzatiladigan xususiyatlari (tekis obyekt). null — uzatilmaydi. */
function propsOf(o: AnyGO): Record<string, unknown> | null {
  const t = o.type as string;
  const r: Record<string, unknown> = {
    t,
    x: rd(o.x as number),
    y: rd(o.y as number),
    r: rd3((o.rotation as number) ?? 0),
    sx: rd3((o.scaleX as number) ?? 1),
    sy: rd3((o.scaleY as number) ?? 1),
    a: rd3((o.alpha as number) ?? 1),
    v: o.visible ? 1 : 0,
    d: o.depth,
    fx: o.scrollFactorX,
    fy: o.scrollFactorY,
  };
  if (typeof o.originX === "number") {
    r.ox = rd3(o.originX as number);
    r.oy = rd3(o.originY as number);
  }
  switch (t) {
    case "Image":
    case "Sprite": {
      const tex = o.texture as Phaser.Textures.Texture;
      r.k = tex.key;
      r.f = (o.frame as Phaser.Textures.Frame).name;
      r.fl = (o.flipX ? 1 : 0) | (o.flipY ? 2 : 0);
      r.tn = o.isTinted ? o.tintTopLeft : -1;
      break;
    }
    case "TileSprite":
      r.k = (o.texture as Phaser.Textures.Texture).key;
      r.w = o.width;
      r.h = o.height;
      r.tx = rd(o.tilePositionX as number);
      r.ty = rd(o.tilePositionY as number);
      r.tsx = rd3(o.tileScaleX as number);
      r.tsy = rd3(o.tileScaleY as number);
      break;
    case "Text":
      r.tx = o.text;
      r.st = JSON.stringify((o.style as Phaser.GameObjects.TextStyle).toJSON());
      break;
    case "Rectangle":
      r.w = o.width;
      r.h = o.height;
      fillStroke(o, r);
      break;
    case "Arc":
      r.rad = o.radius;
      r.a0 = o.startAngle;
      r.a1 = o.endAngle;
      fillStroke(o, r);
      break;
    case "Ellipse":
      r.w = o.width;
      r.h = o.height;
      fillStroke(o, r);
      break;
    case "Graphics":
      r.gh = hashBuf(o.commandBuffer as number[]);
      break;
    case "Container":
      break;
    default:
      return null;
  }
  return r;
}

/* ====================== HOST ====================== */

/** Hozirgi host sinxronizatori (OnlineWait sahnasi va internet belgisi o'qiydi) */
export let hostSync: HostSync | null = null;
/** Mehmon: hostdan oxirgi xabar kelgan payt (performance.now) */
export const mirrorClock = { last: 0, started: 0 };

export class HostSync {
  /** mehmonlarning yuklanish foizi (socket id → 0..100) */
  readonly loads = new Map<string, number>();
  /** mehmondan oxirgi tugma xabari kelgan payt */
  readonly lastIn = new Map<string, number>();
  private lastSend = 0;
  private ids = new WeakMap<object, number>();
  private next = 1;
  private last = new Map<number, Record<string, unknown>>();
  private sceneKey = "";
  private acc = 0;
  private lastKey = 0;
  private wantKey = true;
  private offs: (() => void)[] = [];

  constructor(private game: Phaser.Game) {
    hostSync = this; // eslint-disable-line @typescript-eslint/no-this-alias
    game.events.on(Phaser.Core.Events.POST_RENDER, this.onFrame, this);
    stream.event({ type: "hello" });
    this.offs.push(
      stream.on("input", (p) => {
        const m = p as { from: string; x: number; y: number; a: boolean; j: boolean; t: boolean };
        const slot = onlineSession.get()?.slotOf[m.from];
        if (slot) remoteInput[slot] = { x: m.x, y: m.y, a: m.a, j: m.j, t: m.t };
        this.lastIn.set(m.from, performance.now());
      }),
      stream.on("match:left", (p) => {
        const slot = onlineSession.get()?.slotOf[(p as { id: string }).id];
        if (slot) remoteInput[slot] = { x: 0, y: 0, a: false, j: false, t: false };
        this.loads.set((p as { id: string }).id, -1);
      }),
      // mehmon qayta ulandi: yangi socket id eski joyini oladi
      stream.on("match:swap", (p) => {
        const { from, to } = p as { from: string; to: string };
        const sess = onlineSession.get();
        if (!sess || !sess.slotOf[from]) return;
        sess.slotOf[to] = sess.slotOf[from];
        delete sess.slotOf[from];
        this.loads.set(to, 100);
        this.loads.delete(from);
        this.lastIn.delete(from);
        this.wantKey = true;
      }),
      stream.on("guest", (p) => {
        const m = p as { type: string; key?: string; from: string; p?: number };
        if (m.type === "load") {
          if (this.loads.get(m.from) !== -1) this.loads.set(m.from, m.p ?? 0);
        } else if (m.type === "key") this.wantKey = true;
        else if (m.type === "tex" && m.key && this.game.textures.exists(m.key)) {
          try {
            const data = this.game.textures.getBase64(m.key);
            if (data) stream.event({ type: "tex", key: m.key, data });
          } catch {
            /* rasmni o'qib bo'lmadi */
          }
        }
      }),
    );
  }

  destroy() {
    if (hostSync === this) hostSync = null;
    this.game.events.off(Phaser.Core.Events.POST_RENDER, this.onFrame, this);
    this.offs.forEach((f) => f());
  }

  private idOf(o: object) {
    let id = this.ids.get(o);
    if (!id) {
      id = this.next++;
      this.ids.set(o, id);
    }
    return id;
  }

  private onFrame() {
    if (!this.game.scene) return;
    const now = performance.now();
    if (now - this.acc < 50) return;
    this.acc = now;
    const scene = this.game.scene.getScenes(true).find((s) => !SKIP_SCENES.has(s.scene.key));
    if (!scene) {
      // host hali yuklayapti: mehmon aloqa borligini bilishi uchun bo'sh xabar
      if (now - this.lastSend > 400) {
        this.lastSend = now;
        stream.snapshot({ s: "", o: [] });
      }
      return;
    }
    const key = scene.scene.key;
    const full = this.wantKey || key !== this.sceneKey || now - this.lastKey > 2000;
    if (key !== this.sceneKey) {
      this.sceneKey = key;
      this.last.clear();
    }
    const seen = new Set<number>();
    const out: Rec[] = [];
    const walk = (list: Phaser.GameObjects.GameObject[], parent: number) => {
      for (const go of list) {
        if (noSync.has(go)) continue;
        const o = go as AnyGO;
        const p = propsOf(o);
        if (!p) continue;
        const id = this.idOf(go);
        seen.add(id);
        p.p = parent;
        const prev = this.last.get(id);
        if (full || !prev) {
          const rec: Rec = { i: id, ...p };
          if (p.t === "Graphics") rec.cb = [...(o.commandBuffer as number[])];
          if (p.t === "Text") rec.st = JSON.parse(p.st as string);
          out.push(rec);
        } else {
          let rec: Rec | null = null;
          for (const k in p) {
            if (p[k] !== prev[k]) {
              rec ??= { i: id };
              rec[k] = k === "st" ? JSON.parse(p.st as string) : p[k];
            }
          }
          if (rec) {
            if (rec.gh !== undefined) rec.cb = [...(o.commandBuffer as number[])];
            out.push(rec);
          }
        }
        this.last.set(id, p);
        if (go instanceof Phaser.GameObjects.Container) walk(go.list, id);
      }
    };
    walk(scene.children.list, 0);
    const removed: number[] = [];
    for (const id of this.last.keys())
      if (!seen.has(id)) {
        removed.push(id);
        this.last.delete(id);
      }
    const cam = scene.cameras.main;
    let w = false;
    for (const o of hostUi) if ((o as Phaser.GameObjects.Container).scene === scene && (o as Phaser.GameObjects.Container).visible) w = true;
    const msg = { s: key, c: [rd(cam.scrollX), rd(cam.scrollY), rd3(cam.zoom)], o: out, x: removed.length ? removed : undefined, w: w ? 1 : undefined };
    if (full) {
      this.wantKey = false;
      this.lastKey = now;
      this.lastSend = now;
      stream.event({ type: "kf", ...msg });
    } else if (out.length || removed.length || now - this.lastSend > 400) {
      // o'zgarish bo'lmasa ham ~0.4 s da bir "tirikman" xabari: mehmon internet holatini shundan biladi
      this.lastSend = now;
      stream.snapshot(msg);
    }
  }
}

/* ====================== MEHMON ====================== */

interface Mirror {
  o: Phaser.GameObjects.GameObject & Record<string, unknown>;
  t: string;
  tx: number;
  ty: number;
  tr: number;
  k?: string;
  f?: string | number;
}

/** Mehmon ekrani: hostdan kelgan holatni ko'rsatadi, tugmalarni yuboradi. */
export class MirrorScene extends Phaser.Scene {
  private objs = new Map<number, Mirror>();
  private sceneKey = "";
  private input2!: HumanInput;
  private offs: (() => void)[] = [];
  private lastMsg = 0;
  private lastSent = "";
  private lastSentAt = 0;
  private sendAcc = 0;
  private cam = { x: 0, y: 0, z: 1 };
  private waiting!: Phaser.GameObjects.Container;
  private asked = new Set<string>();
  private keyAskAt = 0;
  private hint!: Phaser.GameObjects.Container;
  private hintText!: Phaser.GameObjects.Text;
  private hostWait = false;
  private loadAcc = 0;

  constructor() {
    super("Mirror");
  }

  create() {
    this.offs = [];
    this.objs.clear();
    this.sceneKey = "";
    this.asked.clear();
    const sess = onlineSession.get();
    music.forGame(sess?.game ?? "Mirror");
    const me = CHARACTERS.find((c) => c.id === sess?.me) ?? CHARACTERS[0];
    const cfg = { game: sess?.game ?? "sumo-push", difficulty: "medium", humans: [me.id], mode: "solo", p1: me.id, p2: me.id } as MatchConfig;
    this.input2 = new HumanInput(this, cfg, () => {}, [me]);

    this.waiting = this.add.container(640, 360).setDepth(10000);
    this.waiting.add(this.add.rectangle(0, 0, 520, 120, 0x1a1033, 0.92).setStrokeStyle(4, 0x9b5cff));
    this.waiting.add(this.add.text(0, 0, "Xona egasining ekrani kutilmoqda", { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5));

    // pastda: xona egasi bosadigan oynalarda ogohlantirish
    this.hint = this.add.container(640, 668).setDepth(10001).setVisible(false);
    this.hintText = this.add.text(0, 0, "", { fontFamily: FONT, fontSize: "20px", fontStyle: "900", color: "#1a1033" }).setOrigin(0.5);
    const hbg = this.add.rectangle(0, 0, 10, 46, 0xffc93c).setStrokeStyle(4, 0x1a1033);
    this.hint.add([hbg, this.hintText]);
    this.hint.setData("bg", hbg);
    mirrorClock.last = 0;
    mirrorClock.started = performance.now();
    this.loadAcc = 0;

    this.offs.push(
      stream.on("snapshot", (p) => this.apply(p as Msg, false)),
      stream.on("event", (p) => {
        const m = p as { type: string } & Msg & { key?: string; data?: string };
        if (m.type === "hello") stream.guest({ type: "load", p: 100 });
        else if (m.type === "result" || m.type === "tour") this.recordFromHost(m as unknown as HostResult);
        else if (m.type === "kf") this.apply(m, true);
        else if (m.type === "tex" && m.key && m.data) this.addTexture(m.key, m.data);
      }),
    );
    stream.guest({ type: "key" });
    stream.guest({ type: "load", p: 100 });
    const off = () => {
      this.offs.forEach((f) => f());
      this.offs = [];
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
    this.events.once(Phaser.Scenes.Events.DESTROY, off);
    this.game.events.once(Phaser.Core.Events.DESTROY, off);
  }

  /** xona egasi yuborgan natija: shu qurilma statistikasiga "siz" sifatida yoziladi */
  private recordFromHost(m: HostResult) {
    const sess = onlineSession.get();
    const meSlot = sess ? sess.humans.indexOf(sess.me) + 1 : 0;
    if (m.type === "result" && Array.isArray(m.rows)) recordLocal(m.game, m.rows.slice(0, 4), { meSlot, online: true, tour: !!m.tour });
    else if (m.type === "tour" && m.champ) recordTour(m.champ, m.h ?? 0, meSlot);
  }

  private addTexture(key: string, data: string) {
    if (!this.sys.isActive() || this.textures.exists(key)) return;
    this.textures.once(`addtexture-${key}`, () => {
      if (!this.sys.isActive()) return;
      for (const m of this.objs.values())
        if (m.k === key && (m.t === "Image" || m.t === "Sprite" || m.t === "TileSprite")) {
          (m.o as unknown as Phaser.GameObjects.Image).setTexture(key, m.t === "TileSprite" ? undefined : m.f);
        }
    });
    this.textures.addBase64(key, data);
  }

  private tex(key: string) {
    if (this.textures.exists(key)) return key;
    if (!this.asked.has(key)) {
      this.asked.add(key);
      stream.guest({ type: "tex", key });
    }
    return "__WHITE";
  }

  private clear() {
    for (const m of this.objs.values()) m.o.destroy();
    this.objs.clear();
  }

  private askKey() {
    const now = performance.now();
    if (now - this.keyAskAt < 800) return;
    this.keyAskAt = now;
    stream.guest({ type: "key" });
  }

  private create1(r: Rec): Mirror | null {
    const t = r.t as string;
    let o: Phaser.GameObjects.GameObject;
    switch (t) {
      case "Image":
      case "Sprite":
        o = this.add.image(0, 0, this.tex(r.k as string), this.textures.exists(r.k as string) ? (r.f as string) : undefined);
        break;
      case "TileSprite":
        o = this.add.tileSprite(0, 0, (r.w as number) || 1, (r.h as number) || 1, this.tex(r.k as string));
        break;
      case "Text":
        o = this.add.text(0, 0, (r.tx as string) ?? "", (r.st as Phaser.Types.GameObjects.Text.TextStyle) ?? {});
        break;
      case "Rectangle":
        o = this.add.rectangle(0, 0, (r.w as number) || 1, (r.h as number) || 1);
        break;
      case "Arc":
        o = this.add.arc(0, 0, (r.rad as number) || 1, (r.a0 as number) ?? 0, (r.a1 as number) ?? 360);
        break;
      case "Ellipse":
        o = this.add.ellipse(0, 0, (r.w as number) || 1, (r.h as number) || 1);
        break;
      case "Graphics":
        o = this.add.graphics();
        break;
      case "Container":
        o = this.add.container(0, 0);
        break;
      default:
        return null;
    }
    const m: Mirror = { o: o as Mirror["o"], t, tx: (r.x as number) ?? 0, ty: (r.y as number) ?? 0, tr: (r.r as number) ?? 0 };
    const parent = r.p ? this.objs.get(r.p as number) : undefined;
    if (r.p && !parent) {
      o.destroy();
      this.askKey();
      return null;
    }
    if (parent) (parent.o as unknown as Phaser.GameObjects.Container).add(o);
    return m;
  }

  private update1(m: Mirror, r: Rec, snap: boolean) {
    const o = m.o as unknown as Phaser.GameObjects.Image & Phaser.GameObjects.Text & Phaser.GameObjects.Rectangle & Phaser.GameObjects.Arc & Phaser.GameObjects.TileSprite & Phaser.GameObjects.Graphics;
    if (r.x !== undefined) m.tx = r.x as number;
    if (r.y !== undefined) m.ty = r.y as number;
    if (r.r !== undefined) m.tr = r.r as number;
    if (snap) o.setPosition(m.tx, m.ty).setRotation(m.tr);
    if (r.sx !== undefined || r.sy !== undefined) o.setScale((r.sx as number) ?? o.scaleX, (r.sy as number) ?? o.scaleY);
    if (r.a !== undefined) o.setAlpha(r.a as number);
    if (r.v !== undefined) o.setVisible(!!r.v);
    if (r.d !== undefined) o.setDepth(r.d as number);
    if ((r.fx !== undefined || r.fy !== undefined) && o.setScrollFactor) o.setScrollFactor((r.fx as number) ?? o.scrollFactorX, (r.fy as number) ?? o.scrollFactorY);
    if ((r.ox !== undefined || r.oy !== undefined) && typeof o.setOrigin === "function") o.setOrigin((r.ox as number) ?? o.originX, (r.oy as number) ?? o.originY);
    switch (m.t) {
      case "Image":
      case "Sprite":
        if (r.k !== undefined || r.f !== undefined) {
          m.k = (r.k as string) ?? m.k;
          m.f = (r.f as string) ?? m.f;
          const key = this.tex(m.k!);
          o.setTexture(key, key === m.k ? m.f : undefined);
        }
        if (r.fl !== undefined) o.setFlip(((r.fl as number) & 1) > 0, ((r.fl as number) & 2) > 0);
        if (r.tn !== undefined) {
          if ((r.tn as number) >= 0) o.setTint(r.tn as number);
          else o.clearTint();
        }
        break;
      case "TileSprite":
        if (r.k !== undefined) {
          m.k = r.k as string;
          o.setTexture(this.tex(m.k));
        }
        if (r.w !== undefined || r.h !== undefined) o.setSize((r.w as number) ?? o.width, (r.h as number) ?? o.height);
        if (r.tx !== undefined) o.tilePositionX = r.tx as number;
        if (r.ty !== undefined) o.tilePositionY = r.ty as number;
        if (r.tsx !== undefined || r.tsy !== undefined) o.setTileScale((r.tsx as number) ?? o.tileScaleX, (r.tsy as number) ?? o.tileScaleY);
        break;
      case "Text":
        if (r.st !== undefined) o.setStyle(r.st as Phaser.Types.GameObjects.Text.TextStyle);
        if (r.tx !== undefined) o.setText(r.tx as string);
        break;
      case "Rectangle":
      case "Ellipse":
        if (r.w !== undefined || r.h !== undefined) o.setSize((r.w as number) ?? o.width, (r.h as number) ?? o.height);
        this.shape(o, r);
        break;
      case "Arc":
        if (r.rad !== undefined) o.setRadius(r.rad as number);
        if (r.a0 !== undefined) o.setStartAngle(r.a0 as number);
        if (r.a1 !== undefined) o.setEndAngle(r.a1 as number);
        this.shape(o, r);
        break;
      case "Graphics":
        if (Array.isArray(r.cb)) (o as unknown as { commandBuffer: number[] }).commandBuffer = r.cb as number[];
        break;
    }
  }

  private shape(o: Phaser.GameObjects.Shape, r: Rec) {
    if (r.fc !== undefined || r.fa !== undefined || r.if !== undefined) {
      if (r.if === 0) o.isFilled = false;
      else o.setFillStyle((r.fc as number) ?? o.fillColor, (r.fa as number) ?? o.fillAlpha);
    }
    if (r.sc !== undefined || r.sa !== undefined || r.lw !== undefined || r.is !== undefined) {
      if (r.is === 0) o.isStroked = false;
      else o.setStrokeStyle((r.lw as number) ?? o.lineWidth, (r.sc as number) ?? o.strokeColor, (r.sa as number) ?? o.strokeAlpha);
    }
  }

  private apply(msg: Msg, full: boolean) {
    if (!this.sys.isActive()) return;
    if (!msg.s) {
      mirrorClock.last = performance.now();
      return;
    }
    if (msg.s !== this.sceneKey) {
      if (!full) return this.askKey();
      this.clear();
      this.sceneKey = msg.s;
    }
    this.lastMsg = performance.now();
    mirrorClock.last = this.lastMsg;
    this.waiting.setVisible(false);
    this.hostWait = !!msg.w;
    if (full) {
      const keep = new Set(msg.o.map((r) => r.i));
      for (const [id, m] of this.objs)
        if (!keep.has(id)) {
          m.o.destroy();
          this.objs.delete(id);
        }
    }
    for (const r of msg.o) {
      let m = this.objs.get(r.i);
      let created = false;
      if (!m) {
        if (!r.t) {
          this.askKey();
          continue;
        }
        const nm = this.create1(r);
        if (!nm) continue;
        m = nm;
        this.objs.set(r.i, m);
        created = true;
      }
      this.update1(m, r, created);
    }
    for (const id of msg.x ?? []) {
      const m = this.objs.get(id);
      if (m) {
        m.o.destroy();
        this.objs.delete(id);
      }
    }
    if (msg.c) this.cam = { x: msg.c[0], y: msg.c[1], z: msg.c[2] };
    if (full) this.cameras.main.setScroll(this.cam.x, this.cam.y).setZoom(this.cam.z);
  }

  update(_t: number, dms: number) {
    const k = 1 - Math.exp(-Math.min(dms, 100) / 1000 * 16);
    for (const m of this.objs.values()) {
      const o = m.o as unknown as Phaser.GameObjects.Components.Transform;
      if (Math.abs(m.tx - o.x) > 160 || Math.abs(m.ty - o.y) > 160) o.setPosition(m.tx, m.ty);
      else o.setPosition(o.x + (m.tx - o.x) * k, o.y + (m.ty - o.y) * k);
      o.setRotation(o.rotation + Phaser.Math.Angle.Wrap(m.tr - o.rotation) * k);
    }
    const cam = this.cameras.main;
    cam.setScroll(cam.scrollX + (this.cam.x - cam.scrollX) * k, cam.scrollY + (this.cam.y - cam.scrollY) * k);
    if (cam.zoom !== this.cam.z) cam.setZoom(this.cam.z);

    // tugmalar: o'zgarganda yoki har 250 ms da
    this.sendAcc += dms;
    if (this.sendAcc >= 33) {
      this.sendAcc = 0;
      const v = this.input2.vec(1);
      const r = this.input2.read(1);
      const payload = { x: Math.round(v.x * 100) / 100, y: Math.round(v.y * 100) / 100, a: v.action, j: r.jump || (this.input2.isTouch && v.y < -0.5), t: this.input2.isTouch && !v.btn };
      const sig = JSON.stringify(payload);
      const now = performance.now();
      if (sig !== this.lastSent || now - this.lastSentAt > 250) {
        this.lastSent = sig;
        this.lastSentAt = now;
        stream.input(payload);
      }
    }
    // xona egasi kutayotgan bo'lsa (o'yin boshlanmagan) — "yuklandim" xabarini takrorlab turamiz
    this.loadAcc += dms;
    if (this.loadAcc > 1500 && (this.sceneKey === "" || this.sceneKey === "OnlineWait")) {
      this.loadAcc = 0;
      stream.guest({ type: "load", p: 100 });
    }
    const text =
      this.sceneKey === "OnlineWait"
        ? "Boshqa o'yinchilar yuklanmoqda"
        : this.sceneKey === "TourIntro" || this.sceneKey === "TourResults" || this.hostWait
          ? "Xona egasi davom ettiradi"
          : "";
    if (text !== this.hintText.text) {
      this.hintText.setText(text);
      (this.hint.getData("bg") as Phaser.GameObjects.Rectangle).setSize(this.hintText.width + 48, 46);
    }
    this.hint.setVisible(!!text);
    // uzoq vaqt hech narsa kelmasa
    if (this.lastMsg && performance.now() - this.lastMsg > 5000) this.waiting.setVisible(true);
  }
}

type HostResult =
  | { type: "result"; game: string; rows: MatchRow[]; tour?: boolean }
  | { type: "tour"; champ: CharacterId; h?: number };

interface Msg {
  w?: number;
  s: string;
  c?: number[];
  o: Rec[];
  x?: number[];
}

export interface NetHealth {
  level: "ok" | "slow" | "lost";
  /** host uchun: interneti sekin mehmonlar ismi */
  who: string[];
}

/** Internet holati: mehmon — hostdan xabar kelishi bo'yicha, host — mehmonlar tugmasi kelishi bo'yicha. */
export function netHealth(): NetHealth {
  const s = onlineSession.get();
  const now = performance.now();
  if (!s) return { level: "ok", who: [] };
  if (s.role === "guest") {
    const age = mirrorClock.last ? now - mirrorClock.last : now - mirrorClock.started;
    if (!mirrorClock.started) return { level: "ok", who: [] };
    return { level: age > 4000 ? "lost" : age > 900 ? "slow" : "ok", who: [] };
  }
  const who: string[] = [];
  let lost = 0;
  for (const [id, slot] of Object.entries(s.slotOf)) {
    if (slot === 1 || hostSync?.loads.get(id) === -1) continue;
    const t = hostSync?.lastIn.get(id);
    if (t === undefined) continue;
    const age = now - t;
    if (age > 1200) who.push(s.names[slot - 1] || `P${slot}`);
    if (age > 5000) lost++;
  }
  return { level: who.length ? (lost === who.length ? "lost" : "slow") : "ok", who };
}
