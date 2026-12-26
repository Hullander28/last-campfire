export type Phase = "day" | "dusk" | "night" | "dawn";
export type Tool = "axe" | "bow" | "torch";
export type PlaceMode =
  | null
  | "wall"
  | "trap"
  | "lantern"
  | "floor"
  | "cabin"
  | "gate"
  | "workbench"
  | "rack";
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
  yaw?: number;
}

export interface LanternState {
  id: number;
  x: number;
  z: number;
  yaw?: number;
}

export interface Pickup {
  id: number;
  kind: "wood" | "pelt" | "meat" | "iron" | "stone";
  x: number;
  z: number;
  amount: number;
}

export interface FloorState {
  id: number;
  x: number;
  z: number;
  yaw?: number;
}

export interface PropState {
  id: number;
  kind: "workbench" | "rack" | "gate";
  x: number;
  z: number;
  yaw: number;
  hp: number;
}

export interface SaveData {
  version: 2;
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
  stone: number;
  hasCloak: boolean;
  hasRecurve: boolean;
  hasReinforcedAxe: boolean;
  hasTorch: boolean;
  cabinLevel: number;
  cabinX: number;
  cabinZ: number;
  cabinYaw?: number;
  playerX: number;
  playerZ: number;
  trees: TreeState[];
  walls: WallState[];
  traps: TrapState[];
  lanterns: LanternState[];
  floors: FloorState[];
  props: PropState[];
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
  stone: number;
  tool: Tool;
  chopReady: boolean;
  placeMode: PlaceMode;
  craftOpen: boolean;
  buildOpen: boolean;
  placing: boolean;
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
  touchUi: boolean;
  fifthLabel: string;
  attackLabel: string;
}
