"use client";

import { useState } from "react";
import { Icon, PageHeader } from "@/components/ui";
import { useAdmin } from "../AdminStore";

const SLOTS = [
  { n: "Bosh sahifa banneri", f: "Display", sz: "728×90 / 320×100", w: "Hero ostida", p: "home" },
  { n: "Katalog bloki", f: "Display", sz: "300×250", w: "Har 12-kartochkadan keyin", p: "grid" },
  { n: "O'yin ostidagi blok", f: "Display", sz: "728×90", w: "O'yin maydonidan tashqarida", p: "player" },
  { n: "Qo'shimcha urinish", f: "Rewarded", sz: "Video", w: "Faqat foydalanuvchi ixtiyori bilan", p: "rew" },
  { n: "Raund oralig'i", f: "Interstitial", sz: "To'liq ekran", w: "Faqat tabiiy tanaffusda", p: "int" },
  { n: "Hamkor homiyligi", f: "Sponsorship", sz: "Banner + logo", w: "Tekshirilgan hamkorlar", p: "sp" },
];

function Preview({ p }: { p: string }) {
  if (p === "rew")
    return (
      <div style={{ background: "rgba(0,0,0,.25)", borderRadius: 12, padding: 12, fontSize: 12.5 }}>
        Qo&apos;shimcha urinish uchun reklama ko&apos;rasizmi?
        <div className="row" style={{ marginTop: 8 }}>
          <span className="btn sm pri" style={{ minHeight: 32 }}>Ko&apos;rish</span>
          <span className="btn sm" style={{ minHeight: 32 }}>Yo&apos;q</span>
        </div>
      </div>
    );
  return <div className="ad" style={{ minHeight: p === "grid" ? 110 : p === "int" ? 100 : 64 }}>{p === "int" ? "Raund tugadi · reklama" : "Reklama"}</div>;
}

function BlockList({ title, items, setItems, placeholder }: { title: string; items: string[]; setItems: React.Dispatch<React.SetStateAction<string[]>>; placeholder: string }) {
  const [v, setV] = useState("");
  return (
    <div className="box">
      <h3>{title}</h3>
      <div className="chips">
        {items.map((c) => (
          <span key={c} className="chp">
            {c}
            <button onClick={() => setItems((x) => x.filter((y) => y !== c))} aria-label={`${c} ni olib tashlash`} style={{ display: "grid", placeItems: "center" }}><Icon name="x" /></button>
          </span>
        ))}
      </div>
      <form
        className="row"
        style={{ marginTop: 14 }}
        onSubmit={(e) => {
          e.preventDefault();
          const t = v.trim();
          if (t && !items.includes(t)) setItems((x) => [...x, t]);
          setV("");
        }}
      >
        <input className="inp" style={{ flex: 1, minWidth: 160 }} placeholder={placeholder} value={v} onChange={(e) => setV(e.target.value)} aria-label={placeholder} />
        <button className="btn sm" type="submit">Qo&apos;shish</button>
      </form>
    </div>
  );
}

export default function Ads() {
  const { blockedCats, setBlockedCats, blockedDomains, setBlockedDomains } = useAdmin();
  return (
    <>
      <PageHeader eyebrow="Admin" title="Reklama" desc="Reklama o'rinlari va cheklovlar. Haqiqiy tarmoq ulanmagan.">
        <span className="tag">SDK ulanmagan</span>
      </PageHeader>
      <div className="three">
        {SLOTS.map((s) => (
          <div className="box" key={s.n}>
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}><b>{s.n}</b><span className="pill b">{s.f}</span></div>
            <Preview p={s.p} />
            <dl className="kv" style={{ marginTop: 14 }}>
              <dt>O&apos;lcham</dt><dd>{s.sz}</dd>
              <dt>Joy</dt><dd>{s.w}</dd>
              <dt>Holat</dt><dd><span className="pill n">Mockup</span></dd>
            </dl>
          </div>
        ))}
      </div>
      <div className="two">
        <BlockList title="Bloklangan toifalar" items={blockedCats} setItems={setBlockedCats} placeholder="Yangi toifa" />
        <BlockList title="Bloklangan domenlar" items={blockedDomains} setItems={setBlockedDomains} placeholder="domen.uz" />
      </div>
      <div className="alert"><Icon name="shield" /><div>Reklama tarmog&apos;i 18+ kontentni 100% bloklashni kafolatlamaydi, shuning uchun cheklovlar qo&apos;lda tekshiruv bilan birga ishlatiladi.</div></div>
    </>
  );
}
