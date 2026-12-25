export interface InputState {
  moveX: number;
  moveZ: number;
  aimX: number;
  aimZ: number;
  hasAim: boolean;
  attack: boolean;
  attackPressed: boolean;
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
  cycleTool: number;
  pointerX: number;
  pointerY: number;
  pointerDown: boolean;
  pointerPressed: boolean;
  usingTouch: boolean;
  usingGamepad: boolean;
  pausePressed: boolean;
}

const empty = (): InputState => ({
  moveX: 0,
  moveZ: 0,
  aimX: 0,
  aimZ: 0,
  hasAim: false,
  attack: false,
  attackPressed: false,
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
  cycleTool: 0,
  pointerX: 0,
  pointerY: 0,
  pointerDown: false,
  pointerPressed: false,
  usingTouch: false,
  usingGamepad: false,
  pausePressed: false,
});

export class Input {
  state: InputState = empty();
  private keys = new Set<string>();
  private tapped = new Set<string>();
  private prev = empty();
  private joyId: number | null = null;
  private joyOx = 0;
  private joyOy = 0;
  private joyX = 0;
  private joyY = 0;
  private canvas: HTMLCanvasElement;
  private stickEl: HTMLElement | null = null;
  private knobEl: HTMLElement | null = null;
  mouseWorldAim = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  bindStick(stick: HTMLElement, knob: HTMLElement): void {
    this.stickEl = stick;
    this.knobEl = knob;
    stick.addEventListener("pointerdown", this.onStickDown);
    window.addEventListener("pointermove", this.onStickMove);
    window.addEventListener("pointerup", this.onStickUp);
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
  }

  beginFrame(): void {
    this.prev = { ...this.state };
    this.state.cycleTool = 0;
  }

  endFrame(): void {
    this.state.attackPressed = false;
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

    const tapped = this.tapped;
    const attack = k.has("Space") || this.state.pointerDown;
    const interact = k.has("KeyE") || k.has("KeyF");
    this.state.attack = attack;
    this.state.interact = interact;
    this.state.attackPressed = (attack && !this.prev.attack) || tapped.has("Space");
    this.state.interactPressed = (interact && !this.prev.interact) || tapped.has("KeyE") || tapped.has("KeyF");
    this.state.craft = k.has("Digit1") || k.has("KeyC");
    this.state.build = k.has("Digit2") || k.has("KeyB");
    this.state.traps = k.has("Digit4") || k.has("KeyT");
    this.state.fifth = k.has("Digit5") || k.has("KeyR");
    this.state.chop = k.has("KeyQ") || k.has("Digit6");
    this.state.craftPressed = (this.state.craft && !this.prev.craft) || tapped.has("Digit1") || tapped.has("KeyC");
    this.state.buildPressed = (this.state.build && !this.prev.build) || tapped.has("Digit2") || tapped.has("KeyB");
    this.state.trapsPressed = (this.state.traps && !this.prev.traps) || tapped.has("Digit4") || tapped.has("KeyT");
    this.state.fifthPressed = (this.state.fifth && !this.prev.fifth) || tapped.has("Digit5") || tapped.has("KeyR");
    this.state.chopPressed = (this.state.chop && !this.prev.chop) || tapped.has("KeyQ") || tapped.has("Digit6");
    this.tapped.clear();
    if (k.has("Digit3")) {
      /* campfire handled as interact near fire via HUD */
    }
    this.state.pausePressed = (k.has("Escape") || k.has("KeyP")) && !this.prev.pausePressed;
    this.prev.pausePressed = k.has("Escape") || k.has("KeyP");

    this.pollGamepad();
  }

  tapAction(name: "craft" | "build" | "campfire" | "traps" | "fifth" | "chop" | "attack" | "interact"): void {
    if (name === "chop") this.state.chopPressed = true;
    if (name === "craft") this.state.craftPressed = true;
    if (name === "build") this.state.buildPressed = true;
    if (name === "traps") this.state.trapsPressed = true;
    if (name === "fifth") this.state.fifthPressed = true;
    if (name === "attack") this.state.attackPressed = true;
    if (name === "interact" || name === "campfire") this.state.interactPressed = true;
    this.state.usingTouch = true;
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
    }
    if (interact) {
      this.state.interact = true;
      if (!this.prev.interact) this.state.interactPressed = true;
    }
    if ((btn(3) || btn(4)) && !this.prev.craft) this.state.craftPressed = true;
    if (btn(5) && !this.prev.build) this.state.buildPressed = true;
    const chop = btn(6);
    if (chop) this.state.chop = true;
    if (chop && !this.prev.chop) this.state.chopPressed = true;
    if (btn(9)) this.state.pausePressed = true;
    if (rt || interact || btn(3) || btn(4) || btn(5) || chop || Math.hypot(lx, ly) > 0.18) this.state.usingGamepad = true;
    this.prev.craft = btn(3) || btn(4);
    this.prev.build = btn(5);
    this.prev.traps = btn(2);
    this.prev.chop = chop;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys.add(e.code);
    this.tapped.add(e.code);
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === "touch") this.state.usingTouch = true;
    const rect = this.canvas.getBoundingClientRect();
    this.state.pointerX = e.clientX - rect.left;
    this.state.pointerY = e.clientY - rect.top;
    this.state.pointerDown = true;
    this.state.pointerPressed = true;
    this.mouseWorldAim = e.pointerType !== "touch";
  };

  private onPointerMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.state.pointerX = e.clientX - rect.left;
    this.state.pointerY = e.clientY - rect.top;
  };

  private onPointerUp = (): void => {
    this.state.pointerDown = false;
  };

  private onStickDown = (e: PointerEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    this.joyId = e.pointerId;
    this.state.usingTouch = true;
    const rect = this.stickEl!.getBoundingClientRect();
    this.joyOx = rect.left + rect.width / 2;
    this.joyOy = rect.top + rect.height / 2;
    this.updateJoy(e.clientX, e.clientY);
  };

  private onStickMove = (e: PointerEvent): void => {
    if (this.joyId !== e.pointerId) return;
    this.updateJoy(e.clientX, e.clientY);
  };

  private onStickUp = (e: PointerEvent): void => {
    if (this.joyId !== e.pointerId) return;
    this.joyId = null;
    this.joyX = 0;
    this.joyY = 0;
    if (this.knobEl) this.knobEl.style.transform = "translate(-50%, -50%)";
  };

  private updateJoy(x: number, y: number): void {
    let dx = x - this.joyOx;
    let dy = y - this.joyOy;
    const max = 46;
    const m = Math.hypot(dx, dy);
    if (m > max) {
      dx = (dx / m) * max;
      dy = (dy / m) * max;
    }
    this.joyX = dx / max;
    this.joyY = dy / max;
    if (this.knobEl) this.knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }
}
