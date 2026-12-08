import type { CharacterId } from "../config/characters";
import { getCoins, spendCoins, SHOP_KEY } from "./coins";

export type Slot = "hat" | "tank" | "car" | "victory";
export type Rarity = "common" | "rare" | "epic" | "legendary";
export type Equipment = Partial<Record<Slot, string>>;
export interface ShopItem {
  id: string;
  slot: Slot;
  rarity: Rarity;
  price: number;
  texture: string;
  inGame?: string;
  name: string;
}

export const RARITY_PRICE = { common: 150, rare: 400, epic: 900, legendary: 2000 };
const item = (id: string, slot: Slot, name: string, rarity: Rarity): ShopItem =>
  ({ id, slot, name, rarity, price: RARITY_PRICE[rarity], texture: `shop-${id}`, ...(slot === "tank" || slot === "car" ? { inGame: `shop-${id}-${slot === "tank" ? "hull" : "top"}` } : {}) });

export const SHOP_ITEMS = [
  item("hat_cap", "hat", "Kepka", "common"),
  item("hat_beanie", "hat", "Shapka", "common"),
  item("hat_cowboy", "hat", "Kovboy", "common"),
  item("hat_headphones", "hat", "Quloqchin", "rare"),
  item("hat_viking", "hat", "Viking", "rare"),
  item("hat_wizard", "hat", "Sehrgar", "epic"),
  item("hat_astronaut", "hat", "Kosmonavt", "epic"),
  item("hat_crown", "hat", "Toj", "legendary"),
  item("tank_desert", "tank", "Cho‘l", "common"),
  item("tank_forest", "tank", "O‘rmon", "common"),
  item("tank_arctic", "tank", "Muzlik", "rare"),
  item("tank_lava", "tank", "Lava", "epic"),
  item("tank_neon", "tank", "Neon", "epic"),
  item("tank_gold", "tank", "Oltin", "legendary"),
  item("car_sunbug", "car", "Quyosh", "common"),
  item("car_tidecutter", "car", "To‘lqin", "rare"),
  item("car_nightfang", "car", "Tun tig‘i", "epic"),
  item("car_ember_rally", "car", "Alanga ralli", "common"),
  item("car_violet_drift", "car", "Binafsha drift", "rare"),
  item("car_ridge_rover", "car", "Tog‘ kezari", "epic"),
  item("win_confetti", "victory", "Konfetti", "common"),
  item("win_fireworks", "victory", "Mushak", "rare"),
  item("win_stars", "victory", "Yulduzlar", "epic"),
  item("win_lightning", "victory", "Chaqmoq", "legendary"),
] as const;
export const shopItem = (id: unknown) => SHOP_ITEMS.find((entry) => entry.id === id);
export const SHOP_DAY_MS = 86_400_000;
export const shopDay = (now = Date.now()) => Math.floor(now / SHOP_DAY_MS);

export function dailyOffers(day = shopDay()) {
  const available = [...SHOP_ITEMS];
  let seed = day | 0;
  return Array.from({ length: 3 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const index = (seed >>> 0) % available.length;
    return available.splice(index, 1)[0];
  });
}

export function shopPrice(entry: ShopItem, day = shopDay()) {
  return dailyOffers(day).includes(entry) ? Math.floor(entry.price * .75) : entry.price;
}

const chars: CharacterId[] = ["bolt", "ray", "blaze", "mint"];
const slots: Slot[] = ["hat", "tank", "car", "victory"];

export interface ShopState {
  v: 1;
  owned: string[];
  equipped: Partial<Record<CharacterId, Equipment>>;
}
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((callback) => callback());

export function cleanEquipment(value: unknown): Equipment {
  const raw = value as Equipment | null;
  const result: Equipment = {};
  for (const slot of slots) {
    const id = raw?.[slot];
    if (id && shopItem(id)?.slot === slot) result[slot] = id;
  }
  return result;
}

export function getShop(): ShopState {
  const state: ShopState = { v: 1, owned: [], equipped: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(SHOP_KEY) ?? "null");
    if (raw?.v !== 1 || !Array.isArray(raw.owned)) return state;
    state.owned = [...new Set<string>(raw.owned.filter((id: unknown) => shopItem(id)))];
    for (const char of chars) {
      const equipment = cleanEquipment(raw.equipped?.[char]);
      for (const slot of slots) {
        const id = equipment[slot];
        if (id && !state.owned.includes(id)) delete equipment[slot];
      }
      if (Object.keys(equipment).length) state.equipped[char] = equipment;
    }
  } catch {
    // A damaged save should not interrupt the game.
  }
  return state;
}

function save(state: ShopState) {
  try {
    localStorage.setItem(SHOP_KEY, JSON.stringify({ ...state, coins: getCoins() }));
    notify();
    return true;
  } catch {
    return false;
  }
}

export const owns = (id: string) => getShop().owned.includes(id);
export const equippedFor = (char: CharacterId): Equipment => getShop().equipped[char] ?? {};
export function buy(id: string, char?: CharacterId, confirmedPrice?: number) {
  const entry = shopItem(id);
  const state = getShop();
  if (!entry || state.owned.includes(id) || (char && !chars.includes(char))) return false;
  const price = shopPrice(entry);
  if (confirmedPrice !== undefined && price !== confirmedPrice) return false;
  state.owned.push(id);
  if (char) state.equipped[char] = { ...state.equipped[char], [entry.slot]: id };
  if (!spendCoins(price, state)) return false;
  notify();
  return true;
}
export function equip(char: CharacterId, id: string) {
  const entry = shopItem(id);
  const state = getShop();
  if (!entry || !chars.includes(char) || !state.owned.includes(id)) return false;
  state.equipped[char] = { ...state.equipped[char], [entry.slot]: id };
  return save(state);
}
export function unequip(char: CharacterId, slot: Slot) {
  const state = getShop();
  const equipment = state.equipped[char];
  if (!equipment?.[slot]) return false;
  delete equipment[slot];
  return save(state);
}
export function onShop(callback: () => void) {
  listeners.add(callback);
  return () => { listeners.delete(callback); };
}

export const resetShop = () => save({ v: 1, owned: [], equipped: {} });
