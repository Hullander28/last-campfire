export type Phase = "day" | "dusk" | "night" | "dawn";
export type Tool = "axe" | "bow" | "torch";
export type PlaceMode = null | "wall" | "trap" | "lantern";
export type Screen = "title" | "play" | "controls" | "pause" | "over";

export interface TreeState {
  id: number;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  felled: boolean;
  scale: number;
  rot: number;
}

export interface DeerState {
  id: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  alive: boolean;
  wanderT: number;
  tx: number;
  tz: number;
}

export interface WolfState {
  id: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  alive: boolean;
  stunned: number;
  attackCd: number;
  target: "player" | "wall" | "wander";
}

export interface WallState {
  id: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  reinforced: boolean;
}

export interface TrapState {
  id: number;
  x: number;
  z: number;
  armed: boolean;
  snapT: number;
}

export interface LanternState {
  id: number;
  x: number;
  z: number;
}

export interface Pickup {
  id: number;
  kind: "wood" | "pelt" | "meat" | "iron";
  x: number;
  z: number;
  amount: number;
}

export interface SaveData {
  version: 1;
  day: number;
  cycleT: number;
  warmth: number;
  fuel: number;
  fireTier: number;
  health: number;
  hunger: number;
  wood: number;
  pelts: number;
  rawMeat: number;
  cookedMeat: number;
  iron: number;
  hasCloak: boolean;
  hasRecurve: boolean;
  hasReinforcedAxe: boolean;
  hasTorch: boolean;
  cabinLevel: number;
  playerX: number;
  playerZ: number;
  trees: TreeState[];
  walls: WallState[];
  traps: TrapState[];
  lanterns: LanternState[];
  sledLooted: boolean;
  bearDead: boolean;
  wolvesKilled: number;
  deerHunted: number;
  treesChopped: number;
  muted: boolean;
}

export interface HudSnapshot {
  screen: Screen;
  day: number;
  phase: Phase;
  blizzard: boolean;
  nightsUntilStorm: number;
  phaseRemain: number;
  warmth: number;
  tempF: number;
  fuel: number;
  fuelPips: number;
  fuelMax: number;
  health: number;
  hunger: number;
  wood: number;
  pelts: number;
  rawMeat: number;
  cookedMeat: number;
  iron: number;
  tool: Tool;
  placeMode: PlaceMode;
  craftOpen: boolean;
  hasCloak: boolean;
  hasRecurve: boolean;
  hasReinforcedAxe: boolean;
  hasTorch: boolean;
  torchLit: boolean;
  cabinLevel: number;
  fireOut: boolean;
  muted: boolean;
  prompt: string;
  toast: string;
  hasSave: boolean;
  daysSurvived: number;
  wolvesKilled: number;
  deerHunted: number;
  treesChopped: number;
  usingGamepad: boolean;
  usingTouch: boolean;
  fifthLabel: string;
}
