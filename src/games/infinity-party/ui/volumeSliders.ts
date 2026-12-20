import type * as Phaser from "phaser";
import { isMuted, music, musicVolume, setMuted, setMusicVolume, setSoundVolume, soundVolume } from "../core/sfx";

export function volumeSliders(scene: Phaser.Scene, modal: Phaser.GameObjects.Container) {
  const canvas = scene.game.canvas;
  const host = canvas.parentElement;
  if (!host) return;
  const controls = document.createElement("div");
  controls.className = "party-volume";
  const channels = [
    { label: "Ovoz", icon: "speaker", get: soundVolume, set: setSoundVolume, toggle: () => setMuted(!isMuted()) },
    { label: "Musiqa", icon: "music", get: musicVolume, set: setMusicVolume, toggle: () => music.setOff(!music.isOff()) },
  ];
  for (const channel of channels) {
    const row = document.createElement("div");
    row.className = "party-volume-row";
    const mute = document.createElement("button");
    mute.type = "button";
    mute.className = "party-volume-mute";
    const icon = document.createElement("img");
    icon.src = `/party/ui/${channel.icon}.png`;
    icon.alt = "";
    mute.append(icon);
    const label = document.createElement("label");
    const caption = document.createElement("span");
    caption.textContent = channel.label;
    const level = document.createElement("output");
    const control = document.createElement("input");
    control.type = "range";
    control.min = "0";
    control.max = "100";
    control.step = "1";
    const refresh = () => {
      const value = channel.get();
      control.valueAsNumber = value;
      level.textContent = `${value}%`;
      row.style.setProperty("--level", `${value}%`);
      mute.setAttribute("aria-pressed", String(value === 0));
      mute.setAttribute("aria-label", `${channel.label}: ${value === 0 ? "yoqish" : "o‘chirish"}`);
    };
    refresh();
    mute.onclick = () => { channel.toggle(); refresh(); };
    control.oninput = () => { channel.set(control.valueAsNumber); refresh(); };
    // Native focus and keyboard handling belong to the slider while it is active.
    row.addEventListener("keydown", (event) => { if (event.key !== "Escape") event.stopPropagation(); });
    label.append(caption, control);
    row.append(mute, label, level);
    controls.append(row);
  }
  host.append(controls);
  const sync = () => {
    const bounds = canvas.getBoundingClientRect();
    const parent = host.getBoundingClientRect();
    const scale = bounds.width / 1280;
    controls.style.left = `${bounds.left - parent.left + 358 * scale}px`;
    controls.style.top = `${bounds.top - parent.top + 212 * scale}px`;
    controls.style.transform = `scale(${scale})`;
  };
  const observer = new ResizeObserver(sync);
  observer.observe(host);
  observer.observe(canvas);
  scene.scale.on("resize", sync);
  sync();
  const cleanup = () => {
    observer.disconnect();
    scene.scale.off("resize", sync);
    controls.remove();
  };
  modal.once("destroy", cleanup);
  return controls;
}
