import * as THREE from "three";
import { AudioBus } from "./audio";
import { Hud } from "./hud";
import { Input } from "./input";
import { approachAngle, clamp, damp, dist, RNG } from "./math";
import { isLandscapePhone, isPortraitPhone, lockLandscapePlay, viewportSize, wantsTouchUi } from "./mobile";
import {
  makeArrow,
  makeBear,
  CABIN_CHIMNEY,
  CABIN_DOOR_HALF,
  CABIN_HX,
  CABIN_HZ,
  CABIN_WALL,
  makeCabin,
  makeCampfire,
  makeDeer,
  makeChip,
  makeDryingRack,
  makeFloorTile,
  makeGate,
  makeGround,
  makeLakeCracks,
  makeLantern,
  makePickup,
  makePalisade,
  makePine,
  makePlayer,
  makeRock,
  makeSled,
  makeSmokePuff,
  makeSnowdrift,
  makeStump,
  makeTrap,
  makeTreeHighlight,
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
  PropState,
  FloorState,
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
const PLAYER_RADIUS = 0.34;
const COLLIDE_ITERS = 3;

declare global {
  interface Window {
    __lastCampfire?: {
      player: () => { x: number; z: number };
      move: () => { x: number; z: number };
      screen: () => string;
      placing: () => boolean;
      trees: () => { x: number; z: number; scale: number; felled: boolean }[];
      rocks: () => { x: number; z: number; r: number }[];
      start: () => void;
      placeCabin: (x: number, z: number, yaw?: number) => void;
      teleport: (x: number, z: number) => void;
      spawnWolfAt: (x: number, z: number) => void;
      insideCabin: () => boolean;
      rest: () => void;
      cabin: () => { x: number; z: number; yaw: number; level: number };
      audio: () => { started: boolean; muted: boolean; silenced: boolean; ctx: string; master: number; music: number };
      setNight: () => void;
      playerMesh: () => { x: number; y: number; z: number; visible: boolean };
      roofFade: () => number;
    };
  }
}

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
  private cabinGroup: THREE.Group | null = null;
  private cabinRoof: THREE.Group | null = null;
  private cabinRoofMats: THREE.MeshStandardMaterial[] = [];
  private cabinRoofFade = 1;
  private cabinX = -5.6;
  private cabinZ = -4.8;
  private cabinYaw = 0.4;
  private placeYaw = 0;
  private ghost: THREE.Group | null = null;
  private ghostMode: PlaceMode = null;
  private ghostX = 0;
  private ghostZ = 0;
  private highlight: THREE.Mesh;
  private chips: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number }[] = [];
  private falling: { mesh: THREE.Group; t: number; tree: TreeState }[] = [];
  private smoke: { mesh: THREE.Mesh; life: number }[] = [];
  private floors: FloorState[] = [];
  private floorMeshes = new Map<number, THREE.Group>();
  private props: PropState[] = [];
  private propMeshes = new Map<number, THREE.Group>();
  private buildOpen = false;
  private stone = 0;
  private chopHold = 0;
  private velX = 0;
  private velZ = 0;
  private portraitDismissed = false;
  private snow: THREE.Points;
  private sparks: THREE.Points;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private aimPoint = new THREE.Vector3();
  private camTarget = new THREE.Vector3();
  private camFollowReady = false;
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
  private wood = 0;
  private pelts = 0;
  private rawMeat = 0;
  private cookedMeat = 0;
  private iron = 0;
  private hasCloak = false;
  private hasRecurve = false;
  private hasReinforcedAxe = false;
  private hasTorch = false;
  private torchLit = false;
  private cabinLevel = 0;
  private tool: Tool = "axe";
  private placeMode: PlaceMode = null;
  private craftOpen = false;
  private playerX = 0.8;
  private playerZ = 3.4;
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 220);
    this.scene.background = new THREE.Color(0x0c1622);
    this.scene.fog = new THREE.FogExp2(0xc5d6e4, 0.0046);

    this.hemi = new THREE.HemisphereLight(0x5a78a0, 0x8aa0b4, 0.52);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffd8a8, 1.48);
    this.sun.position.set(28, 12, 10);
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

    this.highlight = makeTreeHighlight();
    this.highlight.visible = false;
    this.scene.add(this.highlight);

    this.sled = makeSled();
    this.sled.position.set(31.2, 0, 30.4);
    this.sled.rotation.y = 0.6;
    this.scene.add(this.sled);

    this.playerVis = makePlayer();
    this.playerVis.group.scale.setScalar(1.92);
    this.scene.add(this.playerVis.group);

    this.bearMesh = makeBear();
    this.bearMesh.scale.setScalar(1.28);
    this.scene.add(this.bearMesh);

    this.snow = this.makeSnow();
    this.scene.add(this.snow);
    this.sparks = this.makeSparks();
    this.scene.add(this.sparks);

    this.buildWorld();
    this.spawnCampTrees();
    this.spawnDeer();
    const boot = new URLSearchParams(location.search);
    if (boot.get("night") === "1") this.cycleT = DAY + DUSK + 6;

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
    this.hud.onTap = (name) => this.input.tapAction(name);
    this.hud.onChopHold = (held) => this.input.setChopHeld(held);
    this.hud.onAttackHold = (held) => this.input.setAttackHeld(held);
    this.hud.onCraft = (id) => this.craft(id);
    this.hud.onBuild = (id) => this.chooseBuild(id);
    this.hud.onCloseDrawers = () => this.closeDrawers();
    this.hud.onRotatePlace = (dir) => this.rotatePlace(dir);
    this.hud.onConfirmPlace = () => this.confirmPlace();
    this.hud.onCancelPlace = () => this.cancelPlace();
    this.hud.onPortraitDismiss = () => {
      this.portraitDismissed = true;
      this.syncRotateOverlay();
    };
    this.hud.onFullscreen = () => {
      void lockLandscapePlay();
    };

    window.addEventListener("resize", this.onResize);
    window.addEventListener("orientationchange", this.onResize);
    window.visualViewport?.addEventListener("resize", this.onResize);
    this.onResize();
    this.exposeDebug();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  private exposeDebug(): void {
    window.__lastCampfire = {
      player: () => ({ x: this.playerX, z: this.playerZ }),
      move: () => ({ x: this.input.state.moveX, z: this.input.state.moveZ }),
      screen: () => this.screen,
      placing: () => !!this.placeMode,
      trees: () => this.trees.map((t) => ({ x: t.x, z: t.z, scale: t.scale, felled: t.felled })),
      rocks: () => this.rocks.map((r) => ({ x: r.x, z: r.z, r: r.r })),
      start: () => this.startNew(),
      placeCabin: (x, z, yaw = 0) => {
        this.cabinX = x;
        this.cabinZ = z;
        this.cabinYaw = yaw;
        this.cabinLevel = Math.max(1, this.cabinLevel);
        this.rebuildCabin();
      },
      teleport: (x, z) => {
        this.playerX = x;
        this.playerZ = z;
        this.velX = 0;
        this.velZ = 0;
        this.camFollowReady = false;
      },
      spawnWolfAt: (x, z) => {
        const w: WolfState = {
          id: this.id(),
          x,
          z,
          yaw: 0,
          hp: 6,
          alive: true,
          stunned: 0,
          attackCd: 0,
          target: "player",
        };
        this.wolves.push(w);
        const mesh = makeWolf();
        mesh.scale.setScalar(1.22);
        mesh.position.set(w.x, 0, w.z);
        this.scene.add(mesh);
        this.wolfMeshes.set(w.id, mesh);
      },
      insideCabin: () => this.playerInsideCabin(),
      rest: () => this.tryRest(),
      cabin: () => ({ x: this.cabinX, z: this.cabinZ, yaw: this.cabinYaw, level: this.cabinLevel }),
      audio: () => this.audio.debugState(),
      setNight: () => {
        this.cycleT = DAY + DUSK + 6;
      },
      playerMesh: () => ({
        x: this.playerVis.group.position.x,
        y: this.playerVis.group.position.y,
        z: this.playerVis.group.position.z,
        visible: this.playerVis.group.visible,
      }),
      roofFade: () => this.cabinRoofFade,
    };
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
        if (camp > 15 && lake > 16 && creek > 3.2) break;
      }
      const tree: TreeState = {
        id: this.id(),
        x,
        z,
        hp: 3,
        maxHp: 3,
        felled: false,
        scale: rng.range(1.22, 1.72),
        rot: rng.range(0, Math.PI * 2),
      };
      this.trees.push(tree);
      this.addTreeMesh(tree);
    }
    const campRocks: [number, number, number][] = [
      [-4.2, 5.6, 1.18],
      [5.4, -4.2, 1.22],
      [-6.6, 2.8, 1.15],
      [6.2, -3.4, 1.2],
      [-8.8, -7.6, 0.98],
      [9.4, 4.6, 1.12],
      [-10.4, 6.8, 1.05],
    ];
    for (const [x, z, scale] of campRocks) {
      const rock = makeRock(scale);
      rock.position.set(x, 0, z);
      rock.rotation.y = x * 0.3;
      this.scene.add(rock);
      this.rocks.push({ x, z, r: 0.7 * scale });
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
    for (let i = 0; i < 42; i++) {
      const x = rng.range(-46, 46);
      const z = rng.range(-46, 46);
      if (Math.hypot(x, z) < 6.4) continue;
      const drift = makeSnowdrift(rng.range(0.75, 1.85));
      drift.position.set(x, 0, z);
      drift.rotation.y = rng.range(0, 6);
      this.scene.add(drift);
    }
    const campDrifts: [number, number, number][] = [
      [-7.2, 5.4, 1.28],
      [7.4, 5.6, 1.18],
      [-6.4, -6.2, 1.32],
      [6.8, -6.6, 1.22],
      [-12.2, 1.4, 1.48],
      [12.4, -1.6, 1.38],
      [-3.6, -8.4, 1.1],
      [4.2, 8.8, 1.16],
    ];
    for (const [x, z, scale] of campDrifts) {
      const drift = makeSnowdrift(scale);
      drift.position.set(x, 0, z);
      drift.rotation.y = x * 0.2;
      this.scene.add(drift);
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
      [-7.6, 5.4, 1.3],
      [8.8, -5.6, 1.26],
      [-8.4, 6.8, 1.32],
      [-9.6, -8.4, 1.4],
      [9.8, -9.2, 1.28],
      [-14.2, 8.2, 1.36],
      [-12.6, -12.4, 1.44],
      [12.2, -13.4, 1.3],
      [-16.4, -2.2, 1.22],
      [15.6, -2.8, 1.38],
      [-6.8, 15.4, 1.34],
      [4.8, -16.2, 1.26],
      [-15.8, 12.6, 1.3],
      [13.8, 12.2, 1.24],
    ];
    for (const [x, z, scale] of spots) {
      const tree: TreeState = {
        id: this.id(),
        x,
        z,
        hp: 3,
        maxHp: 3,
        felled: false,
        scale,
        rot: x * 0.2,
      };
      this.trees.push(tree);
      this.addTreeMesh(tree);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.18;
      const r = 17.4 + (i % 3) * 1.3;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.hypot(x - 34, z - 32) < 16) continue;
      const tree: TreeState = {
        id: this.id(),
        x,
        z,
        hp: 3,
        maxHp: 3,
        felled: false,
        scale: 1.32 + (i % 4) * 0.1,
        rot: a,
      };
      this.trees.push(tree);
      this.addTreeMesh(tree);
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
      mesh.scale.setScalar(1.18);
      mesh.position.set(d.x, 0, d.z);
      this.scene.add(mesh);
      this.deerMeshes.set(d.id, mesh);
    }
  }

  private makeSnow(): THREE.Points {
    const n = 900;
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
    const n = 64;
    const pos = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffd090,
      size: 0.24,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return new THREE.Points(geo, mat);
  }

  private startNew(): void {
    void this.audio.unlock();
    void lockLandscapePlay();
    this.audio.click();
    clearSave();
    this.resetState();
    this.screen = "play";
    this.toast = "";
    this.toastT = 0;
  }

  private continueRun(): void {
    const data = loadSave();
    if (!data) return;
    void this.audio.unlock();
    void lockLandscapePlay();
    this.audio.click();
    this.applySave(data);
    this.screen = "play";
    this.toastMsg("The camp still stands.");
  }

  private resetState(): void {
    this.day = 1;
    this.cycleT = new URLSearchParams(location.search).get("night") === "1" ? DAY + DUSK + 6 : 8;
    this.warmth = 78;
    this.fuel = 62;
    this.fireTier = 1;
    this.health = 100;
    this.hunger = 82;
    this.wood = 0;
    this.stone = 0;
    this.pelts = 0;
    this.rawMeat = 0;
    this.cookedMeat = 0;
    this.iron = 0;
    this.hasCloak = false;
    this.hasRecurve = false;
    this.hasReinforcedAxe = false;
    this.hasTorch = false;
    this.torchLit = false;
    this.cabinLevel = 0;
    this.cabinX = -5.6;
    this.cabinZ = -4.8;
    this.cabinYaw = 0.4;
    this.placeYaw = 0;
    this.clearGhost();
    this.tool = "axe";
    this.placeMode = null;
    this.craftOpen = false;
    this.buildOpen = false;
    this.playerX = 0.8;
    this.playerZ = 3.4;
    this.playerYaw = Math.PI * 0.25;
    this.camFollowReady = false;
    this.health = 100;
    this.sledLooted = false;
    this.bear = { x: 34, z: 33.5, yaw: 0, hp: 220, alive: true, attackCd: 0 };
    this.wolvesKilled = 0;
    this.deerHunted = 0;
    this.treesChopped = 0;
    this.nightSpawned = false;
    this.clearActors();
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
    for (const f of this.floors) this.scene.remove(this.floorMeshes.get(f.id)!);
    for (const p of this.props) this.scene.remove(this.propMeshes.get(p.id)!);
    for (const w of this.walls) this.scene.remove(this.wallMeshes.get(w.id)!);
    for (const t of this.traps) this.scene.remove(this.trapMeshes.get(t.id)!);
    for (const l of this.lanterns) this.scene.remove(this.lanternMeshes.get(l.id)!.group);
    for (const p of this.pickups) this.scene.remove(this.pickupMeshes.get(p.id)!);
    for (const w of this.wolves) {
      const m = this.wolfMeshes.get(w.id);
      if (m) this.scene.remove(m);
    }
    this.floors = [];
    this.props = [];
    this.walls = [];
    this.traps = [];
    this.lanterns = [];
    this.floorMeshes.clear();
    this.propMeshes.clear();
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
    this.stone = s.stone ?? 0;
    this.hasCloak = s.hasCloak;
    this.hasRecurve = s.hasRecurve;
    this.hasReinforcedAxe = s.hasReinforcedAxe;
    this.hasTorch = s.hasTorch;
    this.cabinLevel = s.cabinLevel;
    this.cabinX = s.cabinX ?? -5.6;
    this.cabinZ = s.cabinZ ?? -4.8;
    this.cabinYaw = s.cabinYaw ?? 0.4;
    this.playerX = s.playerX;
    this.playerZ = s.playerZ;
    this.camFollowReady = false;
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
    for (const f of s.floors ?? []) this.addFloor(f);
    for (const p of s.props ?? []) this.addProp(p);
    this.rebuildCabin();
    this.spawnDeer();
    this.nextId = 5000;
    this.resolvePlayerCollision();
  }

  private snapshot(): SaveData {
    return {
      version: 2,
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
      stone: this.stone,
      hasCloak: this.hasCloak,
      hasRecurve: this.hasRecurve,
      hasReinforcedAxe: this.hasReinforcedAxe,
      hasTorch: this.hasTorch,
      cabinLevel: this.cabinLevel,
      cabinX: this.cabinX,
      cabinZ: this.cabinZ,
      cabinYaw: this.cabinYaw,
      playerX: this.playerX,
      playerZ: this.playerZ,
      trees: this.trees,
      walls: this.walls,
      traps: this.traps,
      lanterns: this.lanterns,
      floors: this.floors,
      props: this.props,
      sledLooted: this.sledLooted,
      bearDead: !this.bear.alive,
      wolvesKilled: this.wolvesKilled,
      deerHunted: this.deerHunted,
      treesChopped: this.treesChopped,
      muted: this.muted,
    };
  }

  private rebuildCabin(): void {
    if (this.cabinGroup) this.scene.remove(this.cabinGroup);
    this.cabinGroup = null;
    this.cabinRoof = null;
    this.cabinRoofMats = [];
    if (this.cabinLevel <= 0) return;
    this.cabinGroup = makeCabin(this.cabinLevel);
    this.cabinGroup.position.set(this.cabinX, 0, this.cabinZ);
    this.cabinGroup.rotation.y = this.cabinYaw;
    this.cabinRoof = (this.cabinGroup.userData.roof as THREE.Group | undefined) ?? null;
    this.cabinRoofMats = (this.cabinGroup.userData.roofMats as THREE.MeshStandardMaterial[] | undefined) ?? [];
    this.cabinRoofFade = this.playerInsideCabin() ? 0.08 : 1;
    this.applyCabinRoofFade();
    this.scene.add(this.cabinGroup);
  }

  private closeDrawers(): void {
    this.craftOpen = false;
    this.buildOpen = false;
  }

  private cancelPlace(): void {
    this.placeMode = null;
    this.clearGhost();
    this.toastMsg("Placement cancelled.");
  }

  private confirmPlace(): void {
    if (!this.placeMode) return;
    this.updateAim();
    this.updateGhost();
    this.tryPlace(this.ghostX, this.ghostZ);
  }

  private rotatePlace(dir: number): void {
    if (!this.placeMode || !dir) return;
    const step = Math.PI / 2;
    this.placeYaw = (this.placeYaw + Math.sign(dir) * step + Math.PI * 2) % (Math.PI * 2);
    this.audio.click();
    this.updateGhost();
  }

  private clearGhost(): void {
    if (this.ghost) this.scene.remove(this.ghost);
    this.ghost = null;
    this.ghostMode = null;
  }

  private makePlaceGhost(mode: PlaceMode): THREE.Group | null {
    if (!mode) return null;
    let group: THREE.Group;
    if (mode === "wall") group = makePalisade(true);
    else if (mode === "trap") group = makeTrap(true);
    else if (mode === "lantern") group = makeLantern().group;
    else if (mode === "floor") group = makeFloorTile();
    else if (mode === "cabin") group = makeCabin(1);
    else if (mode === "gate") group = makeGate();
    else if (mode === "workbench") group = makeWorkbench();
    else group = makeDryingRack();
    group.traverse((obj) => {
      const light = obj as THREE.Light;
      if (light.isLight) light.visible = false;
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.material = new THREE.MeshStandardMaterial({
        color: 0x9fd4ff,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        roughness: 0.55,
        metalness: 0.04,
        emissive: 0x3a88c8,
        emissiveIntensity: 0.55,
        flatShading: true,
      });
    });
    return group;
  }

  private updateGhost(): void {
    if (!this.placeMode) {
      this.clearGhost();
      return;
    }
    if (this.ghostMode !== this.placeMode || !this.ghost) {
      this.clearGhost();
      this.ghost = this.makePlaceGhost(this.placeMode);
      this.ghostMode = this.placeMode;
      if (this.ghost) this.scene.add(this.ghost);
    }
    if (!this.ghost) return;
    let x = this.aimPoint.x;
    let z = this.aimPoint.z;
    const pointerIdle = Math.hypot(this.input.state.pointerX, this.input.state.pointerY) < 2;
    if (pointerIdle) {
      x = this.playerX + Math.sin(this.playerYaw) * 3.2;
      z = this.playerZ + Math.cos(this.playerYaw) * 3.2;
    }
    if (this.placeMode === "floor") {
      x = Math.round(x / 2.05) * 2.05;
      z = Math.round(z / 2.05) * 2.05;
    }
    this.ghostX = x;
    this.ghostZ = z;
    this.ghost.position.set(x, 0, z);
    this.ghost.rotation.y = this.placeYaw;
    this.ghost.visible = Math.hypot(x, z) <= MAP - 2;
  }

  private onHudAction(name: "craft" | "build" | "campfire" | "traps" | "fifth" | "chop"): void {
    void this.audio.unlock();
    this.audio.click();
    if (this.screen !== "play") return;
    if (name === "craft") {
      this.craftOpen = !this.craftOpen;
      this.buildOpen = false;
      this.placeMode = null;
      this.clearGhost();
    }
    if (name === "build") {
      this.buildOpen = !this.buildOpen;
      this.craftOpen = false;
      if (!this.buildOpen) {
        this.placeMode = null;
        this.clearGhost();
      }
    }
    if (name === "traps") {
      this.placeMode = this.placeMode === "trap" ? null : "trap";
      this.buildOpen = false;
      this.craftOpen = false;
      this.placeYaw = 0;
      if (!this.placeMode) this.clearGhost();
      this.toastMsg(this.placeMode ? "Tap to set a wolf trap." : "Trap placing cancelled.");
    }
    if (name === "campfire") this.interact();
    if (name === "fifth") this.fifthAction();
    if (name === "chop") this.chopNearest();
  }

  private chooseBuild(id: string): void {
    this.audio.click();
    if (id === "upgrade") {
      if (this.cabinLevel < 1) return this.toastMsg("Build the log cabin first.");
      if (this.cabinLevel > 1) return this.toastMsg("Cabin already upgraded.");
      if (this.wood < 8 || this.pelts < 3) return this.toastMsg("Need 8 wood and 3 pelts.");
      this.wood -= 8;
      this.pelts -= 3;
      this.cabinLevel = 2;
      this.rebuildCabin();
      this.toastMsg("Cabin upgraded. Warmth and rest improved.");
      return;
    }
    if (id === "fire") {
      if (this.wood < 4 || this.stone < 2) return this.toastMsg("Need 4 wood and 2 stone.");
      if (this.fireTier >= 3) return this.toastMsg("Campfire is already fully upgraded.");
      this.wood -= 4;
      this.stone -= 2;
      this.fireTier += 1;
      this.fuel = clamp(this.fuel + 20, 0, 100);
      this.toastMsg(`Campfire upgraded to tier ${this.fireTier}.`);
      return;
    }
    const modes: Record<string, PlaceMode> = {
      floor: "floor",
      cabin: "cabin",
      wall: "wall",
      gate: "gate",
      lantern: "lantern",
      workbench: "workbench",
      rack: "rack",
      trap: "trap",
    };
    const mode = modes[id];
    if (!mode) return;
    this.placeMode = mode;
    this.placeYaw = 0;
    this.buildOpen = false;
    this.craftOpen = false;
    this.toastMsg("Rotate, then tap the snow or Place.");
  }

  private fifthAction(): void {
    if (this.playerInsideCabin()) {
      this.tryRest();
      return;
    }
    const { phase } = this.phaseInfo();
    if (phase === "day" || phase === "dawn") {
      this.tool = this.tool === "bow" ? "axe" : "bow";
      this.toastMsg(this.tool === "bow" ? (this.hasRecurve ? "Recurve bow ready." : "Hunting bow ready.") : "Axe ready.");
    } else {
      this.tryRest();
    }
  }

  private tryRest(): void {
    const inside = this.playerInsideCabin();
    const nearCabin = this.cabinLevel > 0 && dist(this.playerX, this.playerZ, this.cabinX, this.cabinZ) < 5.4;
    const nearFire = dist(this.playerX, this.playerZ, 0, 0) < 4;
    if (!inside && !nearCabin && !nearFire) {
      this.toastMsg("Rest inside the cabin or by the campfire.");
      return;
    }
    if (!inside && this.wolves.some((w) => w.alive && dist(w.x, w.z, this.playerX, this.playerZ) < 10)) {
      this.toastMsg("Wolves are too close to rest.");
      return;
    }
    const { phase } = this.phaseInfo();
    const night = phase === "night" || phase === "dusk";
    if (night) this.cycleT = CYCLE - 0.1;
    this.health = clamp(this.health + 18 + this.cabinLevel * 6 + (inside ? 8 : 0), 0, 100);
    this.warmth = clamp(this.warmth + 22 + (inside ? 10 : 0), 0, 100);
    this.hunger = clamp(this.hunger + (inside ? 14 : -8), 0, 100);
    this.toastMsg(
      inside
        ? night
          ? "You rest safely in the cabin until dawn."
          : "You rest by the cabin hearth. Warmth and strength return."
        : "You rest until dawn.",
    );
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
      this.placeYaw = 0;
      this.craftOpen = false;
      this.toastMsg("Tap the snow to set a wolf trap.");
    } else if (id === "wall") {
      this.placeMode = "wall";
      this.placeYaw = 0;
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
      this.placeYaw = 0;
      this.craftOpen = false;
      this.toastMsg("Tap to place a lantern post.");
    } else if (id === "axe") {
      if (this.hasReinforcedAxe) return this.toastMsg("Axe already reinforced.");
      if (this.wood < 3 || this.iron < 1) return this.toastMsg("Need 3 wood and 1 iron.");
      this.wood -= 3;
      this.iron -= 1;
      this.hasReinforcedAxe = true;
      this.toastMsg("Reinforced axe ready.");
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
      this.confirmPlace();
      return;
    }
    if (this.playerInsideCabin()) {
      this.tryRest();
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
    const yaw = this.placeYaw;
    if (this.placeMode === "wall") {
      if (this.wood < 3) return this.toastMsg("Need 3 wood for a wall.");
      this.wood -= 3;
      this.addWall({ id: this.id(), x, z, yaw, hp: 28, maxHp: 28, reinforced: true });
      this.audio.chop();
      this.toastMsg("Palisade raised.");
    } else if (this.placeMode === "trap") {
      if (this.wood < 2 || this.pelts < 1) return this.toastMsg("Need 2 wood and 1 pelt.");
      this.wood -= 2;
      this.pelts -= 1;
      this.addTrap({ id: this.id(), x, z, armed: true, snapT: 0, yaw });
      this.toastMsg("Bear trap set.");
    } else if (this.placeMode === "lantern") {
      if (this.wood < 2 || this.pelts < 1) return this.toastMsg("Need 2 wood and 1 pelt.");
      this.wood -= 2;
      this.pelts -= 1;
      this.addLantern({ id: this.id(), x, z, yaw });
      this.toastMsg("Lantern post lit.");
    } else if (this.placeMode === "floor") {
      if (this.wood < 2) return this.toastMsg("Need 2 wood for flooring.");
      const gx = Math.round(x / 2.05) * 2.05;
      const gz = Math.round(z / 2.05) * 2.05;
      if (this.floors.some((f) => dist(f.x, f.z, gx, gz) < 0.4)) return this.toastMsg("Flooring already laid there.");
      this.wood -= 2;
      this.addFloor({ id: this.id(), x: gx, z: gz, yaw });
      this.toastMsg("Wood flooring laid.");
    } else if (this.placeMode === "cabin") {
      if (this.cabinLevel > 0) return this.toastMsg("The cabin is already built.");
      if (this.wood < 10 || this.stone < 2) return this.toastMsg("Need 10 wood and 2 stone.");
      this.wood -= 10;
      this.stone -= 2;
      this.cabinX = x;
      this.cabinZ = z;
      this.cabinYaw = yaw;
      this.cabinLevel = 1;
      this.rebuildCabin();
      this.toastMsg("Log cabin raised. Windows glow against the cold.");
    } else if (this.placeMode === "gate") {
      if (this.wood < 4) return this.toastMsg("Need 4 wood for a gate.");
      this.wood -= 4;
      this.addProp({ id: this.id(), kind: "gate", x, z, yaw, hp: 24 });
      this.toastMsg("Gate set in the snow.");
    } else if (this.placeMode === "workbench") {
      if (this.wood < 4) return this.toastMsg("Need 4 wood for a workbench.");
      this.wood -= 4;
      this.addProp({ id: this.id(), kind: "workbench", x, z, yaw, hp: 20 });
      this.toastMsg("Workbench built.");
    } else if (this.placeMode === "rack") {
      if (this.wood < 3 || this.pelts < 1) return this.toastMsg("Need 3 wood and 1 pelt.");
      this.wood -= 3;
      this.pelts -= 1;
      this.addProp({ id: this.id(), kind: "rack", x, z, yaw, hp: 16 });
      this.toastMsg("Pelt rack raised.");
    }
    this.resolvePlayerCollision();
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
    mesh.rotation.y = t.yaw ?? 0;
    this.scene.add(mesh);
    this.trapMeshes.set(t.id, mesh);
  }

  private addLantern(l: LanternState): void {
    this.lanterns.push(l);
    const vis = makeLantern();
    vis.group.position.set(l.x, 0, l.z);
    vis.group.rotation.y = l.yaw ?? 0;
    this.scene.add(vis.group);
    this.lanternMeshes.set(l.id, vis);
  }

  private addFloor(f: FloorState): void {
    this.floors.push(f);
    const mesh = makeFloorTile();
    mesh.position.set(f.x, 0.02, f.z);
    mesh.rotation.y = f.yaw ?? 0;
    this.scene.add(mesh);
    this.floorMeshes.set(f.id, mesh);
  }

  private addProp(p: PropState): void {
    this.props.push(p);
    const mesh = p.kind === "gate" ? makeGate() : p.kind === "workbench" ? makeWorkbench() : makeDryingRack();
    mesh.position.set(p.x, 0, p.z);
    mesh.rotation.y = p.yaw;
    this.scene.add(mesh);
    this.propMeshes.set(p.id, mesh);
  }

  private nearestRock(): { x: number; z: number; r: number } | null {
    let best: { x: number; z: number; r: number } | null = null;
    let bestD = 4.2;
    for (const r of this.rocks) {
      const d = dist(this.playerX, this.playerZ, r.x, r.z);
      if (d < bestD) {
        bestD = d;
        best = r;
      }
    }
    return best;
  }

  private nearestTree(): TreeState | null {
    let best: TreeState | null = null;
    let bestD = 7.0;
    for (const t of this.trees) {
      if (t.felled) continue;
      const d = dist(this.playerX, this.playerZ, t.x, t.z);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  }

  private chopNearest(): void {
    if (this.attackCd > 0) return;
    const tree = this.nearestTree();
    if (tree) {
      this.playerYaw = Math.atan2(tree.x - this.playerX, tree.z - this.playerZ);
      this.tool = "axe";
      this.hitTree(tree);
      return;
    }
    const rock = this.nearestRock();
    if (rock) {
      this.playerYaw = Math.atan2(rock.x - this.playerX, rock.z - this.playerZ);
      this.tool = "axe";
      this.swingT = 0.28;
      this.attackCd = 0.38;
      this.audio.chop();
      this.spawnChips(rock.x, rock.z);
      this.stone += 1;
      this.audio.pickup();
      this.toastMsg("Stone chipped free.");
      return;
    }
    this.toastMsg("Walk up to a pine or rock, then Chop.");
  }

  private hitTree(t: TreeState): void {
    this.attackCd = this.hasReinforcedAxe ? 0.28 : 0.38;
    this.swingT = 0.28;
    this.audio.chop();
    t.hp -= this.hasReinforcedAxe ? 2 : 1;
    this.shake = 0.14;
    const mesh = this.treeMeshes.get(t.id);
    if (mesh) mesh.rotation.z = (Math.random() - 0.5) * 0.12;
    this.spawnChips(t.x, t.z);
    if (t.hp <= 0) this.fellTree(t);
  }

  private fellTree(t: TreeState): void {
    t.felled = true;
    this.treesChopped += 1;
    const mesh = this.treeMeshes.get(t.id);
    if (mesh) this.falling.push({ mesh, t: 0, tree: t });
    const n = 4 + Math.floor(Math.random() * 3);
    const dropX = t.x + (this.playerX - t.x) * 0.35;
    const dropZ = t.z + (this.playerZ - t.z) * 0.35;
    this.addPickup("wood", dropX, dropZ, n);
    if (dist(this.playerX, this.playerZ, dropX, dropZ) < 5.2) {
      this.wood += n;
      const last = this.pickups[this.pickups.length - 1];
      if (last?.kind === "wood") {
        last.amount = 0;
        const mesh = this.pickupMeshes.get(last.id);
        if (mesh) this.scene.remove(mesh);
        this.pickups = this.pickups.filter((p) => p.amount > 0);
      }
      this.audio.pickup();
      this.toastMsg(`Pine felled. +${n} wood.`);
    } else {
      this.toastMsg(`Pine felled. +${n} wood nearby.`);
    }
  }

  private spawnChips(x: number, z: number): void {
    for (let i = 0; i < 7; i++) {
      const chip = makeChip();
      chip.position.set(x, 1.1, z);
      this.scene.add(chip);
      this.chips.push({
        mesh: chip,
        vx: (Math.random() - 0.5) * 3,
        vy: 1.5 + Math.random() * 2,
        vz: (Math.random() - 0.5) * 3,
        life: 0.55,
      });
    }
  }

  private onFloor(): boolean {
    return this.floors.some((f) => dist(this.playerX, this.playerZ, f.x, f.z) < 1.05);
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
    const drawersOpen = this.craftOpen || this.buildOpen;
    this.input.setGameplayActive(this.screen === "play" && !drawersOpen);
    this.input.setPlaceMode(!!this.placeMode);
    this.input.beginFrame();
    this.input.poll();
    if (this.input.state.pausePressed) this.handleEscape();
    this.syncRotateOverlay();

    if (this.screen === "play") this.updatePlay(dt);
    else this.updateAmbient(dt);

    this.updateGhost();
    this.updateMusicMood();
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
    const r = 26;
    this.camera.fov = 40;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(Math.cos(this.titleOrbit) * r, 18.4, Math.sin(this.titleOrbit) * r);
    this.camera.lookAt(0, 1.0, 0);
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
      mesh.scale.setScalar(1.22);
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

  private handleEscape(): void {
    if (this.screen === "play") {
      if (this.craftOpen || this.buildOpen) {
        this.closeDrawers();
        return;
      }
      if (this.placeMode) {
        this.cancelPlace();
        return;
      }
      this.screen = "pause";
      return;
    }
    if (this.screen === "pause") {
      this.screen = "play";
      return;
    }
    if (this.screen === "controls") this.screen = "title";
  }

  private updateMusicMood(): void {
    const { phase } = this.phaseInfo();
    if (this.isBlizzard()) this.audio.setMood("blizzard");
    else if (phase === "night" || phase === "dusk") this.audio.setMood("night");
    else this.audio.setMood("day");
  }

  private handleInput(dt: number): void {
    const s = this.input.state;
    if (s.craftPressed) this.onHudAction("craft");
    if (s.buildPressed) this.onHudAction("build");
    if (s.trapsPressed) this.onHudAction("traps");
    if (this.placeMode && s.rotateDelta) this.rotatePlace(s.rotateDelta);
    if (!this.placeMode && s.fifthPressed) this.fifthAction();
    if (s.chopPressed || s.chop || s.chopHeld) {
      this.chopHold += dt;
      if (s.chopPressed || this.chopHold > 0.38) {
        this.chopNearest();
        this.chopHold = 0;
      }
    } else this.chopHold = 0;
    if (s.cycleTool) {
      const order: Tool[] = this.hasTorch ? ["axe", "bow", "torch"] : ["axe", "bow"];
      const i = order.indexOf(this.tool);
      this.tool = order[(i + s.cycleTool + order.length) % order.length]!;
      if (this.tool === "torch") this.torchLit = true;
    }
    if (s.interactPressed) this.interact();

    this.updateAim();
    this.updateGhost();

    if (this.placeMode && s.pointerPressed) {
      this.tryPlace(this.placeMode === "floor" ? this.ghostX : this.aimPoint.x, this.placeMode === "floor" ? this.ghostZ : this.aimPoint.z);
    } else if (!this.placeMode) {
      const mouseAttack = !s.touchPointer && (s.pointerPressed || (s.pointerDown && this.attackCd <= 0));
      const heldAttack = (s.attackHeld || s.attack) && this.attackCd <= 0;
      if (s.attackPressed || heldAttack || mouseAttack) this.attack();
    }
    void dt;
  }

  private updateAim(): void {
    const s = this.input.state;
    if (s.hasAim && s.usingGamepad) {
      const aim = this.screenToWorld(s.aimX, s.aimZ);
      this.playerYaw = Math.atan2(aim.x, aim.z);
      this.aimPoint.set(this.playerX + aim.x * 8, 0, this.playerZ + aim.z * 8);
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
      if (!s.touchPointer) {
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
      if (!t.felled && dist(this.playerX, this.playerZ, t.x, t.z) < 3.0) {
        this.hitTree(t);
        return;
      }
    }
    const rock = this.nearestRock();
    if (rock) {
      this.spawnChips(rock.x, rock.z);
      this.stone += 1;
      this.audio.pickup();
      this.toastMsg("Stone chipped free.");
      return;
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

  private screenToWorld(sx: number, sy: number): { x: number; z: number } {
    const k = Math.SQRT1_2;
    return { x: (sx + sy) * k, z: (-sx + sy) * k };
  }

  private updatePlayer(dt: number): void {
    const s = this.input.state;
    const speed = this.onFloor() ? 7.3 : 6.4;
    const world = this.screenToWorld(s.moveX, s.moveZ);
    const targetX = world.x * speed;
    const targetZ = world.z * speed;
    this.velX = damp(this.velX, targetX, 32, dt);
    this.velZ = damp(this.velZ, targetZ, 32, dt);
    if (Math.hypot(s.moveX, s.moveZ) < 0.04) {
      this.velX = 0;
      this.velZ = 0;
    }
    let nx = this.playerX + this.velX * dt;
    let nz = this.playerZ + this.velZ * dt;
    nx = clamp(nx, -MAP, MAP);
    nz = clamp(nz, -MAP, MAP);
    this.playerX = nx;
    this.playerZ = nz;
    this.resolvePlayerCollision();
    const corrX = this.playerX - nx;
    const corrZ = this.playerZ - nz;
    const corr = Math.hypot(corrX, corrZ);
    if (corr > 1e-5) {
      const nxn = corrX / corr;
      const nzn = corrZ / corr;
      const vn = this.velX * nxn + this.velZ * nzn;
      if (vn < 0) {
        this.velX -= vn * nxn;
        this.velZ -= vn * nzn;
      }
    }
    if (Math.hypot(world.x, world.z) > 0.1 && !s.hasAim && !s.pointerDown) {
      this.playerYaw = approachAngle(this.playerYaw, Math.atan2(world.x, world.z), 14 * dt);
    }
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.swingT = Math.max(0, this.swingT - dt);
    const moving = Math.hypot(s.moveX, s.moveZ) > 0.1;
    const stride = moving ? Math.sin(performance.now() * 0.012) : 0;
    const bob = moving ? Math.abs(stride) * 0.045 : 0;
    this.playerVis.group.position.set(this.playerX, bob, this.playerZ);
    this.playerVis.group.rotation.y = this.playerYaw;
    this.playerVis.legL.rotation.x = stride * 0.55;
    this.playerVis.legR.rotation.x = -stride * 0.55;
    this.playerVis.axe.visible = this.tool === "axe";
    this.playerVis.bow.visible = this.tool === "bow";
    this.playerVis.torch.visible = this.tool === "torch" && this.torchLit;
    this.playerVis.cloak.visible = this.hasCloak;
    this.playerVis.axe.rotation.x = this.swingT > 0 ? -1.2 * (this.swingT / 0.28) : 0;
  }

  private resolvePlayerCollision(): void {
    for (let i = 0; i < COLLIDE_ITERS; i++) {
      this.pushOutCabin();
      for (const t of this.trees) {
        if (!t.felled) this.pushOutCircle(t.x, t.z, 0.85 * t.scale);
      }
      for (const r of this.rocks) this.pushOutCircle(r.x, r.z, r.r);
      for (const w of this.walls) {
        if (w.hp > 0) this.pushOutSegment(w.x, w.z, w.yaw, 1.15, 0.42);
      }
      for (const p of this.props) {
        if (p.kind === "gate") this.pushOutSegment(p.x, p.z, p.yaw, 0.95, 0.4);
        else this.pushOutCircle(p.x, p.z, 0.8);
      }
    }
    this.playerX = clamp(this.playerX, -MAP, MAP);
    this.playerZ = clamp(this.playerZ, -MAP, MAP);
  }

  private pushOutCircle(ox: number, oz: number, radius: number): void {
    let dx = this.playerX - ox;
    let dz = this.playerZ - oz;
    let d = Math.hypot(dx, dz);
    if (d >= radius) return;
    if (d < 1e-5) {
      dx = 1;
      dz = 0;
      d = 1;
    }
    const scale = radius / d;
    this.playerX = ox + dx * scale;
    this.playerZ = oz + dz * scale;
  }

  private pushOutSegment(ox: number, oz: number, yaw: number, half: number, radius: number): void {
    const ax = Math.cos(yaw);
    const az = -Math.sin(yaw);
    const dx = this.playerX - ox;
    const dz = this.playerZ - oz;
    const t = clamp(dx * ax + dz * az, -half, half);
    this.pushOutCircle(ox + ax * t, oz + az * t, radius);
  }

  private cabinLocal(x: number, z: number): { lx: number; lz: number } {
    const dx = x - this.cabinX;
    const dz = z - this.cabinZ;
    const c = Math.cos(this.cabinYaw);
    const s = Math.sin(this.cabinYaw);
    return { lx: dx * c - dz * s, lz: dx * s + dz * c };
  }

  private cabinWorld(lx: number, lz: number): { x: number; z: number } {
    const c = Math.cos(this.cabinYaw);
    const s = Math.sin(this.cabinYaw);
    return { x: this.cabinX + lx * c + lz * s, z: this.cabinZ - lx * s + lz * c };
  }

  private playerInsideCabin(): boolean {
    if (this.cabinLevel <= 0) return false;
    const { lx, lz } = this.cabinLocal(this.playerX, this.playerZ);
    const innerX = CABIN_HX - CABIN_WALL - 0.08;
    const innerZ = CABIN_HZ - CABIN_WALL - 0.08;
    return Math.abs(lx) < innerX && lz < innerZ && lz > -innerZ;
  }

  private pushCircleFromAabb(
    lx: number,
    lz: number,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    radius: number,
  ): { lx: number; lz: number } {
    const cx = clamp(lx, minX, maxX);
    const cz = clamp(lz, minZ, maxZ);
    const inside = lx >= minX && lx <= maxX && lz >= minZ && lz <= maxZ;
    if (inside) {
      const penL = lx - minX;
      const penR = maxX - lx;
      const penB = lz - minZ;
      const penF = maxZ - lz;
      const nearest = Math.min(penL, penR, penB, penF);
      if (nearest === penL) lx = minX - radius;
      else if (nearest === penR) lx = maxX + radius;
      else if (nearest === penB) lz = minZ - radius;
      else lz = maxZ + radius;
      return { lx, lz };
    }
    const ox = lx - cx;
    const oz = lz - cz;
    const d = Math.hypot(ox, oz);
    if (d >= radius || d < 1e-5) return { lx, lz };
    const push = (radius - d) / d;
    return { lx: lx + ox * push, lz: lz + oz * push };
  }

  private pushOutCabin(): void {
    if (this.cabinLevel <= 0) return;
    const radius = PLAYER_RADIUS;
    let { lx, lz } = this.cabinLocal(this.playerX, this.playerZ);
    const hx = CABIN_HX;
    const hz = CABIN_HZ;
    const t = CABIN_WALL;
    const door = CABIN_DOOR_HALF;
    const walls: [number, number, number, number][] = [
      [-hx - t, hx + t, -hz - t, -hz + t],
      [-hx - t, -hx + t, -hz, hz],
      [hx - t, hx + t, -hz, hz],
      [-hx, -door, hz - t, hz + t],
      [door, hx, hz - t, hz + t],
    ];
    for (const [minX, maxX, minZ, maxZ] of walls) {
      const next = this.pushCircleFromAabb(lx, lz, minX, maxX, minZ, maxZ, radius);
      lx = next.lx;
      lz = next.lz;
    }
    const world = this.cabinWorld(lx, lz);
    this.playerX = world.x;
    this.playerZ = world.z;
  }

  private blockCreatureFromCabin(x: number, z: number, radius: number): { x: number; z: number } {
    if (this.cabinLevel <= 0) return { x, z };
    let { lx, lz } = this.cabinLocal(x, z);
    const hx = CABIN_HX + 0.12;
    const hz = CABIN_HZ + 0.12;
    const next = this.pushCircleFromAabb(lx, lz, -hx, hx, -hz, hz, radius);
    return this.cabinWorld(next.lx, next.lz);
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
    if (this.cabinLevel > 0 && dist(x, z, this.cabinX, this.cabinZ) < 5.2 + this.cabinLevel) return true;
    if (this.cabinLevel > 0) {
      const { lx, lz } = this.cabinLocal(x, z);
      if (Math.abs(lx) < CABIN_HX - 0.1 && Math.abs(lz) < CABIN_HZ - 0.1) return true;
    }
    if (this.floors.some((f) => dist(x, z, f.x, f.z) < 1.1) && dist(x, z, 0, 0) < this.fireRadius() + 3) return true;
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
      const blocked = this.blockCreatureFromCabin(w.x, w.z, 0.78);
      w.x = blocked.x;
      w.z = blocked.z;
      w.yaw = Math.atan2(dx, dz);
      if (mesh) {
        mesh.position.set(w.x, 0, w.z);
        mesh.rotation.y = w.yaw;
      }

      if (
        !wall &&
        !this.playerInsideCabin() &&
        dist(w.x, w.z, this.playerX, this.playerZ) < 1.35 &&
        w.attackCd <= 0
      ) {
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
    const blocked = this.blockCreatureFromCabin(this.bear.x, this.bear.z, 1.35);
    this.bear.x = blocked.x;
    this.bear.z = blocked.z;
    this.bear.yaw = Math.atan2(dx, dz);
    this.bearMesh.position.set(this.bear.x, 0, this.bear.z);
    this.bearMesh.rotation.y = this.bear.yaw;
    if (d < 2.2 && this.bear.attackCd <= 0 && !this.playerInsideCabin()) {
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
      const d = dist(this.playerX, this.playerZ, p.x, p.z);
      if (d < 3.4 && d > 0.15) {
        p.x += (this.playerX - p.x) * 0.28;
        p.z += (this.playerZ - p.z) * 0.28;
        const mesh = this.pickupMeshes.get(p.id);
        if (mesh) mesh.position.set(p.x, 0, p.z);
      }
      if (dist(this.playerX, this.playerZ, p.x, p.z) < 2.1) {
        if (p.kind === "wood") this.wood += p.amount;
        if (p.kind === "pelt") this.pelts += p.amount;
        if (p.kind === "meat") this.rawMeat += p.amount;
        if (p.kind === "iron") this.iron += p.amount;
        if (p.kind === "stone") this.stone += p.amount;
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
    if (this.onFloor()) drain *= 0.82;
    if (warm) this.warmth = clamp(this.warmth + (this.onFloor() ? 12 : 10) * dt, 0, 100);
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
    let sky = 0x071428;
    let sunCol = 0x6a88b0;
    let sunI = 0.14;
    let hemiI = 0.24;
    let fogD = 0.026;
    let hemiSky = 0x3a5278;
    let hemiGround = 0x0a1424;
    if (phase === "day") {
      sky = 0xe4d8c4;
      sunCol = 0xffd8a8;
      sunI = 1.86;
      hemiI = 0.58;
      fogD = 0.0042;
      hemiSky = 0x5a78a0;
      hemiGround = 0x6e8aaa;
    } else if (phase === "dawn") {
      sky = 0x9ab0c4;
      sunCol = 0xffe4b8;
      sunI = 0.92;
      hemiI = 0.34;
      fogD = 0.012;
      hemiSky = 0x6a84a4;
      hemiGround = 0x4a6478;
    } else if (phase === "dusk") {
      sky = 0x102038;
      sunCol = 0xff8a40;
      sunI = 0.18;
      hemiI = 0.16;
      fogD = 0.02;
      hemiSky = 0x345070;
      hemiGround = 0x0c1624;
    } else {
      sky = 0x06101c;
      sunCol = 0x7a96bc;
      sunI = 0.16;
      hemiI = 0.26;
      fogD = 0.024;
      hemiSky = 0x3d5880;
      hemiGround = 0x0a1422;
    }
    if (blizzard) {
      sky = 0x0c141c;
      sunI *= 0.4;
      fogD = 0.055;
    }
    const bg = this.scene.background as THREE.Color;
    bg.lerp(new THREE.Color(sky), 1 - Math.exp(-2 * dt));
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(bg);
    fog.density = damp(fog.density, fogD, 2, dt);
    this.sun.color.lerp(new THREE.Color(sunCol), 1 - Math.exp(-2 * dt));
    this.sun.intensity = damp(this.sun.intensity, sunI, 2, dt);
    this.hemi.intensity = damp(this.hemi.intensity, hemiI, 2, dt);
    this.hemi.color.lerp(new THREE.Color(hemiSky), 1 - Math.exp(-2 * dt));
    this.hemi.groundColor.lerp(new THREE.Color(hemiGround), 1 - Math.exp(-2 * dt));
    const lowSun = phase === "day" || phase === "dawn";
    this.sun.position.set(lowSun ? 26 : -12, phase === "night" ? 16 : lowSun ? 11 : 18, lowSun ? 18 : 8);

    const flicker = 0.82 + Math.sin(performance.now() * 0.021) * 0.14 + Math.sin(performance.now() * 0.047) * 0.06;
    const strength = this.fuel / 100;
    const nightBoost = phase === "night" || phase === "dusk" ? 2.7 : 1.35;
    this.fire.light.intensity = strength * 42 * flicker * (0.95 + this.fireTier * 0.32) * nightBoost;
    this.fire.light.distance = 14 + this.fireRadius() * 1.4;
    this.fire.light.color.setHex(phase === "night" || phase === "dusk" ? 0xff7a28 : 0xff8a32);
    const glowMat = this.fire.glow.material as THREE.MeshBasicMaterial;
    const nightGlow = phase === "night" || phase === "dusk" ? 1.35 : 1;
    glowMat.opacity = this.fuel > 1 ? (0.2 + strength * 0.22 * flicker) * nightGlow : 0.02;
    this.fire.glow.scale.setScalar(1.05 + this.fireRadius() * 0.05);
    const t = performance.now() * 0.001;
    this.fire.flames.forEach((f, i) => {
      f.visible = this.fuel > 1;
      const lick = 0.86 + Math.sin(t * (7.2 + i * 0.7) + i) * 0.16 + Math.sin(t * 13 + i * 1.7) * 0.06;
      const base = (0.92 + strength * 0.7) * lick;
      f.scale.set(1.18 * base * (0.92 + (i % 3) * 0.04), 1.18 * base * (0.95 + Math.sin(t * 9 + i) * 0.12), 1.18 * base);
      f.rotation.y += dt * (1.4 + i * 0.35);
      f.rotation.z = (f.userData.baseLean as number) + Math.sin(t * 6 + i) * 0.12;
      f.position.y = (f.userData.baseY as number) + Math.sin(t * 8 + i * 0.8) * 0.05;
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
    (this.snow.material as THREE.PointsMaterial).opacity = blizzard ? 0.95 : 0.62;
    (this.snow.material as THREE.PointsMaterial).size = blizzard ? 0.2 : 0.11;

    const sp = this.sparks.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sp.count; i++) {
      let y = sp.getY(i) + dt * (1.4 + Math.random());
      let x = sp.getX(i) + (Math.random() - 0.5) * dt;
      let z = sp.getZ(i) + (Math.random() - 0.5) * dt;
      if (y > 3.1 || this.fuel < 2) {
        x = (Math.random() - 0.5) * 0.55;
        y = 0.45;
        z = (Math.random() - 0.5) * 0.55;
      }
      sp.setXYZ(i, x, y, z);
    }
    sp.needsUpdate = true;
  }

  private updateCamera(dt: number): void {
    const aspect = this.camera.aspect;
    const portrait = aspect < 0.85;
    const landscapePhone = !portrait && isLandscapePhone();
    const fov = portrait ? 50 : landscapePhone ? 46 : 40;
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const distCam = portrait ? 24.8 : landscapePhone ? 27.6 : 22.4;
    const height = portrait ? 18.2 : landscapePhone ? 18.4 : 16.3;
    const follow = 1 - Math.exp(-10 * dt);
    if (!this.camFollowReady) {
      this.camTarget.set(this.playerX, 0, this.playerZ);
      this.camFollowReady = true;
    } else {
      this.camTarget.x += (this.playerX - this.camTarget.x) * follow;
      this.camTarget.z += (this.playerZ - this.camTarget.z) * follow;
      this.camTarget.y = 0;
    }
    const ox = distCam * 0.7;
    this.camera.position.set(this.camTarget.x + ox, height, this.camTarget.z + ox);
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 1.4);
    }
    this.camera.lookAt(this.camTarget.x, 0.7, this.camTarget.z);
  }

  private updateVisuals(dt: number): void {
    for (const p of this.pickups) {
      const m = this.pickupMeshes.get(p.id);
      if (m) m.rotation.y += dt * 1.5;
    }

    const tree = this.screen === "play" ? this.nearestTree() : null;
    const rock = this.screen === "play" && !tree ? this.nearestRock() : null;
    this.highlight.visible = !!tree || !!rock;
    if (tree) {
      this.highlight.position.set(tree.x, 0.07, tree.z);
      const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.06;
      this.highlight.scale.setScalar(pulse * tree.scale);
    } else if (rock) {
      this.highlight.position.set(rock.x, 0.07, rock.z);
      const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.06;
      this.highlight.scale.setScalar(pulse * 0.72);
    }

    for (const t of this.trees) {
      if (t.felled) continue;
      const mesh = this.treeMeshes.get(t.id);
      if (mesh) mesh.rotation.z = damp(mesh.rotation.z, 0, 8, dt);
    }

    for (const chip of this.chips) {
      chip.life -= dt;
      chip.vy -= 9 * dt;
      chip.mesh.position.x += chip.vx * dt;
      chip.mesh.position.y += chip.vy * dt;
      chip.mesh.position.z += chip.vz * dt;
      chip.mesh.rotation.x += dt * 8;
      chip.mesh.rotation.z += dt * 6;
      if (chip.life <= 0) this.scene.remove(chip.mesh);
    }
    this.chips = this.chips.filter((c) => c.life > 0);

    for (const fall of this.falling) {
      fall.t += dt;
      fall.mesh.rotation.z = Math.min(1.4, fall.t * 2.4);
      fall.mesh.position.y = Math.max(-0.15, 0.05 - fall.t * 0.2);
      if (fall.t > 0.72) {
        this.scene.remove(fall.mesh);
        this.addTreeMesh(fall.tree);
      }
    }
    this.falling = this.falling.filter((f) => f.t <= 0.72);

    if (this.cabinLevel > 0 && Math.random() < dt * 2.4) {
      const puff = makeSmokePuff();
      const yaw = this.cabinYaw;
      const lx = CABIN_CHIMNEY.x;
      const lz = CABIN_CHIMNEY.z;
      puff.position.set(
        this.cabinX + lx * Math.cos(yaw) + lz * Math.sin(yaw),
        CABIN_CHIMNEY.smokeY,
        this.cabinZ - lx * Math.sin(yaw) + lz * Math.cos(yaw),
      );
      this.scene.add(puff);
      this.smoke.push({ mesh: puff, life: 1.6 });
    }
    for (const puff of this.smoke) {
      puff.life -= dt;
      puff.mesh.position.y += dt * 0.7;
      puff.mesh.position.x += dt * 0.18;
      puff.mesh.scale.addScalar(dt * 0.55);
      const mat = puff.mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.max(0, puff.life * 0.28);
      if (puff.life <= 0) this.scene.remove(puff.mesh);
    }
    this.smoke = this.smoke.filter((s) => s.life > 0);
    this.updateCabinRoof(dt);
  }

  private updateCabinRoof(dt: number): void {
    if (!this.cabinRoof) return;
    const target = this.playerInsideCabin() ? 0 : 1;
    this.cabinRoofFade = damp(this.cabinRoofFade, target, 10, dt);
    this.applyCabinRoofFade();
  }

  private applyCabinRoofFade(): void {
    if (!this.cabinRoof) return;
    const fade = this.cabinRoofFade;
    this.cabinRoof.visible = fade > 0.08;
    for (const material of this.cabinRoofMats) {
      material.transparent = fade < 0.98;
      material.opacity = fade;
      material.depthWrite = fade > 0.55;
      material.needsUpdate = true;
    }
  }

  private promptText(): string {
    if (this.craftOpen || this.buildOpen) return "";
    if (this.placeMode) return "Rotate, then tap snow or Place";
    if (this.playerInsideCabin()) return "Rest — tap Rest or press E / F";
    if (dist(this.playerX, this.playerZ, 31.2, 30.4) < 3.2 && this.bear.alive) return "Grizzly guards the sled";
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
      stone: this.stone,
      tool: this.tool,
      chopReady: !!this.nearestTree() || !!this.nearestRock(),
      placeMode: this.placeMode,
      craftOpen: this.craftOpen,
      buildOpen: this.buildOpen,
      placing: !!this.placeMode,
      hasCloak: this.hasCloak,
      hasRecurve: this.hasRecurve,
      hasReinforcedAxe: this.hasReinforcedAxe,
      hasTorch: this.hasTorch,
      torchLit: this.torchLit,
      cabinLevel: this.cabinLevel,
      fireOut: this.fuel <= 1,
      muted: this.muted,
      prompt: this.screen === "play" ? this.promptText() : "",
      toast: this.toastT > 0 && !this.craftOpen && !this.buildOpen ? this.toast : "",
      hasSave: hasSave(),
      daysSurvived: this.day,
      wolvesKilled: this.wolvesKilled,
      deerHunted: this.deerHunted,
      treesChopped: this.treesChopped,
      usingGamepad: this.input.state.usingGamepad,
      usingTouch: this.input.state.usingTouch,
      touchUi: wantsTouchUi(this.input.state.usingTouch),
      fifthLabel: this.playerInsideCabin() || !(phase === "day" || phase === "dawn") ? "Rest" : "Swap",
      attackLabel: this.tool === "bow" ? "Bow" : "Attack",
    };
    this.hud.render(snap);
  }

  private syncRotateOverlay(): void {
    const show = this.screen === "play" && isPortraitPhone() && !this.portraitDismissed;
    this.hud.setRotateOverlay(show);
  }

  private onResize = (): void => {
    const { w, h } = viewportSize();
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    if (!isPortraitPhone()) this.portraitDismissed = false;
    this.syncRotateOverlay();
  };
}
