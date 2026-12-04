/**
 * Tank Battle xaritalari (20x11 katak). S po'lat (buzilmaydi), B g'isht (2 o'q), C quti (1 o'q, bonus tushishi mumkin),
 * G buta (yashirinish), W suv (tank o'tmaydi, o'q o'tadi), 1-4 boshlanish joylari.
 * Bayroq rejimida bayroqlar (1,5) va (18,5) kataklarda turadi: chap jamoa P1+P3, o'ng jamoa P2+P4.
 */

export interface TankZone {
  id: string;
  name: string;
  tile: string;
  /** pol rangi (xarita kichik ko'rinishi uchun) */
  floor: string;
  /** pol va devorlarni bo'yash */
  tint?: number;
  wallTint?: number;
  tex: { S: string; B: string; C: string; G: string };
  map: string[];
}

export const TANK_ZONES: TankZone[] = [
  {
    id: "dala", name: "DALA", tile: "td-tile-dirt", floor: "#8a6a45",
    tex: { S: "td-tank-steel", B: "td-tank-brick", C: "td-tank-crate", G: "td-tank-bush" },
    map: [
      "SSSSSSSSSSSSSSSSSSSS",
      "S3.......CC.......4S",
      "S.SS.BB......BB.SS.S",
      "S.S...C..GG..C...S.S",
      "S...BB...SS...BB...S",
      "S.C..G..CSSC..G..C.S",
      "S...BB...SS...BB...S",
      "S.S...C..GG..C...S.S",
      "S.SS.BB......BB.SS.S",
      "S1.......CC.......2S",
      "SSSSSSSSSSSSSSSSSSSS",
    ],
  },
  {
    id: "chol", name: "CHO'L", tile: "td-tile-sand", floor: "#d8b878",
    tex: { S: "tz-desert-steel", B: "tz-desert-brick", C: "tz-desert-crate", G: "tz-desert-bush" },
    map: [
      "SSSSSSSSSSSSSSSSSSSS",
      "S3....G......G....4S",
      "S..C.....GG.....C..S",
      "S.GG..C......C..GG.S",
      "S.....BB....BB.....S",
      "S..CG....GG....GC..S",
      "S.....BB....BB.....S",
      "S.GG..C......C..GG.S",
      "S..C.....GG.....C..S",
      "S1....G......G....2S",
      "SSSSSSSSSSSSSSSSSSSS",
    ],
  },
  {
    id: "shahar", name: "SHAHAR", tile: "td-tile-concrete", floor: "#7c7c88", tint: 0x8f8f9c,
    tex: { S: "tz-city-steel", B: "tz-city-brick", C: "tz-city-crate", G: "tz-city-bush" },
    map: [
      "SSSSSSSSSSSSSSSSSSSS",
      "S3..B.S......S.B..4S",
      "S.BB..S.BBBB.S..BB.S",
      "S.B....G....G.C..B.S",
      "S...SSBB.SS.BBSS...S",
      "S.C......SS......C.S",
      "S...SSBB.SS.BBSS...S",
      "S.B..C.G....G....B.S",
      "S.BB..S.BBBB.S..BB.S",
      "S1..B.S......S.B..2S",
      "SSSSSSSSSSSSSSSSSSSS",
    ],
  },
  {
    id: "ormon", name: "O'RMON", tile: "td-tile-grass", floor: "#4f8a3a",
    tex: { S: "td-tank-steel", B: "td-tank-brick", C: "td-tank-crate", G: "td-tank-bush" },
    map: [
      "SSSSSSSSSSSSSSSSSSSS",
      "S3.GGG..C..C..GGG.4S",
      "S..GG..BB..BB..GG..S",
      "SGG...GG....GG...GGS",
      "S...C.GGB..BGG.C...S",
      "S...G..C.GG.C..G...S",
      "S...C.GGB..BGG.C...S",
      "SGG...GG....GG...GGS",
      "S..GG..BB..BB..GG..S",
      "S1.GGG..C..C..GGG.2S",
      "SSSSSSSSSSSSSSSSSSSS",
    ],
  },
  {
    id: "koprik", name: "KO'PRIK", tile: "td-tile-dirt", floor: "#a89068", tint: 0xd8c8a0,
    tex: { S: "td-tank-steel", B: "td-tank-brick", C: "td-tank-crate", G: "td-tank-bush" },
    map: [
      "SSSSSSSSSSSSSSSSSSSS",
      "S3..C...BWWB...C..4S",
      "S.SS..B......B..SS.S",
      "S.S..C..CWWC..C..S.S",
      "S....BB..WW..BB....S",
      "S..C...B....B...C..S",
      "S....BB..WW..BB....S",
      "S.S..C..CWWC..C..S.S",
      "S.SS..B......B..SS.S",
      "S1..C...BWWB...C..2S",
      "SSSSSSSSSSSSSSSSSSSS",
    ],
  },
  {
    id: "labirint", name: "LABIRINT", tile: "td-tile-concrete", floor: "#55556a", tint: 0x6a6a7a,
    tex: { S: "tz-city-steel", B: "tz-city-brick", C: "tz-city-crate", G: "tz-city-bush" },
    map: [
      "SSSSSSSSSSSSSSSSSSSS",
      "S3..S..........S..4S",
      "S.S.S.SSS..SSS.S.S.S",
      "S.S...S......S...S.S",
      "S.SSB.S.SBBS.S.BSS.S",
      "S...B...S..S...B...S",
      "S.SSB.S.SBBS.S.BSS.S",
      "S.S...S......S...S.S",
      "S.S.S.SSS..SSS.S.S.S",
      "S1..S..........S..2S",
      "SSSSSSSSSSSSSSSSSSSS",
    ],
  },
  {
    id: "qala", name: "QAL'A", tile: "td-tile-grass", floor: "#8aa060", tint: 0xb8c890,
    tex: { S: "td-tank-steel", B: "td-tank-brick", C: "td-tank-crate", G: "td-tank-bush" },
    map: [
      "SSSSSSSSSSSSSSSSSSSS",
      "S3....C......C....4S",
      "S..G............G..S",
      "S....SBBBBBBBBS....S",
      "S.C..B..C..C..B..C.S",
      "S..................S",
      "S.C..B..C..C..B..C.S",
      "S....SBBBBBBBBS....S",
      "S..G............G..S",
      "S1....C......C....2S",
      "SSSSSSSSSSSSSSSSSSSS",
    ],
  },
  {
    id: "muzlik", name: "MUZLIK", tile: "td-tile-concrete", floor: "#c8d8ec", tint: 0xdcecff, wallTint: 0xcfe3ff,
    tex: { S: "td-tank-steel", B: "td-tank-brick", C: "td-tank-crate", G: "td-tank-bush" },
    map: [
      "SSSSSSSSSSSSSSSSSSSS",
      "S3................4S",
      "S...S...S..S...S...S",
      "S.C...C......C...C.S",
      "S...S...S..S...S...S",
      "S.....C......C.....S",
      "S...S...S..S...S...S",
      "S.C...C......C...C.S",
      "S...S...S..S...S...S",
      "S1................2S",
      "SSSSSSSSSSSSSSSSSSSS",
    ],
  },
];

export type TankMode = "classic" | "ctf" | "knockout";
export const TANK_MODES: { id: TankMode; name: string; desc: string }[] = [
  { id: "classic", name: "KLASSIK", desc: "Bir marta urilsang chiqasan. Oxirgi qolgan tank yutadi." },
  { id: "ctf", name: "BAYROQ", desc: "2 ga 2: raqib bayrog'ini olib o'z bazangga olib kel. 3 marta olib kelgan jamoa yutadi." },
  { id: "knockout", name: "NOKAUT", desc: "Urilsang qayta tug'ilasan. 2 daqiqada eng ko'p yo'q qilgan yutadi." },
];

/** Bayroq kataklari: chap (0) va o'ng (1) jamoa bazasi */
export const FLAG_CELL: [{ c: number; r: number }, { c: number; r: number }] = [{ c: 1, r: 5 }, { c: 18, r: 5 }];
