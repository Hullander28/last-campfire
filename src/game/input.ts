export type HudTap =
  | "craft"
  | "build"
  | "campfire"
  | "traps"
  | "fifth"
  | "chop"
  | "attack"
  | "interact"
  | "stalk"
  | "chest";

export interface InputState {
  moveX: number;
  moveZ: number;
  aimX: number;
  aimZ: number;
  hasAim: boolean;
  attack: boolean;
  attackPressed: boolean;
  attackReleased: boolean;
  interact: boolean;
  interactPressed: boolean;
  craft: boolean;
  craftPressed: boolean;
  build: boolean;
  buildPressed: boolean;
  traps: boolean;
  trapsPressed: boolean;
  fifth: boolean;
  fifthPressed: boolean;
  chop: boolean;
  chopPressed: boolean;
  chopHeld: boolean;
  attackHeld: boolean;
  stalk: boolean;
  stalkPressed: boolean;
  cycleTool: number;
  pointerX: number;
  pointerY: number;
  pointerDown: boolean;
  pointerPressed: boolean;
  touchPointer: boolean;
  usingTouch: boolean;
  usingGamepad: boolean;
  pausePressed: boolean;
  rotateDelta: number;
}

const empty = (): InputState => ({
  moveX: 0,
  moveZ: 0,
  aimX: 0,
  aimZ: 0,
  hasAim: false,
  attack: false,
  attackPressed: false,
  attackReleased: false,
  interact: false,
  interactPressed: false,
  craft: false,
  craftPressed: false,
  build: false,
  buildPressed: false,
  traps: false,
  trapsPressed: false,
  fifth: false,
  fifthPressed: false,
  chop: false,
  chopPressed: false,
  chopHeld: false,
  attackHeld: false,
  stalk: false,
  stalkPressed: false,
  cycleTool: 0,
  pointerX: 0,
  pointerY: 0,
  pointerDown: false,
  pointerPressed: false,
  touchPointer: false,
  usingTouch: false,
  usingGamepad: false,
  pausePressed: false,
  rotateDelta: 0,
});

const STICK_RADIUS = 54;
const STICK_DEADZONE = 0.12;
const PLACE_TAP_SLOP = 10;

export class Input {
  state: InputState = empty();
  private keys = new Set<string>();
  private tapped = new Set<string>();
  private queuedTaps = new Set<HudTap>();
  private prev = empty();
  private joyId: number | null = null;
  private joyOx = 0;
  private joyOy = 0;
  private joyX = 0;
  private joyY = 0;
  private canvas: HTMLCanvasElement;
  private stickEl: HTMLElement | null = null;
  private knobEl: HTMLElement | null = null;
  private mouseHeld = false;
  private chopHeld = false;
  private attackHeld = false;
  private gameplayActive = false;
  private placeMode = false;
  private queuedRotate = 0;
  private escapeHeld = false;
  private placeTapId: number | null = null;
  private placeTapX = 0;
  private placeTapY = 0;
  private placeTapTravel = 0;
  mouseWorldAim = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("pointerdown", this.onPointerDown, true);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerCancel);
    canvas.addEventListener("lostpointercapture", this.onLostCapture);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("visibilitychange", this.onVisibility);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("wheel", this.onWheel, { passive: false });
  }

  bindStick(stick: HTMLElement, knob: HTMLElement): void {
    this.stickEl = stick;
    this.knobEl = knob;
    stick.addEventListener("lostpointercapture", this.onLostCapture);
    this.parkStick();
  }

  setGameplayActive(active: boolean): void {
    this.gameplayActive = active;
    if (!active) {
      this.resetStick();
      this.clearPlaceTap();
    }
  }

  setPlaceMode(active: boolean): void {
    this.placeMode = active;
    if (!active) this.clearPlaceTap();
  }

  setChopHeld(held: boolean): void {
    this.chopHeld = held;
    if (held) this.state.usingTouch = true;
  }

  setAttackHeld(held: boolean): void {
    this.attackHeld = held;
    if (held) this.state.usingTouch = true;
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerCancel);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("visibilitychange", this.onVisibility);
    window.removeEventListener("pointerdown", this.onPointerDown, true);
    this.canvas.removeEventListener("lostpointercapture", this.onLostCapture);
    this.canvas.removeEventListener("wheel", this.onWheel);
  }

  beginFrame(): void {
    this.prev = { ...this.state };
    this.state.cycleTool = 0;
    this.state.rotateDelta = 0;
  }

  endFrame(): void {
    this.state.attackPressed = false;
    this.state.attackReleased = false;
    this.state.stalkPressed = false;
    this.state.interactPressed = false;
    this.state.craftPressed = false;
    this.state.buildPressed = false;
    this.state.trapsPressed = false;
    this.state.fifthPressed = false;
    this.state.chopPressed = false;
    this.state.pointerPressed = false;
    this.state.pausePressed = false;
  }

  poll(): void {
    const k = this.keys;
    let mx = 0;
    let mz = 0;
    if (k.has("KeyA") || k.has("ArrowLeft")) mx -= 1;
    if (k.has("KeyD") || k.has("ArrowRight")) mx += 1;
    if (k.has("KeyW") || k.has("ArrowUp")) mz -= 1;
    if (k.has("KeyS") || k.has("ArrowDown")) mz += 1;
    mx += this.joyX;
    mz += this.joyY;
    const mag = Math.hypot(mx, mz);
    if (mag > 1) {
      mx /= mag;
      mz /= mag;
    }
    this.state.moveX = mx;
    this.state.moveZ = mz;

    const queued = this.queuedTaps;
    const tapped = this.tapped;
    const attack = k.has("Space") || this.mouseHeld || this.attackHeld;
    const interact = k.has("KeyE") || k.has("KeyF");
    this.state.attackHeld = this.attackHeld;
    this.state.chopHeld = this.chopHeld;
    this.state.attack = attack;
    this.state.interact = interact;
    this.state.attackPressed =
      (attack && !this.prev.attack) || tapped.has("Space") || queued.has("attack");
    this.state.attackReleased = !attack && this.prev.attack;
    const stalkKey = k.has("ShiftLeft") || k.has("ShiftRight") || k.has("KeyC");
    this.state.stalkPressed = (stalkKey && !this.prev.stalk) || tapped.has("ShiftLeft") || tapped.has("KeyC") || queued.has("stalk");
    this.state.stalk = stalkKey;
    this.state.interactPressed =
      (interact && !this.prev.interact) ||
      tapped.has("KeyE") ||
      tapped.has("KeyF") ||
      queued.has("interact") ||
      queued.has("campfire");
    this.state.craft = k.has("Digit1");
    this.state.build = k.has("Digit2") || k.has("KeyB");
    this.state.traps = k.has("Digit4") || k.has("KeyT");
    this.state.fifth = k.has("Digit5") || (!this.placeMode && k.has("KeyR"));
    this.state.chop = k.has("KeyQ") || k.has("Digit6") || this.chopHeld;
    this.state.craftPressed =
      (this.state.craft && !this.prev.craft) || tapped.has("Digit1") || queued.has("craft");
    this.state.buildPressed =
      (this.state.build && !this.prev.build) || tapped.has("Digit2") || tapped.has("KeyB") || queued.has("build");
    this.state.trapsPressed =
      (this.state.traps && !this.prev.traps) || tapped.has("Digit4") || tapped.has("KeyT") || queued.has("traps");
    this.state.fifthPressed =
      (this.state.fifth && !this.prev.fifth) || tapped.has("Digit5") || (!this.placeMode && tapped.has("KeyR")) || queued.has("fifth");
    if (this.placeMode && tapped.has("KeyR")) this.state.rotateDelta += 1;
    if (this.placeMode && this.queuedRotate) {
      this.state.rotateDelta += this.queuedRotate;
      this.queuedRotate = 0;
    } else if (!this.placeMode) {
      this.queuedRotate = 0;
    }
    this.state.chopPressed =
      (this.state.chop && !this.prev.chop) || tapped.has("KeyQ") || tapped.has("Digit6") || queued.has("chop");
    const escape = k.has("Escape") || k.has("KeyP");
    this.state.pausePressed = tapped.has("Escape") || tapped.has("KeyP") || (escape && !this.escapeHeld);
    this.escapeHeld = escape;
    this.tapped.clear();
    this.queuedTaps.clear();

    this.pollGamepad();
  }

  tapAction(name: HudTap): void {
    this.queuedTaps.add(name);
  }

  private isTouchPointer(e: PointerEvent): boolean {
    return e.pointerType === "touch" || e.pointerType === "pen";
  }

  private pollGamepad(): void {
    const pads = navigator.getGamepads?.() ?? [];
    const gp = pads[0] ?? pads[1] ?? pads[2] ?? pads[3];
    if (!gp) return;
    const lx = gp.axes[0] ?? 0;
    const ly = gp.axes[1] ?? 0;
    const rx = gp.axes[2] ?? 0;
    const ry = gp.axes[3] ?? 0;
    if (Math.hypot(lx, ly) > 0.18) {
      this.state.moveX = lx;
      this.state.moveZ = ly;
      this.state.usingGamepad = true;
    }
    if (Math.hypot(rx, ry) > 0.22) {
      this.state.aimX = rx;
      this.state.aimZ = ry;
      this.state.hasAim = true;
      this.state.usingGamepad = true;
    } else if (!this.mouseWorldAim) {
      this.state.hasAim = Math.hypot(this.state.moveX, this.state.moveZ) > 0.1;
      this.state.aimX = this.state.moveX;
      this.state.aimZ = this.state.moveZ;
    }
    const btn = (i: number) => !!gp.buttons[i]?.pressed;
    const rt = (gp.buttons[7]?.value ?? 0) > 0.4 || btn(1);
    const interact = btn(0) || btn(2);
    if (rt) {
      this.state.attack = true;
      if (!this.prev.attack) this.state.attackPressed = true;
    } else if (this.prev.attack && !this.state.attack) {
      this.state.attackReleased = true;
    }
    if (btn(10) && !this.prev.stalk) this.state.stalkPressed = true;
    if (interact) {
      this.state.interact = true;
      if (!this.prev.interact) this.state.interactPressed = true;
    }
    if (this.placeMode) {
      if (btn(4) && !this.prev.cycleTool) this.state.rotateDelta -= 1;
      if (btn(5) && !this.prev.traps) this.state.rotateDelta += 1;
      this.prev.cycleTool = btn(4) ? 1 : 0;
      this.prev.traps = btn(5);
    } else {
      if ((btn(3) || btn(4)) && !this.prev.craft) this.state.craftPressed = true;
      if (btn(5) && !this.prev.build) this.state.buildPressed = true;
    }
    const chop = btn(6);
    if (chop) this.state.chop = true;
    if (chop && !this.prev.chop) this.state.chopPressed = true;
    if (btn(9)) this.state.pausePressed = true;
    if (rt || interact || btn(3) || btn(4) || btn(5) || chop || Math.hypot(lx, ly) > 0.18) this.state.usingGamepad = true;
    this.prev.craft = this.placeMode ? false : btn(3) || btn(4);
    this.prev.build = this.placeMode ? false : btn(5);
    if (!this.placeMode) this.prev.traps = btn(2);
    this.prev.chop = chop;
    this.prev.stalk = btn(10);
    this.prev.attack = this.state.attack;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys.add(e.code);
    this.tapped.add(e.code);
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private isHudControl(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    return !!target.closest(
      "button, .panel, .overlay, .craft-panel, .act, .mute-btn, .portrait-dismiss, .drawer-backdrop, .place-bar, .drawer-close, .place-btn, .craft-item, .compass-strip, .dusk-banner, .stalk-btn",
    );
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.isHudControl(e.target)) return;
    const rect = this.canvas.getBoundingClientRect();
    this.state.pointerX = e.clientX - rect.left;
    this.state.pointerY = e.clientY - rect.top;

    if (this.isTouchPointer(e)) {
      this.state.usingTouch = true;
      this.state.touchPointer = true;
      this.mouseWorldAim = false;
      if (!this.gameplayActive) return;
      const leftHalf = e.clientX < window.innerWidth * 0.5;
      if (leftHalf && this.joyId === null) {
        this.startStick(e);
        if (this.placeMode) this.beginPlaceTap(e);
        return;
      }
      if (this.placeMode && this.placeTapId === null) {
        this.beginPlaceTap(e);
      }
      return;
    }

    if (e.pointerType === "mouse") {
      if (e.button === 2 && this.placeMode) {
        this.queuedRotate += 1;
        this.state.touchPointer = false;
        this.mouseWorldAim = true;
        return;
      }
      this.mouseHeld = e.button === 0;
      this.state.pointerDown = this.mouseHeld;
      this.state.pointerPressed = this.mouseHeld;
      this.state.touchPointer = false;
      this.mouseWorldAim = true;
    }
  }

  private onWheel = (e: WheelEvent): void => {
    if (!this.placeMode) return;
    e.preventDefault();
    this.queuedRotate += e.deltaY > 0 ? 1 : -1;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.joyId === e.pointerId) {
      this.updateJoy(e.clientX, e.clientY);
    }
    if (this.placeTapId === e.pointerId) {
      this.placeTapTravel = Math.max(this.placeTapTravel, Math.hypot(e.clientX - this.placeTapX, e.clientY - this.placeTapY));
    }
    if (this.joyId === e.pointerId && this.placeTapId !== e.pointerId) return;
    const rect = this.canvas.getBoundingClientRect();
    this.state.pointerX = e.clientX - rect.left;
    this.state.pointerY = e.clientY - rect.top;
  };

  private onPointerUp = (e: PointerEvent): void => {
    const placeTap = this.consumePlaceTap(e, true);
    if (this.joyId === e.pointerId) {
      this.resetStick();
      if (placeTap) this.commitPlaceTap(e);
      return;
    }
    if (placeTap) {
      this.commitPlaceTap(e);
      return;
    }
    if (e.pointerType === "mouse" || this.mouseHeld) {
      this.mouseHeld = false;
      this.state.pointerDown = false;
    }
  };

  private onPointerCancel = (e: PointerEvent): void => {
    this.consumePlaceTap(e, false);
    if (this.joyId === e.pointerId) this.resetStick();
    if (e.pointerType === "mouse" || this.mouseHeld) {
      this.mouseHeld = false;
      this.state.pointerDown = false;
    }
  };

  private onLostCapture = (e: PointerEvent): void => {
    this.consumePlaceTap(e, false);
    if (this.joyId === e.pointerId) this.resetStick();
  };

  private onBlur = (): void => {
    this.resetAllPointers();
  };

  private onVisibility = (): void => {
    if (document.hidden) this.resetAllPointers();
  };

  private resetAllPointers(): void {
    this.resetStick();
    this.clearPlaceTap();
    this.mouseHeld = false;
    this.state.pointerDown = false;
    this.chopHeld = false;
    this.attackHeld = false;
    this.keys.clear();
  }

  private startStick(e: PointerEvent): void {
    e.preventDefault();
    this.joyId = e.pointerId;
    this.joyOx = e.clientX;
    this.joyOy = e.clientY;
    this.state.usingTouch = true;
    this.capturePointer(e.pointerId);
    this.placeStick(this.joyOx, this.joyOy, true);
    this.updateJoy(e.clientX, e.clientY);
  }

  private resetStick(): void {
    if (this.joyId !== null) this.releasePointer(this.joyId);
    this.joyId = null;
    this.joyX = 0;
    this.joyY = 0;
    this.parkStick();
  }

  private beginPlaceTap(e: PointerEvent): void {
    this.placeTapId = e.pointerId;
    this.placeTapX = e.clientX;
    this.placeTapY = e.clientY;
    this.placeTapTravel = 0;
    const rect = this.canvas.getBoundingClientRect();
    this.state.pointerX = e.clientX - rect.left;
    this.state.pointerY = e.clientY - rect.top;
    this.state.touchPointer = true;
    this.capturePointer(e.pointerId);
  }

  private consumePlaceTap(e: PointerEvent, allowCommit: boolean): boolean {
    if (this.placeTapId !== e.pointerId) return false;
    const travel = Math.max(this.placeTapTravel, Math.hypot(e.clientX - this.placeTapX, e.clientY - this.placeTapY));
    const tapped = allowCommit && this.placeMode && travel < PLACE_TAP_SLOP;
    this.clearPlaceTap();
    return tapped;
  }

  private commitPlaceTap(e: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.state.pointerX = e.clientX - rect.left;
    this.state.pointerY = e.clientY - rect.top;
    this.state.pointerPressed = true;
    this.state.touchPointer = true;
  }

  private clearPlaceTap(): void {
    if (this.placeTapId !== null && this.placeTapId !== this.joyId) this.releasePointer(this.placeTapId);
    this.placeTapId = null;
    this.placeTapTravel = 0;
  }

  private capturePointer(id: number): void {
    try {
      this.canvas.setPointerCapture(id);
    } catch {
      /* iOS Safari may reject capture */
    }
  }

  private releasePointer(id: number): void {
    try {
      if (this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id);
    } catch {
      /* ignore */
    }
  }

  private updateJoy(x: number, y: number): void {
    let dx = x - this.joyOx;
    let dy = y - this.joyOy;
    const m = Math.hypot(dx, dy);
    if (m > STICK_RADIUS) {
      dx = (dx / m) * STICK_RADIUS;
      dy = (dy / m) * STICK_RADIUS;
    }
    const mag = Math.hypot(dx, dy) / STICK_RADIUS;
    if (mag < STICK_DEADZONE) {
      this.joyX = 0;
      this.joyY = 0;
    } else {
      const scaled = (mag - STICK_DEADZONE) / (1 - STICK_DEADZONE);
      this.joyX = (dx / (Math.hypot(dx, dy) || 1)) * scaled;
      this.joyY = (dy / (Math.hypot(dx, dy) || 1)) * scaled;
    }
    if (this.knobEl) this.knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }

  private placeStick(x: number, y: number, active: boolean): void {
    if (!this.stickEl) return;
    const size = this.stickEl.offsetWidth || 112;
    this.stickEl.classList.toggle("active", active);
    this.stickEl.classList.toggle("idle", !active);
    this.stickEl.style.left = `${x - size / 2}px`;
    this.stickEl.style.top = `${y - size / 2}px`;
    this.stickEl.style.right = "auto";
    this.stickEl.style.bottom = "auto";
  }

  private parkStick(): void {
    if (!this.stickEl) return;
    this.stickEl.classList.remove("active");
    this.stickEl.classList.add("idle");
    this.stickEl.style.left = "";
    this.stickEl.style.top = "";
    this.stickEl.style.right = "";
    this.stickEl.style.bottom = "";
    if (this.knobEl) this.knobEl.style.transform = "translate(-50%, -50%)";
  }
}
