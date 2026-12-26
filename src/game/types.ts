export type Phase = "day" | "dusk" | "night" | "dawn";
export type Tool = "axe" | "bow" | "torch" | "spear";
export type NightEvent = "none" | "blizzard" | "bloodmoon" | "grizzly";
export type PlaceMode =
  | null
  | "wall"
  | "trap"
  | "lantern"
  | "floor"
  | "cabin"
  | "gate"
  | "workbench"
  | "rack"
  | "dryrack"
  | "chest"
  | "forge";
export type Screen = "title" | "play" | "controls" | "pause" | "over";
export type DeerKind = "deer" | "elk";
export type RockKind = "stone" | "iron" | "flint";
export type PickupKind =
  | "wood"
  | "pelt"
  | "meat"
  | "iron"
  | "stone"
  | "flint"
  | "hardwood"
  | "jerky"
  | "trophy";

export interface TreeState {
  id: number;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  felled: boolean;
  scale: number;
  rot: number;
  hardwood?: boolean;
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
  kind?: DeerKind;
  trackT?: number;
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
  target: "player" | "wall" | "wander" | "cabin";
  alpha?: boolean;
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
  heavy?: boolean;
}

export interface LanternState {
  id: number;
  x: number;
  z: number;
  yaw?: number;
}

export interface Pickup {
  id: number;
  kind: PickupKind;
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

export interface ChestContents {
  wood: number;
  stone: number;
  iron: number;
  pelts: number;
  rawMeat: number;
  cookedMeat: number;
  jerky: number;
  flint: number;
  hardwood: number;
}

export interface PropState {
  id: number;
  kind: "workbench" | "rack" | "gate" | "dryrack" | "chest" | "forge";
  x: number;
  z: number;
  yaw: number;
  hp: number;
  chest?: ChestContents;
}

export interface RockState {
  x: number;
  z: number;
  r: number;
  kind?: RockKind;
  hp?: number;
}

export interface TrackState {
  x: number;
  z: number;
  yaw: number;
  life: number;
  maxLife: number;
}

export interface CompassPip {
  id: string;
  label: string;
  bearing: number;
  dist: number;
}

export interface SaveData {
  version: 3;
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
  jerky: number;
  iron: number;
  stone: number;
  flint: number;
  hardwood: number;
  hasCloak: boolean;
  hasRecurve: boolean;
  hasReinforcedAxe: boolean;
  hasIronAxe: boolean;
  hasIronSpear: boolean;
  hasReinforcedBow: boolean;
  hasAlphaCoat: boolean;
  hasTrophyPelt: boolean;
  hasTorch: boolean;
  cabinLevel: number;
  cabinX: number;
  cabinZ: number;
  cabinYaw?: number;
  cabinDoorHp: number;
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
  stalking?: boolean;
}

export interface HudSnapshot {
  screen: Screen;
  day: number;
  phase: Phase;
  blizzard: boolean;
  nightEvent: NightEvent;
  duskBanner: string;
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
  jerky: number;
  iron: number;
  stone: number;
  flint: number;
  hardwood: number;
  tool: Tool;
  chopReady: boolean;
  placeMode: PlaceMode;
  craftOpen: boolean;
  buildOpen: boolean;
  chestOpen: boolean;
  placing: boolean;
  hasCloak: boolean;
  hasRecurve: boolean;
  hasReinforcedAxe: boolean;
  hasIronAxe: boolean;
  hasIronSpear: boolean;
  hasReinforcedBow: boolean;
  hasAlphaCoat: boolean;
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
  stalking: boolean;
  bowCharge: number;
  compass: CompassPip[];
  heading: number;
  chest: ChestContents | null;
}
