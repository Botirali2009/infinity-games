"use client";

import { useEffect, useMemo, useState } from "react";
import { qrSvg } from "@/lib/cover";
import { GAMES, getGame } from "@/lib/games";
import { useStore } from "@/lib/store";

const roomCode = () => {
  const c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 4 }, () => c[Math.floor(Math.random() * c.length)]).join("");
};

export default function Modals() {
  const { modal, openModal, toast } = useStore();
  const close = () => openModal(null);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && openModal(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal, openModal]);

  if (!modal) return null;
  return (
    <div className="mod-b" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="mod" role="dialog" aria-modal="true">
        {modal.type === "room" && <Room initial={modal.gameId} onClose={close} />}
        {modal.type === "join" && (
          <>
            <div className="eyebrow">LAN · Hotspot</div>
            <h2>Xonaga qo&apos;shilish</h2>
            <div className="f">
              <label htmlFor="jc">Xona kodi</label>
              <input
                id="jc"
                className="inp"
                maxLength={4}
                placeholder="K7QP"
                style={{ textTransform: "uppercase", letterSpacing: ".3em", fontFamily: "var(--display)", fontSize: 28, fontWeight: 900, minHeight: 64, textAlign: "center" }}
              />
            </div>
            <p className="muted" style={{ fontSize: 13 }}>Yoki do&apos;stingizning QR kodini skanerlang (keyingi bosqich).</p>
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button className="btn" onClick={close}>Bekor qilish</button>
              <button className="btn pri" onClick={() => toast("Demo: tarmoq ulanmagan")}>Qo&apos;shilish</button>
            </div>
          </>
        )}
        {modal.type === "report" && <Report gameId={modal.gameId} onClose={close} onSent={() => toast("Shikoyat qabul qilindi (demo)")} />}
      </div>
    </div>
  );
}

function Room({ initial, onClose }: { initial?: string; onClose: () => void }) {
  const hosts = GAMES.filter((g) => g.modes.includes("LAN") || g.modes.includes("Online"));
  const [sel, setSel] = useState(initial && hosts.some((h) => h.id === initial) ? initial : hosts[0].id);
  const [code] = useState(roomCode);
  const qr = useMemo(() => qrSvg(code + sel), [code, sel]);
  return (
    <>
      <div className="eyebrow">LAN · Hotspot</div>
      <h2>Xona yaratish</h2>
      <div className="f">
        <label htmlFor="rg">O&apos;yin</label>
        <select id="rg" value={sel} onChange={(e) => setSel(e.target.value)}>
          {hosts.map((g) => (
            <option key={g.id} value={g.id}>{g.title}</option>
          ))}
        </select>
      </div>
      <div className="code" aria-label="Xona kodi"><span>{code}</span></div>
      <div className="row" style={{ justifyContent: "center" }} dangerouslySetInnerHTML={{ __html: qr }} />
      <div className="list">
        <div className="li"><span className="av">1</span><span className="grow"><b>Siz</b> · Player 1</span><span className="pill g">Tayyor</span></div>
        <div className="li"><span className="av" style={{ background: "rgba(255,255,255,.08)", color: "var(--muted)" }}>2</span><span className="grow muted">Player 2 kutilmoqda…</span><span className="pill n">Bo&apos;sh</span></div>
      </div>
      <p className="muted" style={{ fontSize: 13 }}>Namuna: haqiqiy LAN ulanish keyingi bosqichda.</p>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button className="btn" onClick={onClose}>Yopish</button>
        <button className="btn pri" disabled>Boshlash</button>
      </div>
    </>
  );
}

function Report({ gameId, onClose, onSent }: { gameId: string; onClose: () => void; onSent: () => void }) {
  const g = getGame(gameId);
  return (
    <form
      style={{ display: "flex", flexDirection: "column", gap: 16 }}
      onSubmit={(e) => {
        e.preventDefault();
        onClose();
        onSent();
      }}
    >
      <h2>Shikoyat</h2>
      <p className="muted">{g?.title}</p>
      <div className="f">
        <label htmlFor="rt">Turi</label>
        <select id="rt">
          <option>O&apos;yin xatosi</option>
          <option>Nomaqbul kontent</option>
          <option>Mualliflik huquqi</option>
          <option>Boshqa</option>
        </select>
      </div>
      <div className="f">
        <label htmlFor="rx">Izoh</label>
        <textarea id="rx" className="inp" placeholder="Nima bo'ldi?" />
      </div>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button type="button" className="btn" onClick={onClose}>Bekor qilish</button>
        <button className="btn pri" type="submit">Yuborish</button>
      </div>
    </form>
  );
}
