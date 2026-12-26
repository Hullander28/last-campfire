import type { ChestContents, PropState, SaveData, TrapState, TreeState, WallState } from "./types";

const KEY = "last-campfire-save-v3";
const KEY_V2 = "last-campfire-save-v2";
const OLD_KEY = "last-campfire-save-v1";

const emptyChest = (): ChestContents => ({
  wood: 0,
  stone: 0,
  iron: 0,
  pelts: 0,
  rawMeat: 0,
  cookedMeat: 0,
  jerky: 0,
  flint: 0,
  hardwood: 0,
});

function asNumber(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function asBool(v: unknown, fallback = false): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function migrate(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Record<string, unknown>;
  const version = s.version;
  if (version !== 2 && version !== 3) return null;
  const trees = Array.isArray(s.trees) ? (s.trees as TreeState[]) : [];
  const walls = Array.isArray(s.walls) ? (s.walls as WallState[]) : [];
  const traps = Array.isArray(s.traps) ? (s.traps as TrapState[]) : [];
  const lanterns = Array.isArray(s.lanterns) ? (s.lanterns as SaveData["lanterns"]) : [];
  const floors = Array.isArray(s.floors) ? (s.floors as SaveData["floors"]) : [];
  const propsIn = Array.isArray(s.props) ? (s.props as PropState[]) : [];
  const props = propsIn.map((p) => {
    if (p.kind === "chest") return { ...p, chest: { ...emptyChest(), ...(p.chest ?? {}) } };
    return p;
  });
  return {
    version: 3,
    day: asNumber(s.day, 1),
    cycleT: asNumber(s.cycleT, 8),
    warmth: asNumber(s.warmth, 78),
    fuel: asNumber(s.fuel, 62),
    fireTier: asNumber(s.fireTier, 1),
    health: asNumber(s.health, 100),
    hunger: asNumber(s.hunger, 82),
    wood: asNumber(s.wood),
    pelts: asNumber(s.pelts),
    rawMeat: asNumber(s.rawMeat),
    cookedMeat: asNumber(s.cookedMeat),
    jerky: asNumber(s.jerky),
    iron: asNumber(s.iron),
    stone: asNumber(s.stone),
    flint: asNumber(s.flint),
    hardwood: asNumber(s.hardwood),
    hasCloak: asBool(s.hasCloak),
    hasRecurve: asBool(s.hasRecurve),
    hasReinforcedAxe: asBool(s.hasReinforcedAxe),
    hasIronAxe: asBool(s.hasIronAxe),
    hasIronSpear: asBool(s.hasIronSpear),
    hasReinforcedBow: asBool(s.hasReinforcedBow),
    hasAlphaCoat: asBool(s.hasAlphaCoat),
    hasTrophyPelt: asBool(s.hasTrophyPelt),
    hasTorch: asBool(s.hasTorch),
    cabinLevel: asNumber(s.cabinLevel),
    cabinX: asNumber(s.cabinX, -5.6),
    cabinZ: asNumber(s.cabinZ, -4.8),
    cabinYaw: typeof s.cabinYaw === "number" ? s.cabinYaw : 0.4,
    cabinDoorHp: asNumber(s.cabinDoorHp, 40),
    playerX: asNumber(s.playerX, 0.8),
    playerZ: asNumber(s.playerZ, 3.4),
    trees,
    walls,
    traps,
    lanterns,
    floors,
    props,
    sledLooted: asBool(s.sledLooted),
    bearDead: asBool(s.bearDead),
    wolvesKilled: asNumber(s.wolvesKilled),
    deerHunted: asNumber(s.deerHunted),
    treesChopped: asNumber(s.treesChopped),
    muted: asBool(s.muted),
    stalking: asBool(s.stalking),
  };
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(KEY_V2);
    if (!raw) return null;
    return migrate(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    localStorage.removeItem(KEY_V2);
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* quota / private mode */
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(KEY_V2);
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* ignore */
  }
}

export function hasSave(): boolean {
  return loadSave() !== null;
}

export function emptyChestContents(): ChestContents {
  return emptyChest();
}
