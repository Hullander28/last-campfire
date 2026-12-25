import * as THREE from "three";
import { AudioBus } from "./audio";
import { Hud } from "./hud";
import { Input } from "./input";
import { approachAngle, clamp, damp, dist, RNG } from "./math";
import {
  makeArrow,
  makeBear,
  makeCabin,
  makeCampfire,
  makeChoppedLog,
  makeDeer,
  makeDryingRack,
  makeGround,
  makeLakeCracks,
  makeLantern,
  makeLogPile,
  makePickup,
  makePalisade,
  makePine,
  makePlayer,
  makeRock,
  makeSled,
  makeStump,
  makeTrap,
  makeWolf,
  makeWorkbench,
} from "./meshes";
import { clearSave, hasSave, loadSave, writeSave } from "./save";
import type {
  DeerState,
  HudSnapshot,
  LanternState,
  Phase,
  Pickup,
  PlaceMode,
  SaveData,
  Screen,
  Tool,
  TrapState,
  TreeState,
  WallState,
  WolfState,
} from "./types";

const DAY = 78;
const DUSK = 16;
const NIGHT = 58;
const DAWN = 14;
const CYCLE = DAY + DUSK + NIGHT + DAWN;
const MAP = 56;

export class Game {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private lastT = performance.now();
  private input: Input;
  private audio = new AudioBus();
  private hud: Hud;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private fire: ReturnType<typeof makeCampfire>;
  private playerVis: ReturnType<typeof makePlayer>;
  private cabinGroup: THREE.Group;
  private snow: THREE.Points;
  private sparks: THREE.Points;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private aimPoint = new THREE.Vector3();
  private camTarget = new THREE.Vector3();
  private shake = 0;
  private titleOrbit = 0;

  private screen: Screen = "title";
  private day = 1;
  private cycleT = 8;
  private warmth = 78;
  private fuel = 62;
  private fireTier = 1;
  private health = 100;
  private hunger = 82;
  private wood = 12;
  private pelts = 0;
  private rawMeat = 0;
  private cookedMeat = 1;
  private iron = 0;
  private hasCloak = false;
  private hasRecurve = false;
  private hasReinforcedAxe = false;
  private hasTorch = false;
  private torchLit = false;
  private cabinLevel = 1;
  private tool: Tool = "axe";
  private placeMode: PlaceMode = null;
  private craftOpen = false;
  private playerX = 1.1;
  private playerZ = 1.8;
  private playerYaw = 0;
  private attackCd = 0;
  private swingT = 0;
  private trees: TreeState[] = [];
  private treeMeshes = new Map<number, THREE.Group>();
  private deer: DeerState[] = [];
  private deerMeshes = new Map<number, THREE.Group>();
  private wolves: WolfState[] = [];
  private wolfMeshes = new Map<number, THREE.Group>();
  private walls: WallState[] = [];
  private wallMeshes = new Map<number, THREE.Group>();
  private traps: TrapState[] = [];
  private trapMeshes = new Map<number, THREE.Group>();
  private lanterns: LanternState[] = [];
  private lanternMeshes = new Map<number, { group: THREE.Group; light: THREE.PointLight }>();
  private pickups: Pickup[] = [];
  private pickupMeshes = new Map<number, THREE.Group>();
  private arrows: { mesh: THREE.Mesh; x: number; z: number; vx: number; vz: number; life: number; dmg: number }[] = [];
  private rocks: { x: number; z: number; r: number }[] = [];
  private bear = { x: 34, z: 33.5, yaw: 0, hp: 220, alive: true, attackCd: 0 };
  private bearMesh: THREE.Group;
  private sled: THREE.Group;
  private sledLooted = false;
  private wolvesKilled = 0;
  private deerHunted = 0;
  private treesChopped = 0;
  private nextId = 1;
  private toast = "";
  private toastT = 0;
  private saveT = 0;
  private growlT = 0;
  private nightSpawned = false;
  private muted = false;
  private running = true;

  constructor(canvas: HTMLCanvasElement, hudRoot: HTMLElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 180);
    this.scene.background = new THREE.Color(0x15202c);
    this.scene.fog = new THREE.FogExp2(0xc5d6e4, 0.008);

    this.hemi = new THREE.HemisphereLight(0xb9cfe0, 0x5a6a78, 0.58);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffe2b8, 1.35);
    this.sun.position.set(22, 24, 8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 80;
    this.sun.shadow.camera.left = -36;
    this.sun.shadow.camera.right = 36;
    this.sun.shadow.camera.top = 36;
    this.sun.shadow.camera.bottom = -36;
    this.scene.add(this.sun);

    this.scene.add(makeGround());
    this.scene.add(makeLakeCracks());

    this.fire = makeCampfire();
    this.scene.add(this.fire.group);

    this.cabinGroup = makeCabin(1);
    this.cabinGroup.position.set(-5.6, 0, -4.8);
    this.cabinGroup.rotation.y = 0.4;
    this.scene.add(this.cabinGroup);

    const logs = makeLogPile();
    logs.position.set(3.4, 0, -1.6);
    this.scene.add(logs);
    const bench = makeWorkbench();
    bench.position.set(-2.2, 0, -6.4);
    this.scene.add(bench);
    const rack = makeDryingRack();
    rack.position.set(-7.4, 0, -2.2);
    this.scene.add(rack);
    const stump = makeStump();
    stump.position.set(1.6, 0, 1.2);
    this.scene.add(stump);
    const axeBlock = makeChoppedLog();
    axeBlock.position.set(1.6, 0.28, 1.2);
    this.scene.add(axeBlock);

    this.sled = makeSled();
    this.sled.position.set(31.2, 0, 30.4);
    this.sled.rotation.y = 0.6;
    this.scene.add(this.sled);

    this.playerVis = makePlayer();
    this.playerVis.group.scale.setScalar(1.35);
    this.scene.add(this.playerVis.group);

    this.bearMesh = makeBear();
    this.scene.add(this.bearMesh);

    this.snow = this.makeSnow();
    this.scene.add(this.snow);
    this.sparks = this.makeSparks();
    this.scene.add(this.sparks);

    this.buildWorld();
    this.spawnCampTrees();
    this.spawnStarterPalisade();
    this.spawnDeer();

    this.input = new Input(canvas);
    this.hud = new Hud(hudRoot);
    this.input.bindStick(this.hud.stick, this.hud.knob);
    this.hud.onPlay = () => this.startNew();
    this.hud.onContinue = () => this.continueRun();
    this.hud.onControls = () => {
      this.screen = "controls";
    };
    this.hud.onBack = () => {
      this.screen = this.screen === "pause" ? "play" : "title";
    };
    this.hud.onRestart = () => this.startNew();
    this.hud.onMute = () => {
      this.muted = !this.muted;
      this.audio.setMuted(this.muted);
      this.audio.click();
    };
    this.hud.onAction = (name) => this.onHudAction(name);
    this.hud.onCraft = (id) => this.craft(id);

    window.addEventListener("resize", this.onResize);
    this.onResize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  private id(): number {
    return this.nextId++;
  }

  private phaseInfo(): { phase: Phase; remain: number; nightIndex: number } {
    const t = this.cycleT % CYCLE;
    if (t < DAY) return { phase: "day", remain: DAY - t, nightIndex: this.day };
    if (t < DAY + DUSK) return { phase: "dusk", remain: DAY + DUSK - t, nightIndex: this.day };
    if (t < DAY + DUSK + NIGHT) return { phase: "night", remain: DAY + DUSK + NIGHT - t, nightIndex: this.day };
    return { phase: "dawn", remain: CYCLE - t, nightIndex: this.day };
  }

  private isBlizzard(): boolean {
    const { phase } = this.phaseInfo();
    return (phase === "night" || phase === "dusk") && this.day % 3 === 0;
  }

  private fireRadius(): number {
    if (this.fuel <= 1) return 2.2;
    return 5.5 + this.fuel * 0.06 + this.fireTier * 1.4;
  }

  private buildWorld(): void {
    const rng = new RNG(90421);
    for (let i = 0; i < 72; i++) {
      let x = 0;
      let z = 0;
      for (let k = 0; k < 20; k++) {
        x = rng.range(-50, 50);
        z = rng.range(-50, 50);
        const lake = Math.hypot(x - 34, z - 32);
        const camp = Math.hypot(x, z);
        const creek = Math.abs(z - Math.sin(x * 0.08) * 6 - 10);
        if (camp > 13 && lake > 16 && creek > 3.2) break;
      }
      const tree: TreeState = {
        id: this.id(),
        x,
        z,
        hp: 4,
        maxHp: 4,
        felled: false,
        scale: rng.range(1.05, 1.55),
        rot: rng.range(0, Math.PI * 2),
      };
      this.trees.push(tree);
      this.addTreeMesh(tree);
    }
    for (let i = 0; i < 16; i++) {
      const x = rng.range(-48, 48);
      const z = rng.range(-48, 48);
      if (Math.hypot(x, z) < 12) continue;
      const scale = rng.range(0.7, 1.5);
      const rock = makeRock(scale);
      rock.position.set(x, 0, z);
      rock.rotation.y = rng.range(0, 6);
      this.scene.add(rock);
      this.rocks.push({ x, z, r: 0.7 * scale });
    }
  }

  private addTreeMesh(tree: TreeState): void {
    const old = this.treeMeshes.get(tree.id);
    if (old) this.scene.remove(old);
    const g = tree.felled ? makeStump() : makePine(tree.scale);
    g.position.set(tree.x, 0, tree.z);
    g.rotation.y = tree.rot;
    this.scene.add(g);
    this.treeMeshes.set(tree.id, g);
  }

  private spawnCampTrees(): void {
    const spots: [number, number, number][] = [
      [-14, 8, 1.3],
      [13, 9, 1.2],
      [-12, -12, 1.4],
      [11, -13, 1.25],
      [-16, -2, 1.15],
      [15, 2, 1.35],
      [4, 14, 1.2],
      [-6, 15, 1.3],
    ];
    for (const [x, z, scale] of spots) {
      const tree: TreeState = {
        id: this.id(),
        x,
        z,
        hp: 4,
        maxHp: 4,
        felled: false,
        scale,
        rot: x * 0.2,
      };
      this.trees.push(tree);
      this.addTreeMesh(tree);
    }
  }

  private spawnStarterPalisade(): void {
    const n = 14;
    for (let i = 0; i < n; i++) {
      if (i === 3 || i === 4) continue;
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * 8.6;
      const z = Math.sin(a) * 8.6;
      this.addWall({
        id: this.id(),
        x,
        z,
        yaw: a + Math.PI / 2,
        hp: 22,
        maxHp: 22,
        reinforced: false,
      });
    }
  }

  private spawnDeer(): void {
    for (const d of this.deer) {
      const m = this.deerMeshes.get(d.id);
      if (m) this.scene.remove(m);
    }
    this.deer = [];
    this.deerMeshes.clear();
    const spots = [
      [-18, 16],
      [16, 18],
      [-22, -8],
      [20, -14],
      [8, 24],
    ];
    for (const [x, z] of spots) {
      const d: DeerState = {
        id: this.id(),
        x: x!,
        z: z!,
        yaw: Math.random() * 6,
        hp: 3,
        alive: true,
        wanderT: Math.random() * 3,
        tx: x!,
        tz: z!,
      };
      this.deer.push(d);
      const mesh = makeDeer();
      mesh.position.set(d.x, 0, d.z);
      this.scene.add(mesh);
      this.deerMeshes.set(d.id, mesh);
    }
  }

  private makeSnow(): THREE.Points {
    const n = 700;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 70;
      pos[i * 3 + 1] = Math.random() * 22;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xe8f0f6, size: 0.12, transparent: true, opacity: 0.75, depthWrite: false });
    return new THREE.Points(geo, mat);
  }

  private makeSparks(): THREE.Points {
    const n = 40;
    const pos = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xffb050, size: 0.1, transparent: true, opacity: 0.9, depthWrite: false });
    return new THREE.Points(geo, mat);
  }

  private startNew(): void {
    void this.audio.unlock();
    this.audio.click();
    clearSave();
    this.resetState();
    this.screen = "play";
    this.toastMsg("Day breaks over the timberline. Keep the fire fed.");
  }

  private continueRun(): void {
    const data = loadSave();
    if (!data) return;
    void this.audio.unlock();
    this.audio.click();
    this.applySave(data);
    this.screen = "play";
    this.toastMsg("The camp still stands.");
  }

  private resetState(): void {
    this.day = 1;
    this.cycleT = 8;
    this.warmth = 78;
    this.fuel = 62;
    this.fireTier = 1;
    this.health = 100;
    this.hunger = 82;
    this.wood = 12;
    this.pelts = 0;
    this.rawMeat = 0;
    this.cookedMeat = 1;
    this.iron = 0;
    this.hasCloak = false;
    this.hasRecurve = false;
    this.hasReinforcedAxe = false;
    this.hasTorch = false;
    this.torchLit = false;
    this.cabinLevel = 1;
    this.tool = "axe";
    this.placeMode = null;
    this.craftOpen = false;
    this.playerX = 1.1;
    this.playerZ = 1.8;
    this.health = 100;
    this.sledLooted = false;
    this.bear = { x: 34, z: 33.5, yaw: 0, hp: 220, alive: true, attackCd: 0 };
    this.wolvesKilled = 0;
    this.deerHunted = 0;
    this.treesChopped = 0;
    this.nightSpawned = false;
    this.clearActors();
    this.spawnStarterPalisade();
    for (const t of this.trees) {
      t.hp = t.maxHp;
      t.felled = false;
      this.addTreeMesh(t);
    }
    this.spawnDeer();
    this.rebuildCabin();
    this.bearMesh.visible = true;
  }

  private clearActors(): void {
    for (const w of this.walls) this.scene.remove(this.wallMeshes.get(w.id)!);
    for (const t of this.traps) this.scene.remove(this.trapMeshes.get(t.id)!);
    for (const l of this.lanterns) this.scene.remove(this.lanternMeshes.get(l.id)!.group);
    for (const p of this.pickups) this.scene.remove(this.pickupMeshes.get(p.id)!);
    for (const w of this.wolves) {
      const m = this.wolfMeshes.get(w.id);
      if (m) this.scene.remove(m);
    }
    this.walls = [];
    this.traps = [];
    this.lanterns = [];
    this.pickups = [];
    this.wolves = [];
    this.wallMeshes.clear();
    this.trapMeshes.clear();
    this.lanternMeshes.clear();
    this.pickupMeshes.clear();
    this.wolfMeshes.clear();
  }

  private applySave(s: SaveData): void {
    this.clearActors();
    this.day = s.day;
    this.cycleT = s.cycleT;
    this.warmth = s.warmth;
    this.fuel = s.fuel;
    this.fireTier = s.fireTier;
    this.health = s.health;
    this.hunger = s.hunger;
    this.wood = s.wood;
    this.pelts = s.pelts;
    this.rawMeat = s.rawMeat;
    this.cookedMeat = s.cookedMeat;
    this.iron = s.iron;
    this.hasCloak = s.hasCloak;
    this.hasRecurve = s.hasRecurve;
    this.hasReinforcedAxe = s.hasReinforcedAxe;
    this.hasTorch = s.hasTorch;
    this.cabinLevel = s.cabinLevel;
    this.playerX = s.playerX;
    this.playerZ = s.playerZ;
    this.sledLooted = s.sledLooted;
    this.bear.alive = !s.bearDead;
    this.bear.hp = s.bearDead ? 0 : 220;
    this.bearMesh.visible = this.bear.alive;
    this.wolvesKilled = s.wolvesKilled;
    this.deerHunted = s.deerHunted;
    this.treesChopped = s.treesChopped;
    this.muted = s.muted;
    this.audio.setMuted(this.muted);
    this.trees = s.trees;
    for (const t of this.trees) this.addTreeMesh(t);
    for (const w of s.walls) this.addWall(w);
    for (const t of s.traps) this.addTrap(t);
    for (const l of s.lanterns) this.addLantern(l);
    this.rebuildCabin();
    this.spawnDeer();
    this.nextId = 5000;
  }

  private snapshot(): SaveData {
    return {
      version: 1,
      day: this.day,
      cycleT: this.cycleT,
      warmth: this.warmth,
      fuel: this.fuel,
      fireTier: this.fireTier,
      health: this.health,
      hunger: this.hunger,
      wood: this.wood,
      pelts: this.pelts,
      rawMeat: this.rawMeat,
      cookedMeat: this.cookedMeat,
      iron: this.iron,
      hasCloak: this.hasCloak,
      hasRecurve: this.hasRecurve,
      hasReinforcedAxe: this.hasReinforcedAxe,
      hasTorch: this.hasTorch,
      cabinLevel: this.cabinLevel,
      playerX: this.playerX,
      playerZ: this.playerZ,
      trees: this.trees,
      walls: this.walls,
      traps: this.traps,
      lanterns: this.lanterns,
      sledLooted: this.sledLooted,
      bearDead: !this.bear.alive,
      wolvesKilled: this.wolvesKilled,
      deerHunted: this.deerHunted,
      treesChopped: this.treesChopped,
      muted: this.muted,
    };
  }

  private rebuildCabin(): void {
    this.scene.remove(this.cabinGroup);
    this.cabinGroup = makeCabin(this.cabinLevel);
    this.cabinGroup.position.set(-5.6, 0, -4.8);
    this.cabinGroup.rotation.y = 0.4;
    this.scene.add(this.cabinGroup);
  }

  private onHudAction(name: "craft" | "build" | "campfire" | "traps" | "fifth"): void {
    void this.audio.unlock();
    this.audio.click();
    if (this.screen !== "play") return;
    if (name === "craft") this.craftOpen = !this.craftOpen;
    if (name === "build") {
      this.placeMode = this.placeMode === "wall" ? "lantern" : this.placeMode === "lantern" ? null : "wall";
      this.toastMsg(this.placeMode === "wall" ? "Tap the snow to raise a palisade." : this.placeMode === "lantern" ? "Tap to plant a lantern post." : "Build cancelled.");
    }
    if (name === "traps") {
      this.placeMode = this.placeMode === "trap" ? null : "trap";
      this.toastMsg(this.placeMode ? "Tap to set a wolf trap." : "Trap placing cancelled.");
    }
    if (name === "campfire") this.interact();
    if (name === "fifth") this.fifthAction();
  }

  private fifthAction(): void {
    const { phase } = this.phaseInfo();
    if (phase === "day" || phase === "dawn") {
      this.tool = this.tool === "bow" ? "axe" : "bow";
      this.toastMsg(this.tool === "bow" ? (this.hasRecurve ? "Recurve bow ready." : "Hunting bow ready.") : "Axe ready.");
    } else {
      this.tryRest();
    }
  }

  private tryRest(): void {
    const nearCabin = dist(this.playerX, this.playerZ, -5.6, -4.8) < 4.2;
    const nearFire = dist(this.playerX, this.playerZ, 0, 0) < 4;
    if (!nearCabin && !nearFire) {
      this.toastMsg("Rest by the cabin or campfire.");
      return;
    }
    if (this.wolves.some((w) => w.alive && dist(w.x, w.z, this.playerX, this.playerZ) < 10)) {
      this.toastMsg("Wolves are too close to rest.");
      return;
    }
    this.cycleT = CYCLE - 0.1;
    this.health = clamp(this.health + 18 + this.cabinLevel * 6, 0, 100);
    this.warmth = clamp(this.warmth + 20, 0, 100);
    this.hunger = clamp(this.hunger - 10, 0, 100);
    this.toastMsg("You rest until dawn.");
  }

  private craft(id: string): void {
    this.audio.click();
    if (id === "cloak") {
      if (this.hasCloak) return this.toastMsg("You already wear the fur cloak.");
      if (this.pelts < 3) return this.toastMsg("Need 3 pelts.");
      this.pelts -= 3;
      this.hasCloak = true;
      this.playerVis.cloak.visible = true;
      this.toastMsg("Fur cloak crafted. The cold bites less.");
    } else if (id === "trap") {
      this.placeMode = "trap";
      this.craftOpen = false;
      this.toastMsg("Tap the snow to set a wolf trap.");
    } else if (id === "wall") {
      this.placeMode = "wall";
      this.craftOpen = false;
      this.toastMsg("Tap to raise a reinforced palisade.");
    } else if (id === "bow") {
      if (this.hasRecurve) return this.toastMsg("Recurve bow already crafted.");
      if (this.wood < 3 || this.pelts < 2) return this.toastMsg("Need 3 wood and 2 pelts.");
      this.wood -= 3;
      this.pelts -= 2;
      this.hasRecurve = true;
      this.tool = "bow";
      this.toastMsg("Recurve bow crafted.");
    } else if (id === "torch") {
      if (this.hasTorch) {
        this.tool = "torch";
        this.torchLit = true;
        return this.toastMsg("Torch lit.");
      }
      if (this.wood < 1) return this.toastMsg("Need 1 wood.");
      this.wood -= 1;
      this.hasTorch = true;
      this.tool = "torch";
      this.torchLit = true;
      this.toastMsg("Torch crafted.");
    } else if (id === "lantern") {
      this.placeMode = "lantern";
      this.craftOpen = false;
      this.toastMsg("Tap to place a lantern post.");
    } else if (id === "axe") {
      if (this.hasReinforcedAxe) return this.toastMsg("Axe already reinforced.");
      if (this.wood < 3 || this.iron < 1) return this.toastMsg("Need 3 wood and 1 iron.");
      this.wood -= 3;
      this.iron -= 1;
      this.hasReinforcedAxe = true;
      this.toastMsg("Reinforced axe ready.");
    } else if (id === "cabin") {
      if (this.cabinLevel > 1) return this.toastMsg("Cabin already upgraded.");
      if (this.wood < 8 || this.pelts < 3) return this.toastMsg("Need 8 wood and 3 pelts.");
      this.wood -= 8;
      this.pelts -= 3;
      this.cabinLevel = 2;
      this.rebuildCabin();
      this.toastMsg("Cabin upgraded. Warmth and rest improved.");
    } else if (id === "cook") {
      this.cookMeat();
    } else if (id === "eat") {
      this.eatMeat();
    }
  }

  private cookMeat(): void {
    if (dist(this.playerX, this.playerZ, 0, 0) > 4.5) return this.toastMsg("Cook at the campfire.");
    if (this.fuel < 4) return this.toastMsg("The fire is too weak to cook.");
    if (this.rawMeat < 1) return this.toastMsg("No raw venison.");
    this.rawMeat -= 1;
    this.cookedMeat += 1;
    this.toastMsg("Venison cooked over the fire.");
  }

  private eatMeat(): void {
    if (this.cookedMeat < 1) return this.toastMsg("No cooked meat.");
    this.cookedMeat -= 1;
    this.hunger = clamp(this.hunger + 28, 0, 100);
    this.health = clamp(this.health + 16, 0, 100);
    this.audio.pickup();
    this.toastMsg("You eat and feel stronger.");
  }

  private interact(): void {
    if (this.placeMode) {
      this.placeMode = null;
      return;
    }
    const dFire = dist(this.playerX, this.playerZ, 0, 0);
    if (dFire < 4.4) {
      if (this.rawMeat > 0 && this.fuel >= 4) this.cookMeat();
      else this.stoke();
      return;
    }
    if (dist(this.playerX, this.playerZ, 31.2, 30.4) < 3.2) {
      this.lootSled();
      return;
    }
    for (const w of this.walls) {
      if (w.hp < w.maxHp && dist(this.playerX, this.playerZ, w.x, w.z) < 2.2) {
        if (this.wood < 1) return this.toastMsg("Need wood to repair.");
        this.wood -= 1;
        w.hp = Math.min(w.maxHp, w.hp + 8);
        this.toastMsg("Palisade repaired.");
        return;
      }
    }
    if (this.cookedMeat > 0 && this.hunger < 70) this.eatMeat();
    else this.toastMsg("Nothing to use here.");
  }

  private stoke(): void {
    if (this.wood < 1) return this.toastMsg("Need wood to stoke the fire.");
    this.wood -= 1;
    this.fuel = clamp(this.fuel + 16, 0, 100);
    if (this.fuel > 80 && this.fireTier < 3) {
      this.fireTier += 1;
      this.toastMsg(`Fire surges to tier ${this.fireTier}.`);
    } else this.toastMsg("The campfire takes the wood.");
    this.audio.chop();
  }

  private lootSled(): void {
    if (this.bear.alive) return this.toastMsg("The Alpha Grizzly guards the sled.");
    if (this.sledLooted) return this.toastMsg("The sled is empty.");
    this.sledLooted = true;
    this.wood += 8;
    this.iron += 3;
    this.pelts += 2;
    this.cookedMeat += 2;
    this.audio.pickup();
    this.toastMsg("Supply sled looted: wood, iron, pelts, food.");
  }

  private tryPlace(x: number, z: number): void {
    if (!this.placeMode) return;
    if (Math.hypot(x, z) > MAP - 2) return;
    if (this.placeMode === "wall") {
      const cost = 3;
      if (this.wood < cost) return this.toastMsg("Need 3 wood for a wall.");
      this.wood -= cost;
      const yaw = Math.atan2(x, z) + Math.PI / 2;
      this.addWall({ id: this.id(), x, z, yaw, hp: 28, maxHp: 28, reinforced: true });
      this.audio.chop();
      this.toastMsg("Palisade raised.");
    } else if (this.placeMode === "trap") {
      if (this.wood < 2 || this.pelts < 1) return this.toastMsg("Need 2 wood and 1 pelt.");
      this.wood -= 2;
      this.pelts -= 1;
      this.addTrap({ id: this.id(), x, z, armed: true, snapT: 0 });
      this.toastMsg("Wolf trap set.");
    } else if (this.placeMode === "lantern") {
      if (this.wood < 2 || this.pelts < 1) return this.toastMsg("Need 2 wood and 1 pelt.");
      this.wood -= 2;
      this.pelts -= 1;
      this.addLantern({ id: this.id(), x, z });
      this.toastMsg("Lantern post lit.");
    }
  }

  private addWall(w: WallState): void {
    this.walls.push(w);
    const mesh = makePalisade(w.reinforced);
    mesh.position.set(w.x, 0, w.z);
    mesh.rotation.y = w.yaw;
    this.scene.add(mesh);
    this.wallMeshes.set(w.id, mesh);
  }

  private addTrap(t: TrapState): void {
    this.traps.push(t);
    const mesh = makeTrap(t.armed);
    mesh.position.set(t.x, 0, t.z);
    this.scene.add(mesh);
    this.trapMeshes.set(t.id, mesh);
  }

  private addLantern(l: LanternState): void {
    this.lanterns.push(l);
    const vis = makeLantern();
    vis.group.position.set(l.x, 0, l.z);
    this.scene.add(vis.group);
    this.lanternMeshes.set(l.id, vis);
  }

  private addPickup(kind: Pickup["kind"], x: number, z: number, amount: number): void {
    const p: Pickup = { id: this.id(), kind, x, z, amount };
    this.pickups.push(p);
    const mesh = makePickup(kind);
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);
    this.pickupMeshes.set(p.id, mesh);
  }

  private toastMsg(msg: string): void {
    this.toast = msg;
    this.toastT = 2.4;
  }

  private frame(): void {
    if (!this.running) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastT) / 1000);
    this.lastT = now;
    this.input.beginFrame();
    this.input.poll();
    if (this.input.state.pausePressed && this.screen === "play") this.screen = "pause";
    if (this.input.state.usingTouch) {
      /* keep */
    }

    if (this.screen === "play") this.updatePlay(dt);
    else this.updateAmbient(dt);

    this.updateVisuals(dt);
    const showActors = this.screen === "play" || this.screen === "pause" || this.screen === "over";
    this.playerVis.group.visible = showActors;
    this.bearMesh.visible = showActors && this.bear.alive;
    this.renderHud();
    this.renderer.render(this.scene, this.camera);
    this.input.endFrame();
  }

  private updateAmbient(dt: number): void {
    this.titleOrbit += dt * 0.18;
    const r = 15;
    this.camera.position.set(Math.cos(this.titleOrbit) * r, 12, Math.sin(this.titleOrbit) * r);
    this.camera.lookAt(-4.5, 1.1, 0);
    this.cycleT += dt * 0.35;
    this.fuel = 70;
    this.updateLights(dt);
    this.updateParticles(dt, true);
  }

  private updatePlay(dt: number): void {
    this.cycleT += dt;
    if (this.cycleT >= CYCLE) {
      this.cycleT -= CYCLE;
      this.day += 1;
      this.nightSpawned = false;
      this.onDawn();
    }
    const { phase } = this.phaseInfo();
    if ((phase === "dusk" || phase === "night") && !this.nightSpawned) {
      this.spawnWolves();
      this.nightSpawned = true;
    }
    if (phase === "day" && this.wolves.length) this.despawnWolves();

    this.handleInput(dt);
    this.updatePlayer(dt);
    this.updateDeer(dt);
    this.updateWolves(dt);
    this.updateBear(dt);
    this.updateArrows(dt);
    this.updatePickups();
    this.updateVitals(dt);
    this.updateLights(dt);
    this.updateParticles(dt, false);
    this.updateCamera(dt);

    this.saveT += dt;
    if (this.saveT > 4) {
      this.saveT = 0;
      writeSave(this.snapshot());
    }
    if (this.toastT > 0) this.toastT -= dt;
    else this.toast = "";

    if (this.health <= 0) {
      this.health = 0;
      this.screen = "over";
      writeSave(this.snapshot());
    }
  }

  private onDawn(): void {
    this.toastMsg(`Day ${this.day}. The woods are quiet again.`);
    for (const t of this.trees) {
      if (t.felled && Math.random() < 0.45) {
        t.felled = false;
        t.hp = t.maxHp;
        this.addTreeMesh(t);
      }
    }
    if (this.deer.filter((d) => d.alive).length < 3) this.spawnDeer();
    this.fuel = clamp(this.fuel - 4, 0, 100);
  }

  private spawnWolves(): void {
    const blizzard = this.isBlizzard();
    const count = 2 + Math.min(6, this.day) + (blizzard ? 2 : 0);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random();
      const r = 22 + Math.random() * 8;
      const w: WolfState = {
        id: this.id(),
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        yaw: 0,
        hp: 4 + Math.floor(this.day / 3),
        alive: true,
        stunned: 0,
        attackCd: 0,
        target: "wander",
      };
      this.wolves.push(w);
      const mesh = makeWolf();
      mesh.position.set(w.x, 0, w.z);
      this.scene.add(mesh);
      this.wolfMeshes.set(w.id, mesh);
    }
    this.audio.growl();
    this.toastMsg(blizzard ? "Blizzard night. Wolves close in." : "Wolves prowl beyond the firelight.");
  }

  private despawnWolves(): void {
    for (const w of this.wolves) {
      const m = this.wolfMeshes.get(w.id);
      if (m) this.scene.remove(m);
    }
    this.wolves = [];
    this.wolfMeshes.clear();
  }

  private handleInput(dt: number): void {
    const s = this.input.state;
    if (s.craftPressed) this.craftOpen = !this.craftOpen;
    if (s.buildPressed) this.onHudAction("build");
    if (s.trapsPressed) this.onHudAction("traps");
    if (s.fifthPressed) this.fifthAction();
    if (s.cycleTool) {
      const order: Tool[] = this.hasTorch ? ["axe", "bow", "torch"] : ["axe", "bow"];
      const i = order.indexOf(this.tool);
      this.tool = order[(i + s.cycleTool + order.length) % order.length]!;
      if (this.tool === "torch") this.torchLit = true;
    }
    if (s.interactPressed) this.interact();

    this.updateAim();

    if (this.placeMode && (s.pointerPressed || s.interactPressed)) {
      this.tryPlace(this.aimPoint.x, this.aimPoint.z);
    } else if (!this.placeMode && (s.attackPressed || s.pointerPressed || (s.attack && this.attackCd <= 0))) {
      this.attack();
    }
    void dt;
  }

  private updateAim(): void {
    const s = this.input.state;
    if (s.hasAim && s.usingGamepad) {
      this.playerYaw = Math.atan2(s.aimX, s.aimZ);
      this.aimPoint.set(this.playerX + s.aimX * 8, 0, this.playerZ + s.aimZ * 8);
      return;
    }
    const ndc = new THREE.Vector2(
      (s.pointerX / this.canvas.clientWidth) * 2 - 1,
      -(s.pointerY / this.canvas.clientHeight) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      this.aimPoint.copy(hit);
      if (!s.usingTouch || s.pointerDown) {
        this.playerYaw = Math.atan2(hit.x - this.playerX, hit.z - this.playerZ);
      }
    }
  }

  private attack(): void {
    if (this.attackCd > 0) return;
    this.swingT = 0.28;
    if (this.tool === "bow") {
      this.attackCd = this.hasRecurve ? 0.42 : 0.58;
      const speed = this.hasRecurve ? 28 : 22;
      const yaw = this.playerYaw;
      const mesh = makeArrow();
      mesh.position.set(this.playerX, 1.0, this.playerZ);
      this.scene.add(mesh);
      this.arrows.push({
        mesh,
        x: this.playerX,
        z: this.playerZ,
        vx: Math.sin(yaw) * speed,
        vz: Math.cos(yaw) * speed,
        life: this.hasRecurve ? 1.3 : 0.95,
        dmg: this.hasRecurve ? 2.4 : 1.5,
      });
      this.audio.bow();
      return;
    }
    this.attackCd = this.hasReinforcedAxe ? 0.32 : 0.42;
    this.audio.chop();
    const reach = 2.3;
    const fx = this.playerX + Math.sin(this.playerYaw) * 1.3;
    const fz = this.playerZ + Math.cos(this.playerYaw) * 1.3;
    for (const t of this.trees) {
      if (!t.felled && dist(fx, fz, t.x, t.z) < reach) {
        t.hp -= this.hasReinforcedAxe ? 2 : 1;
        this.shake = 0.12;
        if (t.hp <= 0) {
          t.felled = true;
          this.treesChopped += 1;
          this.addTreeMesh(t);
          const n = 2 + Math.floor(Math.random() * 3);
          this.addPickup("wood", t.x + 0.6, t.z, n);
          this.toastMsg(`Pine felled. +${n} wood nearby.`);
        }
        return;
      }
    }
    const dmg = this.hasReinforcedAxe ? 2.2 : 1.3;
    for (const d of this.deer) {
      if (d.alive && dist(fx, fz, d.x, d.z) < reach) {
        this.hitDeer(d, dmg);
        return;
      }
    }
    for (const w of this.wolves) {
      if (w.alive && dist(fx, fz, w.x, w.z) < reach) {
        this.hitWolf(w, dmg);
        return;
      }
    }
    if (this.bear.alive && dist(fx, fz, this.bear.x, this.bear.z) < 2.8) {
      this.hitBear(dmg);
    }
  }

  private hitDeer(d: DeerState, dmg: number): void {
    d.hp -= dmg;
    d.tx = d.x + (d.x - this.playerX) * 2;
    d.tz = d.z + (d.z - this.playerZ) * 2;
    this.shake = 0.1;
    if (d.hp <= 0) {
      d.alive = false;
      this.deerHunted += 1;
      const mesh = this.deerMeshes.get(d.id);
      if (mesh) mesh.visible = false;
      this.addPickup("meat", d.x, d.z, 1);
      this.addPickup("pelt", d.x + 0.5, d.z + 0.3, 1);
      this.toastMsg("Stag down. Venison and pelt dropped.");
    }
  }

  private hitWolf(w: WolfState, dmg: number): void {
    w.hp -= dmg;
    this.shake = 0.14;
    this.audio.hurt();
    if (w.hp <= 0) {
      w.alive = false;
      this.wolvesKilled += 1;
      const mesh = this.wolfMeshes.get(w.id);
      if (mesh) mesh.visible = false;
      if (Math.random() < 0.55) this.addPickup("pelt", w.x, w.z, 1);
    }
  }

  private hitBear(dmg: number): void {
    this.bear.hp -= dmg;
    this.shake = 0.2;
    this.audio.growl();
    if (this.bear.hp <= 0) {
      this.bear.alive = false;
      this.bearMesh.visible = false;
      this.addPickup("pelt", this.bear.x, this.bear.z, 3);
      this.addPickup("iron", this.bear.x + 0.8, this.bear.z, 2);
      this.toastMsg("The Alpha Grizzly falls. The sled is yours.");
    }
  }

  private updatePlayer(dt: number): void {
    const s = this.input.state;
    const speed = 6.4;
    let nx = this.playerX + s.moveX * speed * dt;
    let nz = this.playerZ + s.moveZ * speed * dt;
    nx = clamp(nx, -MAP, MAP);
    nz = clamp(nz, -MAP, MAP);
    if (!this.blocked(nx, this.playerZ)) this.playerX = nx;
    if (!this.blocked(this.playerX, nz)) this.playerZ = nz;
    if (Math.hypot(s.moveX, s.moveZ) > 0.1 && !s.hasAim && !s.pointerDown) {
      this.playerYaw = approachAngle(this.playerYaw, Math.atan2(s.moveX, s.moveZ), 10 * dt);
    }
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.swingT = Math.max(0, this.swingT - dt);
    const bob = Math.hypot(s.moveX, s.moveZ) > 0.1 ? Math.sin(performance.now() * 0.012) * 0.05 : 0;
    this.playerVis.group.position.set(this.playerX, bob, this.playerZ);
    this.playerVis.group.rotation.y = this.playerYaw;
    this.playerVis.axe.visible = this.tool === "axe";
    this.playerVis.bow.visible = this.tool === "bow";
    this.playerVis.torch.visible = this.tool === "torch" && this.torchLit;
    this.playerVis.cloak.visible = this.hasCloak;
    this.playerVis.axe.rotation.x = this.swingT > 0 ? -1.2 * (this.swingT / 0.28) : 0;
  }

  private blocked(x: number, z: number): boolean {
    if (dist(x, z, -5.6, -4.8) < 2.1) return true;
    for (const t of this.trees) {
      if (!t.felled && dist(x, z, t.x, t.z) < 0.85 * t.scale) return true;
    }
    for (const r of this.rocks) {
      if (dist(x, z, r.x, r.z) < r.r) return true;
    }
    for (const w of this.walls) {
      if (w.hp > 0 && dist(x, z, w.x, w.z) < 0.85) return true;
    }
    return false;
  }

  private updateDeer(dt: number): void {
    for (const d of this.deer) {
      if (!d.alive) continue;
      d.wanderT -= dt;
      const flee = dist(d.x, d.z, this.playerX, this.playerZ) < 7;
      if (flee) {
        d.tx = d.x + (d.x - this.playerX);
        d.tz = d.z + (d.z - this.playerZ);
      } else if (d.wanderT <= 0) {
        d.wanderT = 2 + Math.random() * 3;
        d.tx = d.x + (Math.random() - 0.5) * 10;
        d.tz = d.z + (Math.random() - 0.5) * 10;
      }
      const dx = d.tx - d.x;
      const dz = d.tz - d.z;
      const m = Math.hypot(dx, dz) || 1;
      const spd = flee ? 4.4 : 1.5;
      d.x = clamp(d.x + (dx / m) * spd * dt, -MAP, MAP);
      d.z = clamp(d.z + (dz / m) * spd * dt, -MAP, MAP);
      d.yaw = Math.atan2(dx, dz);
      const mesh = this.deerMeshes.get(d.id);
      if (mesh) {
        mesh.position.set(d.x, 0, d.z);
        mesh.rotation.y = d.yaw;
      }
    }
  }

  private inWarmLight(x: number, z: number): boolean {
    if (dist(x, z, 0, 0) < this.fireRadius()) return true;
    if (dist(x, z, -5.6, -4.8) < 3.4 + this.cabinLevel) return true;
    for (const l of this.lanterns) {
      if (dist(x, z, l.x, l.z) < 5.2) return true;
    }
    if (this.torchLit && this.tool === "torch" && dist(x, z, this.playerX, this.playerZ) < 3.4) return true;
    return false;
  }

  private updateWolves(dt: number): void {
    const fireOut = this.fuel <= 1;
    const blizzard = this.isBlizzard();
    this.growlT -= dt;
    for (const w of this.wolves) {
      if (!w.alive) continue;
      w.stunned = Math.max(0, w.stunned - dt);
      w.attackCd = Math.max(0, w.attackCd - dt);
      const mesh = this.wolfMeshes.get(w.id);
      if (w.stunned > 0) {
        if (mesh) mesh.rotation.z = 0.6;
        continue;
      }
      if (mesh) mesh.rotation.z = 0;

      for (const t of this.traps) {
        if (t.armed && dist(w.x, w.z, t.x, t.z) < 0.7) {
          t.armed = false;
          t.snapT = 0.4;
          w.stunned = 2.4;
          w.hp -= 2.5;
          this.audio.trap();
          this.shake = 0.18;
          const tm = this.trapMeshes.get(t.id);
          if (tm) {
            this.scene.remove(tm);
            const snapped = makeTrap(false);
            snapped.position.set(t.x, 0, t.z);
            this.scene.add(snapped);
            this.trapMeshes.set(t.id, snapped);
          }
          if (w.hp <= 0) {
            w.alive = false;
            this.wolvesKilled += 1;
            if (mesh) mesh.visible = false;
          }
        }
      }
      if (!w.alive) continue;

      const lit = this.inWarmLight(w.x, w.z);
      const hesitate = lit && !fireOut && !blizzard;
      let tx = this.playerX;
      let tz = this.playerZ;
      let wall: WallState | null = null;
      for (const pal of this.walls) {
        if (pal.hp > 0 && dist(w.x, w.z, pal.x, pal.z) < 1.6) wall = pal;
      }
      if (wall) {
        tx = wall.x;
        tz = wall.z;
        if (w.attackCd <= 0) {
          wall.hp -= blizzard ? 3 : 2;
          w.attackCd = 0.8;
          if (wall.hp <= 0) {
            const wm = this.wallMeshes.get(wall.id);
            if (wm) wm.visible = false;
            this.toastMsg("A palisade section is breached!");
          }
        }
      } else if (hesitate) {
        const a = Math.atan2(w.x, w.z) + dt * 0.35;
        const r = this.fireRadius() + 2.4;
        tx = Math.cos(a) * r;
        tz = Math.sin(a) * r;
      }

      const dx = tx - w.x;
      const dz = tz - w.z;
      const m = Math.hypot(dx, dz) || 1;
      const spd = hesitate ? 1.6 : fireOut ? 4.4 : 3.3;
      w.x += (dx / m) * spd * dt;
      w.z += (dz / m) * spd * dt;
      w.yaw = Math.atan2(dx, dz);
      if (mesh) {
        mesh.position.set(w.x, 0, w.z);
        mesh.rotation.y = w.yaw;
      }

      if (!wall && dist(w.x, w.z, this.playerX, this.playerZ) < 1.35 && w.attackCd <= 0) {
        const dmg = fireOut ? 14 : blizzard ? 11 : 8;
        this.health -= dmg;
        w.attackCd = 1.05;
        this.shake = 0.28;
        this.audio.hurt();
        if (this.growlT <= 0) {
          this.audio.growl();
          this.growlT = 2.5;
        }
      }
    }
  }

  private updateBear(dt: number): void {
    if (!this.bear.alive) return;
    this.bear.attackCd = Math.max(0, this.bear.attackCd - dt);
    const d = dist(this.bear.x, this.bear.z, this.playerX, this.playerZ);
    let tx = 34 + Math.sin(performance.now() * 0.0004) * 3;
    let tz = 33 + Math.cos(performance.now() * 0.0004) * 3;
    if (d < 12) {
      tx = this.playerX;
      tz = this.playerZ;
    }
    const dx = tx - this.bear.x;
    const dz = tz - this.bear.z;
    const m = Math.hypot(dx, dz) || 1;
    const spd = d < 12 ? 3.1 : 1.2;
    this.bear.x += (dx / m) * spd * dt;
    this.bear.z += (dz / m) * spd * dt;
    this.bear.yaw = Math.atan2(dx, dz);
    this.bearMesh.position.set(this.bear.x, 0, this.bear.z);
    this.bearMesh.rotation.y = this.bear.yaw;
    if (d < 2.2 && this.bear.attackCd <= 0) {
      this.health -= 18;
      this.bear.attackCd = 1.3;
      this.shake = 0.35;
      this.audio.hurt();
      this.audio.growl();
    }
  }

  private updateArrows(dt: number): void {
    for (const a of this.arrows) {
      a.life -= dt;
      a.x += a.vx * dt;
      a.z += a.vz * dt;
      a.mesh.position.set(a.x, 1.0, a.z);
      a.mesh.rotation.y = Math.atan2(a.vx, a.vz);
      for (const d of this.deer) {
        if (d.alive && dist(a.x, a.z, d.x, d.z) < 0.9) {
          this.hitDeer(d, a.dmg);
          a.life = 0;
        }
      }
      for (const w of this.wolves) {
        if (w.alive && dist(a.x, a.z, w.x, w.z) < 0.85) {
          this.hitWolf(w, a.dmg);
          a.life = 0;
        }
      }
      if (this.bear.alive && dist(a.x, a.z, this.bear.x, this.bear.z) < 1.4) {
        this.hitBear(a.dmg);
        a.life = 0;
      }
    }
    this.arrows = this.arrows.filter((a) => {
      if (a.life <= 0) {
        this.scene.remove(a.mesh);
        return false;
      }
      return true;
    });
  }

  private updatePickups(): void {
    for (const p of this.pickups) {
      if (dist(this.playerX, this.playerZ, p.x, p.z) < 1.3) {
        if (p.kind === "wood") this.wood += p.amount;
        if (p.kind === "pelt") this.pelts += p.amount;
        if (p.kind === "meat") this.rawMeat += p.amount;
        if (p.kind === "iron") this.iron += p.amount;
        p.amount = 0;
        const mesh = this.pickupMeshes.get(p.id);
        if (mesh) this.scene.remove(mesh);
        this.audio.pickup();
      }
    }
    this.pickups = this.pickups.filter((p) => p.amount > 0);
  }

  private updateVitals(dt: number): void {
    const { phase } = this.phaseInfo();
    const blizzard = this.isBlizzard();
    const night = phase === "night" || phase === "dusk";
    const burn = (night ? 1.15 : 0.7) * (blizzard ? 1.7 : 1) * (0.85 + this.fireTier * 0.05);
    this.fuel = clamp(this.fuel - burn * dt * 1.15, 0, 100);

    const warm = this.inWarmLight(this.playerX, this.playerZ);
    let drain = night ? 3.4 : 1.3;
    if (blizzard) drain *= 1.7;
    if (this.fuel <= 1 && night) drain *= 1.8;
    if (this.hasCloak) drain *= 0.5;
    if (warm) this.warmth = clamp(this.warmth + 10 * dt, 0, 100);
    else this.warmth = clamp(this.warmth - drain * dt, 0, 100);

    this.hunger = clamp(this.hunger - dt * 0.55, 0, 100);
    if (this.warmth <= 0) this.health -= dt * (blizzard ? 6 : 3.5);
    if (this.hunger <= 0) this.health -= dt * 1.6;
    if (warm && this.hunger > 40) this.health = clamp(this.health + dt * 1.2, 0, 100);

    const fireDist = dist(this.playerX, this.playerZ, 0, 0);
    this.audio.setFire(clamp((this.fuel / 100) * (1.2 - fireDist / 28), 0, 1));
    this.audio.setWind(blizzard ? 1 : night ? 0.35 : 0.12);
  }

  private updateLights(dt: number): void {
    const { phase } = this.phaseInfo();
    const blizzard = this.isBlizzard();
    let sky = 0x15202c;
    let sunCol = 0x8aa0c0;
    let sunI = 0.34;
    let hemiI = 0.46;
    let fogD = 0.028;
    if (phase === "day") {
      sky = 0xd5e4ef;
      sunCol = 0xffe2b0;
      sunI = 1.4;
      hemiI = 0.62;
      fogD = 0.007;
    } else if (phase === "dawn") {
      sky = 0x8aa0b4;
      sunCol = 0xffc090;
      sunI = 0.8;
      hemiI = 0.5;
      fogD = 0.018;
    } else if (phase === "dusk") {
      sky = 0x3a4a62;
      sunCol = 0xff8a4a;
      sunI = 0.55;
      hemiI = 0.4;
      fogD = 0.022;
    }
    if (blizzard) {
      sky = 0x1a2834;
      sunI *= 0.45;
      fogD = 0.045;
    }
    const bg = this.scene.background as THREE.Color;
    bg.lerp(new THREE.Color(sky), 1 - Math.exp(-2 * dt));
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(bg);
    fog.density = damp(fog.density, fogD, 2, dt);
    this.sun.color.lerp(new THREE.Color(sunCol), 1 - Math.exp(-2 * dt));
    this.sun.intensity = damp(this.sun.intensity, sunI, 2, dt);
    this.hemi.intensity = damp(this.hemi.intensity, hemiI, 2, dt);
    this.sun.position.set(phase === "day" ? 16 : -10, phase === "night" ? 18 : 26, 12);

    const flicker = 0.85 + Math.sin(performance.now() * 0.02) * 0.12 + Math.random() * 0.06;
    const strength = this.fuel / 100;
    this.fire.light.intensity = strength * 10 * flicker * (0.8 + this.fireTier * 0.25);
    this.fire.light.distance = 10 + this.fireRadius() * 1.4;
    this.fire.flames.forEach((f, i) => {
      f.visible = this.fuel > 1;
      f.scale.setScalar((0.7 + strength * 0.6) * (0.9 + Math.sin(performance.now() * 0.015 + i) * 0.12));
      f.rotation.y += dt * (2 + i);
    });
    this.playerVis.torchLight.intensity = this.tool === "torch" && this.torchLit ? 2.6 * flicker : 0;
  }

  private updateParticles(dt: number, title: boolean): void {
    const blizzard = this.isBlizzard() && !title;
    const pos = this.snow.geometry.attributes.position as THREE.BufferAttribute;
    const wind = blizzard ? 8 : 1.4;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i) + wind * dt;
      let y = pos.getY(i) - (blizzard ? 7 : 2.2) * dt;
      let z = pos.getZ(i) + (blizzard ? 3 : 0.4) * dt;
      if (y < 0) y = 18 + Math.random() * 4;
      if (x > 35) x = -35;
      if (z > 35) z = -35;
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    (this.snow.material as THREE.PointsMaterial).opacity = blizzard ? 0.95 : 0.55;
    (this.snow.material as THREE.PointsMaterial).size = blizzard ? 0.18 : 0.1;

    const sp = this.sparks.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sp.count; i++) {
      let y = sp.getY(i) + dt * (1.4 + Math.random());
      let x = sp.getX(i) + (Math.random() - 0.5) * dt;
      let z = sp.getZ(i) + (Math.random() - 0.5) * dt;
      if (y > 2.4 || this.fuel < 2) {
        x = (Math.random() - 0.5) * 0.5;
        y = 0.4;
        z = (Math.random() - 0.5) * 0.5;
      }
      sp.setXYZ(i, x, y, z);
    }
    sp.needsUpdate = true;
  }

  private updateCamera(dt: number): void {
    const portrait = this.camera.aspect < 0.8;
    const distCam = portrait ? 17 : 13.4;
    const height = portrait ? 18 : 15.2;
    this.camTarget.set(this.playerX, 0, this.playerZ);
    const desired = new THREE.Vector3(this.playerX + distCam * 0.72, height, this.playerZ + distCam * 0.72);
    this.camera.position.lerp(desired, 1 - Math.exp(-4 * dt));
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 1.4);
    }
    this.camera.lookAt(this.camTarget.x, 1.1, this.camTarget.z);
  }

  private updateVisuals(dt: number): void {
    for (const p of this.pickups) {
      const m = this.pickupMeshes.get(p.id);
      if (m) m.rotation.y += dt * 1.5;
    }
  }

  private promptText(): string {
    if (this.craftOpen) return "";
    const touch =
      this.input.state.usingTouch ||
      window.matchMedia("(pointer: coarse)").matches ||
      window.innerWidth <= 720;
    if (this.placeMode) return touch ? "Tap the snow to place · Campfire cancels" : "Click the snow to place · Campfire cancels";
    if (dist(this.playerX, this.playerZ, 0, 0) < 4.4) return touch ? "Campfire — stoke or cook" : "E / Campfire — stoke or cook";
    if (dist(this.playerX, this.playerZ, 31.2, 30.4) < 3.2) return this.bear.alive ? "The Alpha Grizzly guards this sled" : touch ? "Loot supply sled" : "E — loot supply sled";
    if (dist(this.playerX, this.playerZ, 34, 32) < 14) return "Frozen Lake — Night Exploration";
    return "";
  }

  private renderHud(): void {
    const { phase, remain } = this.phaseInfo();
    const nightsUntilStorm = (3 - (this.day % 3)) % 3;
    const snap: HudSnapshot = {
      screen: this.screen,
      day: this.day,
      phase,
      blizzard: this.isBlizzard(),
      nightsUntilStorm: this.day % 3 === 0 ? 0 : nightsUntilStorm,
      phaseRemain: remain,
      warmth: this.warmth,
      tempF: 28 + this.warmth * 0.55,
      fuel: this.fuel,
      fuelPips: clamp(Math.ceil(this.fuel / 20), 0, 5),
      fuelMax: 5,
      health: this.health,
      hunger: this.hunger,
      wood: this.wood,
      pelts: this.pelts,
      rawMeat: this.rawMeat,
      cookedMeat: this.cookedMeat,
      iron: this.iron,
      tool: this.tool,
      placeMode: this.placeMode,
      craftOpen: this.craftOpen,
      hasCloak: this.hasCloak,
      hasRecurve: this.hasRecurve,
      hasReinforcedAxe: this.hasReinforcedAxe,
      hasTorch: this.hasTorch,
      torchLit: this.torchLit,
      cabinLevel: this.cabinLevel,
      fireOut: this.fuel <= 1,
      muted: this.muted,
      prompt: this.screen === "play" ? this.promptText() : "",
      toast: this.toastT > 0 && !this.craftOpen ? this.toast : "",
      hasSave: hasSave(),
      daysSurvived: this.day,
      wolvesKilled: this.wolvesKilled,
      deerHunted: this.deerHunted,
      treesChopped: this.treesChopped,
      usingGamepad: this.input.state.usingGamepad,
      usingTouch: this.input.state.usingTouch,
      fifthLabel: phase === "day" || phase === "dawn" ? "Bow" : "Rest",
    };
    this.hud.render(snap);
  }

  private onResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };
}
