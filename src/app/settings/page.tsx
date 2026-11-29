"use client";

import { Keys, PageHeader } from "@/components/ui";
import { useStore } from "@/lib/store";

export default function Settings() {
  const { settings, setSetting, clearLocal, toast } = useStore();
  const tg = (k: keyof typeof settings, t: string, s: string) => (
    <div className="li">
      <div className="grow"><b>{t}</b><div className="muted" style={{ fontSize: 13 }}>{s}</div></div>
      <button className={`tg ${settings[k] ? "on" : ""}`} role="switch" aria-checked={settings[k]} aria-label={t} onClick={() => setSetting(k, !settings[k])} />
    </div>
  );
  return (
    <>
      <PageHeader eyebrow="Sozlash" title="Sozlamalar" />
      <div className="two">
        <div className="box"><h3>Umumiy</h3><div className="list">{tg("sound", "Ovoz", "O'yin va interfeys tovushlari")}{tg("big", "Katta tugmalar", "Teginish uchun qulay")}{tg("still", "Animatsiyani kamaytirish", "Harakatlarni o'chiradi")}</div></div>
        <div className="box">
          <h3>Boshqaruv</h3>
          <div className="ctrl">
            <div className="p1"><small>1-o&apos;yinchi</small><Keys keys={["W", "A", "S", "D", "Space"]} /></div>
            <div className="p2"><small>2-o&apos;yinchi</small><Keys keys={["↑", "←", "↓", "→", "Enter"]} /></div>
          </div>
        </div>
      </div>
      <div className="two">
        <div className="box"><h3>Saqlash</h3><p className="muted" style={{ marginBottom: 14 }}>Sevimlilar va so&apos;nggi o&apos;yinlar shu brauzerda saqlanadi.</p><button className="btn dang" onClick={() => { clearLocal(); toast("Tozalandi"); }}>Mahalliy ma&apos;lumotni tozalash</button></div>
        <div className="box"><h3>Akkaunt</h3><p className="muted" style={{ marginBottom: 14 }}>Hozir shaxsiy ma&apos;lumot yig&apos;ilmaydi.</p><div className="row"><button className="btn" disabled>Kirish</button><span className="tag">Not connected</span></div></div>
      </div>
    </>
  );
}
