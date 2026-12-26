import type { HudSnapshot } from "./types";
import type { HudTap } from "./input";

const ICONS = {
  craft: `<svg viewBox="0 0 24 24"><path d="M3.2 15.2h11.2l1.8 3.2H4.6z"/><path d="M6.2 15.2v-2.4h5.2v2.4"/><path d="M14.2 4.2l5.4 5.4-2.1 2.1-5.4-5.4z"/><path d="M13.2 8.4L7.4 14.2l-1.6.4.4-1.6 5.8-5.8z"/></svg>`,
  build: `<svg viewBox="0 0 24 24"><path d="M4.2 19.6l7.2-7.2 1.8 1.8-7.2 7.2z"/><path d="M12.2 5.2l6.6 6.6-2.4 2.4-6.6-6.6z"/><path d="M14.8 3.4l5.8 5.8-1.8 1.8-5.8-5.8z"/><path d="M3.4 20.6h6.2"/></svg>`,
  fire: `<svg viewBox="0 0 24 24"><path d="M12 2.6c1.8 3.4 5.6 5.4 5.6 10.2A5.6 5.6 0 1 1 6.4 12.8C6.4 9.2 8.6 6.8 10.2 5c.7 1.6 1.5 2.5 1.8 2.6 0-1.8.1-3.4 0-5z"/><path d="M12 10.2c.8 1.4 2.2 2.2 2.2 4.1a2.2 2.2 0 1 1-4.4 0c0-1.5.9-2.5 1.6-3.3.3.7.6 1.1.6 1.1 0-.7 0-1.3 0-1.9z"/></svg>`,
  traps: `<svg viewBox="0 0 24 24"><path d="M12 2.4l1.5 3.1 3.3-1.2-.4 3.4 3.4.8-2.4 2.4 2.4 2.4-3.4.8.4 3.4-3.3-1.2L12 21.6l-1.5-3.1-3.3 1.2.4-3.4-3.4-.8 2.4-2.4-2.4-2.4 3.4-.8-.4-3.4 3.3 1.2z"/><circle cx="12" cy="12" r="3.1"/></svg>`,
  rest: `<svg viewBox="0 0 24 24"><path d="M3.4 12.2h17.2v5.4H3.4z"/><path d="M5.4 12.2V9.2h5.2v3"/><path d="M3.4 17.6v2.2M20.6 17.6v2.2"/></svg>`,
  bow: `<svg viewBox="0 0 24 24"><path d="M7.2 3.4c7.4 3.6 7.4 13.6 0 17.2"/><path d="M7.2 3.4c-1.4 2.8-1.4 14.4 0 17.2"/><path d="M7.4 12h11.4"/><path d="M16.4 9.6L20.2 12l-3.8 2.4"/></svg>`,
  chop: `<svg viewBox="0 0 24 24"><path d="M5.2 20.2l8.4-8.4 2 2-8.4 8.4z"/><path d="M12.4 3.6l7.8 7.8-3.4 3.4-7.8-7.8z"/><path d="M16.2 3.2l4.6 4.6-2.2 2.2-4.6-4.6z"/></svg>`,
  axe: `<svg viewBox="0 0 24 24"><path d="M5 20l8-8"/><path d="M12 4l8 8-3 3-8-8z"/><path d="M16 3.5l4.5 4.5-2 2L14 5.5z"/></svg>`,
  swap: `<svg viewBox="0 0 24 24"><path d="M7 7h11l-2.4-2.4"/><path d="M18 7l-2.4 2.4"/><path d="M17 17H6l2.4 2.4"/><path d="M6 17l2.4-2.4"/></svg>`,
  axes: `<svg viewBox="0 0 24 24"><path d="M4 20l7-7"/><path d="M10 5l7 7-2.4 2.4L7.6 7.4z"/><path d="M20 20l-7-7"/><path d="M14 5l-7 7 2.4 2.4L16.4 7.4z"/></svg>`,
  sun: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/></svg>`,
  moon: `<svg viewBox="0 0 24 24"><path d="M15 4.2A8 8 0 1 0 19.8 15 6.4 6.4 0 0 1 15 4.2z"/></svg>`,
  snow: `<svg viewBox="0 0 24 24"><path d="M12 3v18M5 7.5l14 9M19 7.5l-14 9"/></svg>`,
  heart: `<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-9.2A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.8C19 15.6 12 20 12 20z"/></svg>`,
  wood: `<svg viewBox="0 0 24 24"><ellipse cx="7" cy="12" rx="3" ry="5"/><path d="M7 7h10a3 5 0 0 1 0 10H7"/></svg>`,
  stone: `<svg viewBox="0 0 24 24"><path d="M4 15l4-8 6-2 6 5-2 8H7z"/></svg>`,
  pelt: `<svg viewBox="0 0 24 24"><path d="M6 8c2-3 10-3 12 0v9c-2 2-10 2-12 0z"/><path d="M9 8V6M15 8V6"/></svg>`,
  meat: `<svg viewBox="0 0 24 24"><path d="M7 14c0-4 3-8 8-8 2 3 2 8-1 11-3 2-7 1-7-3z"/><path d="M8 16l-3 4"/></svg>`,
  cooked: `<svg viewBox="0 0 24 24"><path d="M6 15c0-4 3-8 8-8 2 3 2 8-1 11-3 2-7 1-7-3z"/><path d="M16 5c1 1 1 2 0 3M19 6c1 1 1 2 0 3"/></svg>`,
  iron: `<svg viewBox="0 0 24 24"><path d="M5 15l3-6h8l3 6-3 4H8z"/></svg>`,
  hunger: `<svg viewBox="0 0 24 24"><path d="M8 4v8a4 4 0 0 0 8 0V4"/><path d="M12 12v8"/></svg>`,
  stalk: `<svg viewBox="0 0 24 24"><path d="M12 4.2c1.6 0 2.8 1.3 2.8 2.8S13.6 9.8 12 9.8 9.2 8.5 9.2 7 10.4 4.2 12 4.2z"/><path d="M7.2 20.2c.4-4.2 2.2-6.4 4.8-6.4s4.4 2.2 4.8 6.4"/><path d="M8.4 13.6L6 16.8M15.6 13.6L18 16.8"/></svg>`,
  jerky: `<svg viewBox="0 0 24 24"><path d="M7 6.5h10v11H7z"/><path d="M9 9h6M9 12h6M9 15h6"/></svg>`,
};

export class Hud {
  root: HTMLElement;
  onPlay: () => void = () => {};
  onContinue: () => void = () => {};
  onControls: () => void = () => {};
  onBack: () => void = () => {};
  onRestart: () => void = () => {};
  onMute: () => void = () => {};
  onTap: (name: HudTap) => void = () => {};
  onChopHold: (held: boolean) => void = () => {};
  onAttackHold: (held: boolean) => void = () => {};
  onCraft: (id: string) => void = () => {};
  onBuild: (id: string) => void = () => {};
  onChest: (id: string) => void = () => {};
  onCloseDrawers: () => void = () => {};
  onRotatePlace: (dir: number) => void = () => {};
  onConfirmPlace: () => void = () => {};
  onCancelPlace: () => void = () => {};
  onPortraitDismiss: () => void = () => {};
  onFullscreen: () => void = () => {};
  stick!: HTMLElement;
  knob!: HTMLElement;

  constructor(root: HTMLElement) {
    this.root = root;
    this.root.innerHTML = this.template();
    this.stick = this.root.querySelector("#stick") as HTMLElement;
    this.knob = this.root.querySelector("#knob") as HTMLElement;
    this.bind();
  }

  setRotateOverlay(show: boolean): void {
    (this.root.querySelector("#ov-rotate") as HTMLElement).classList.toggle("show", show);
  }

  render(s: HudSnapshot): void {
    const warmth = this.root.querySelector("#gWarmth") as HTMLElement;
    const fuel = this.root.querySelector("#gFuel") as HTMLElement;
    const health = this.root.querySelector("#gHealth") as HTMLElement;
    warmth.style.setProperty("--p", `${Math.round(s.warmth)}%`);
    fuel.style.setProperty("--p", `${Math.round((s.fuel / 100) * 100)}%`);
    health.style.setProperty("--p", `${Math.round(s.health)}%`);
    (this.root.querySelector("#warmthVal") as HTMLElement).textContent = `${Math.round(s.tempF)}°`;
    (this.root.querySelector("#fuelVal") as HTMLElement).textContent = `${s.fuelPips}/${s.fuelMax}`;
    (this.root.querySelector("#healthVal") as HTMLElement).textContent = `${Math.round(s.health)}`;

    const phaseIcon = s.phase === "day" || s.phase === "dawn" ? ICONS.sun : ICONS.moon;
    const phaseName =
      s.phase === "day" ? `Day ${s.day}` : s.phase === "dawn" ? `Dawn ${s.day}` : s.phase === "dusk" ? `Dusk ${s.day}` : `Night ${s.day}`;
    (this.root.querySelector("#phaseIcon") as HTMLElement).innerHTML = s.blizzard ? ICONS.snow : phaseIcon;
    (this.root.querySelector("#phaseLabel") as HTMLElement).textContent = s.blizzard ? `${phaseName}` : phaseName;
    const remain = Math.max(0, Math.ceil(s.phaseRemain));
    let meta = s.phase === "day" || s.phase === "dawn" ? `Dusk in ${remain}s` : `Dawn in ${remain}s`;
    if (s.nightEvent === "blizzard" && (s.phase === "night" || s.phase === "dusk")) meta = "Whiteout";
    else if (s.nightEvent === "bloodmoon" && (s.phase === "night" || s.phase === "dusk")) meta = "Blood Moon";
    else if (s.nightEvent === "grizzly" && (s.phase === "night" || s.phase === "dusk")) meta = "Grizzly Hunt";
    else if (s.blizzard) meta = "Blizzard Active";
    else if (s.phase === "night" || s.phase === "dusk") meta = s.nightsUntilStorm <= 0 ? "Storm tonight" : `Storm in ${s.nightsUntilStorm} night${s.nightsUntilStorm === 1 ? "" : "s"}`;
    (this.root.querySelector("#phaseMeta") as HTMLElement).textContent = meta;

    const invItems: [string, string, number, string][] = [
      ["wood", ICONS.wood, s.wood, "Wood"],
      ["stone", ICONS.stone, s.stone, "Stone"],
      ["pelt", ICONS.pelt, s.pelts, "Pelts"],
      ["meat", ICONS.meat, s.rawMeat, "Meat"],
      ["cooked", ICONS.cooked, s.cookedMeat, "Roasted"],
      ["iron", ICONS.iron, s.iron, "Iron"],
    ];
    if (s.jerky > 0) invItems.push(["jerky", ICONS.jerky, s.jerky, "Jerky"]);
    if (s.hardwood > 0) invItems.push(["wood", ICONS.wood, s.hardwood, "Hardwood"]);
    if (s.flint > 0) invItems.push(["stone", ICONS.stone, s.flint, "Flint"]);
    (this.root.querySelector("#inv") as HTMLElement).innerHTML = invItems
      .map(
        ([kind, icon, value, label]) =>
          `<span class="res ${kind}" title="${label}"><i>${icon}</i><b>${value}</b></span>`,
      )
      .join("");

    const compass = this.root.querySelector("#compass") as HTMLElement;
    const heading = s.heading;
    compass.innerHTML =
      `<span class="compass-n">N</span>` +
      s.compass
        .map((pip) => {
          let rel = pip.bearing - heading;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          const x = 50 + (rel / Math.PI) * 46;
          if (x < 6 || x > 94) return "";
          return `<span class="pip ${pip.id}" style="left:${x.toFixed(1)}%" title="${pip.label}">${pip.label}</span>`;
        })
        .join("");

    const banner = this.root.querySelector("#duskBanner") as HTMLElement;
    banner.textContent = s.duskBanner;
    banner.classList.toggle("show", !!s.duskBanner && s.screen === "play");
    banner.classList.toggle("blood", s.nightEvent === "bloodmoon");
    banner.classList.toggle("grizzly", s.nightEvent === "grizzly");

    const charge = this.root.querySelector("#bowCharge") as HTMLElement;
    const charging = s.tool === "bow" && s.bowCharge > 0.04 && s.screen === "play";
    charge.classList.toggle("show", charging);
    charge.style.setProperty("--p", `${Math.round(Math.min(1, s.bowCharge) * 100)}%`);
    const alert = this.root.querySelector("#alert") as HTMLElement;
    alert.textContent = s.fireOut ? "FIRE OUT" : "";
    alert.classList.toggle("show", s.fireOut);

    const swap = this.root.querySelector("#btnSwap") as HTMLElement;
    swap.querySelector(".name")!.textContent = s.fifthLabel;
    swap.querySelector(".circle")!.innerHTML = s.fifthLabel === "Rest" ? ICONS.rest : ICONS.swap;
    const attack = this.root.querySelector("#btnAttack") as HTMLElement;
    attack.querySelector(".name")!.textContent = s.attackLabel;
    attack.querySelector(".circle")!.innerHTML = s.tool === "bow" ? ICONS.bow : ICONS.axe;
    (this.root.querySelector("#btnCamp") as HTMLElement).classList.toggle("hot", true);
    (this.root.querySelector("#btnChop") as HTMLElement).classList.toggle("hot", s.chopReady);
    (this.root.querySelector("#btnBuild") as HTMLElement).classList.toggle("hot", s.buildOpen || !!s.placeMode);
    (this.root.querySelector("#btnCraft") as HTMLElement).classList.toggle("hot", s.craftOpen);
    (this.root.querySelector("#btnAttack") as HTMLElement).classList.toggle("hot", s.tool === "bow");
    (this.root.querySelector("#btnStalk") as HTMLElement).classList.toggle("hot", s.stalking);

    const craftOpen = s.craftOpen && s.screen === "play";
    const buildOpen = s.buildOpen && s.screen === "play";
    const chestOpen = s.chestOpen && s.screen === "play";
    const placing = s.placing && s.screen === "play";
    (this.root.querySelector("#craft") as HTMLElement).classList.toggle("open", craftOpen);
    (this.root.querySelector("#build") as HTMLElement).classList.toggle("open", buildOpen);
    (this.root.querySelector("#chest") as HTMLElement).classList.toggle("open", chestOpen);
    (this.root.querySelector("#drawerBackdrop") as HTMLElement).classList.toggle("show", craftOpen || buildOpen || chestOpen);
    (this.root.querySelector("#placeBar") as HTMLElement).classList.toggle("show", placing);
    this.root.classList.toggle("drawer-open", craftOpen || buildOpen || chestOpen);
    this.root.classList.toggle("placing", placing);
    this.root.classList.toggle("stalking", s.stalking);
    this.root.classList.toggle("blood-moon", s.nightEvent === "bloodmoon" && (s.phase === "night" || s.phase === "dusk"));
    this.root.classList.toggle("whiteout", s.nightEvent === "blizzard" && (s.phase === "night" || s.phase === "dusk"));

    if (chestOpen && s.chest) {
      const body = this.root.querySelector("#chestBody") as HTMLElement;
      const rows: [string, string, number, number][] = [
        ["wood", "Wood", s.wood, s.chest.wood],
        ["stone", "Stone", s.stone, s.chest.stone],
        ["iron", "Iron", s.iron, s.chest.iron],
        ["pelts", "Pelts", s.pelts, s.chest.pelts],
        ["rawMeat", "Raw Meat", s.rawMeat, s.chest.rawMeat],
        ["cookedMeat", "Roasted", s.cookedMeat, s.chest.cookedMeat],
        ["jerky", "Jerky", s.jerky, s.chest.jerky],
        ["flint", "Flint", s.flint, s.chest.flint],
        ["hardwood", "Hardwood", s.hardwood, s.chest.hardwood],
      ];
      const html = rows
        .map(
          ([id, label, bag, box]) =>
            `<div class="chest-row"><div><div class="nm">${label}</div><div class="cost">Bag ${bag} · Chest ${box}</div></div><button class="chest-btn" data-chest="stash:${id}" type="button">Stash</button><button class="chest-btn" data-chest="take:${id}" type="button">Take</button></div>`,
        )
        .join("");
      if (body.dataset.sig !== html) {
        body.dataset.sig = html;
        body.innerHTML = html;
      }
    }

    const prompt = this.root.querySelector("#prompt") as HTMLElement;
    prompt.textContent = s.prompt;
    prompt.classList.toggle("show", !!s.prompt && s.screen === "play");

    const toast = this.root.querySelector("#toast") as HTMLElement;
    toast.textContent = s.toast;
    toast.classList.toggle("show", !!s.toast);

    (this.root.querySelector("#mute") as HTMLElement).textContent = s.muted ? "🔇" : "🔊";
    const touchUi = s.usingTouch || s.touchUi;
    this.root.classList.toggle("touch-ui", touchUi);
    this.stick.classList.toggle("show", touchUi && s.screen === "play" && !craftOpen && !buildOpen && !chestOpen);
    (this.root.querySelector("#btnStalk") as HTMLElement).style.display = s.screen === "play" && !craftOpen && !buildOpen && !chestOpen ? "flex" : "none";

    const playHud = s.screen === "play";
    (this.root.querySelector("#playHud") as HTMLElement).style.display = playHud ? "block" : "none";

    this.showOverlay("title", s.screen === "title");
    this.showOverlay("controls", s.screen === "controls");
    this.showOverlay("pause", s.screen === "pause");
    this.showOverlay("over", s.screen === "over");
    const cont = this.root.querySelector("#btnContinue") as HTMLButtonElement;
    cont.disabled = !s.hasSave;
    cont.style.opacity = s.hasSave ? "1" : "0.45";
    (this.root.querySelector("#overStats") as HTMLElement).innerHTML =
      `Survived <b>${s.daysSurvived}</b> day${s.daysSurvived === 1 ? "" : "s"}<br/>Wolves driven off: ${s.wolvesKilled}<br/>Deer hunted: ${s.deerHunted}<br/>Trees felled: ${s.treesChopped}`;
  }

  private showOverlay(id: string, on: boolean): void {
    (this.root.querySelector(`#ov-${id}`) as HTMLElement).classList.toggle("show", on);
  }

  private bind(): void {
    this.bindTap("#btnPlay", () => this.onPlay());
    this.bindTap("#btnContinue", () => this.onContinue());
    this.bindTap("#btnControls", () => this.onControls());
    this.bindTap("#btnBack", () => this.onBack());
    this.bindTap("#btnControlsClose", () => this.onBack());
    this.bindTap("#btnResume", () => this.onBack());
    this.bindTap("#btnRestart", () => this.onRestart());
    this.bindTap("#btnOverRestart", () => this.onRestart());
    this.bindTap("#mute", () => this.onMute());
    this.bindTap("#btnCraft", () => this.onTap("craft"));
    this.bindTap("#btnBuild", () => this.onTap("build"));
    this.bindTap("#btnCamp", () => this.onTap("campfire"));
    this.bindTap("#btnSwap", () => this.onTap("fifth"));
    this.bindTap("#btnStalk", () => this.onTap("stalk"));
    this.bindTap("#btnPortrait", () => this.onPortraitDismiss());
    this.bindTap("#btnFullscreen", () => this.onFullscreen());
    this.bindTap("#craftClose", () => this.onCloseDrawers());
    this.bindTap("#buildClose", () => this.onCloseDrawers());
    this.bindTap("#chestClose", () => this.onCloseDrawers());
    this.bindTap("#drawerBackdrop", () => this.onCloseDrawers());
    this.bindTap("#btnPlaceRotate", () => this.onRotatePlace(1));
    this.bindTap("#btnPlaceConfirm", () => this.onConfirmPlace());
    this.bindTap("#btnPlaceCancel", () => this.onCancelPlace());
    this.bindHold("#btnChop", () => {
      this.onTap("chop");
      this.onChopHold(true);
    }, () => this.onChopHold(false));
    this.bindHold("#btnAttack", () => {
      this.onTap("attack");
      this.onAttackHold(true);
    }, () => this.onAttackHold(false));
    this.root.querySelectorAll<HTMLButtonElement>("[data-craft]").forEach((btn) => {
      this.bindChoice(btn, () => this.onCraft(btn.dataset.craft!));
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-build]").forEach((btn) => {
      this.bindChoice(btn, () => this.onBuild(btn.dataset.build!));
    });
    const chestBody = this.root.querySelector("#chestBody") as HTMLElement;
    chestBody.addEventListener("pointerup", (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-chest]");
      if (!btn?.dataset.chest) return;
      e.stopPropagation();
      this.onChest(btn.dataset.chest);
    });
  }

  private bindTap(sel: string, fn: () => void): void {
    const el = this.root.querySelector(sel) as HTMLElement;
    this.bindTapEl(el, fn);
  }

  private bindTapEl(el: HTMLElement, fn: () => void): void {
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      fn();
    });
  }

  private bindChoice(el: HTMLElement, fn: () => void): void {
    let sx = 0;
    let sy = 0;
    let armed = false;
    el.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      sx = e.clientX;
      sy = e.clientY;
      armed = true;
    });
    el.addEventListener("pointerup", (e) => {
      e.stopPropagation();
      if (!armed) return;
      armed = false;
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > 12) return;
      fn();
    });
    el.addEventListener("pointercancel", () => {
      armed = false;
    });
  }

  private bindHold(sel: string, down: () => void, up: () => void): void {
    const el = this.root.querySelector(sel) as HTMLElement;
    let pid: number | null = null;
    const release = (e: PointerEvent) => {
      if (pid !== e.pointerId) return;
      pid = null;
      up();
    };
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      pid = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      down();
    });
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", release);
    window.addEventListener("blur", () => {
      if (pid === null) return;
      pid = null;
      up();
    });
  }

  private template(): string {
    return `
      <div id="playHud">
        <div class="top-left">
          <div class="gauge" id="gWarmth"><div class="ring"></div><div class="ico">${ICONS.fire}</div><div class="val" id="warmthVal">72°</div></div>
          <div class="gauge fuel" id="gFuel"><div class="ring"></div><div class="ico">${ICONS.axes}</div><div class="val" id="fuelVal">3/5</div></div>
          <div class="gauge health" id="gHealth"><div class="ring"></div><div class="ico">${ICONS.heart}</div><div class="val" id="healthVal">100</div></div>
        </div>
        <div class="inv-strip" id="inv"></div>
        <div class="compass-strip" id="compass"></div>
        <div class="alert-pill" id="alert"></div>
        <div class="dusk-banner" id="duskBanner"></div>
        <div class="bow-charge" id="bowCharge"><i></i></div>
        <div class="top-right">
          <div class="day-pill">
            <div class="icon" id="phaseIcon">${ICONS.moon}</div>
            <div>
              <div class="label" id="phaseLabel">Night 1</div>
              <div class="meta" id="phaseMeta">Storm in 2 nights</div>
            </div>
            <button class="mute-btn" id="mute">🔊</button>
          </div>
        </div>
        <div class="drawer-backdrop" id="drawerBackdrop"></div>
        <div class="action-cluster" id="actions">
          <div class="action-secondary">
            <button class="act compact" id="btnCraft"><div class="circle">${ICONS.craft}</div><div class="name">Craft</div><div class="bind">1 / Y</div></button>
            <button class="act compact" id="btnBuild"><div class="circle">${ICONS.build}</div><div class="name">Build</div><div class="bind">2 / RB</div></button>
            <button class="act compact" id="btnSwap"><div class="circle">${ICONS.swap}</div><div class="name">Swap</div><div class="bind">5 / ○</div></button>
            <button class="act compact hot" id="btnCamp"><div class="circle">${ICONS.fire}</div><div class="name">Stoke</div><div class="bind">E / A</div></button>
          </div>
          <div class="action-primary">
            <button class="act primary" id="btnChop"><div class="circle">${ICONS.chop}</div><div class="name">Chop</div><div class="bind">Q / LT</div></button>
            <button class="act primary" id="btnAttack"><div class="circle">${ICONS.axe}</div><div class="name">Attack</div><div class="bind">Space</div></button>
          </div>
        </div>
        <button class="act compact stalk-btn" id="btnStalk" type="button"><div class="circle">${ICONS.stalk}</div><div class="name">Stalk</div><div class="bind">C / L3</div></button>
        <div class="stick idle" id="stick"><div class="knob" id="knob"></div></div>
        <div class="craft-panel" id="craft">
          <div class="drawer-head">
            <div class="drawer-title">Craft</div>
            <button class="drawer-close" id="craftClose" type="button">× Close</button>
          </div>
          <div class="drawer-body">
            <button class="craft-item" data-craft="cloak"><div class="ico">🧥</div><div><div class="nm">Fur Cloak</div><div class="cost">3 Pelts · halves cold drain</div></div></button>
            <button class="craft-item" data-craft="bow"><div class="ico">🏹</div><div><div class="nm">Recurve Bow</div><div class="cost">3 Wood + 2 Pelts</div></div></button>
            <button class="craft-item" data-craft="torch"><div class="ico">🔥</div><div><div class="nm">Torch</div><div class="cost">1 Wood · portable warmth</div></div></button>
            <button class="craft-item" data-craft="axe"><div class="ico">🪓</div><div><div class="nm">Reinforced Axe</div><div class="cost">3 Wood + 1 Iron</div></div></button>
            <button class="craft-item" data-craft="cook"><div class="ico">🍖</div><div><div class="nm">Roast Meat</div><div class="cost">1 Raw Meat · campfire or hearth</div></div></button>
            <button class="craft-item" data-craft="eat"><div class="ico">🍽</div><div><div class="nm">Eat Roasted Meat</div><div class="cost">Strong heal, warmth, hunger</div></div></button>
            <button class="craft-item" data-craft="eatraw"><div class="ico">🥩</div><div><div class="nm">Eat Raw Meat</div><div class="cost">Small hunger restore</div></div></button>
            <button class="craft-item" data-craft="jerky"><div class="ico">🥓</div><div><div class="nm">Dry Jerky</div><div class="cost">1 Raw Meat · drying rack</div></div></button>
            <button class="craft-item" data-craft="eatjerky"><div class="ico">🥡</div><div><div class="nm">Eat Jerky</div><div class="cost">Travel ration</div></div></button>
            <button class="craft-item" data-craft="ironaxe"><div class="ico">🪓</div><div><div class="nm">Iron Axe</div><div class="cost">Forge · 2 Iron + 2 Hardwood</div></div></button>
            <button class="craft-item" data-craft="spear"><div class="ico">🗡</div><div><div class="nm">Iron Spear</div><div class="cost">Forge · 2 Iron + 1 Hardwood</div></div></button>
            <button class="craft-item" data-craft="reinbow"><div class="ico">🏹</div><div><div class="nm">Reinforced Bow</div><div class="cost">Forge · 2 Iron + 2 Hardwood + 1 Flint</div></div></button>
            <button class="craft-item" data-craft="heavytrap"><div class="ico">🪤</div><div><div class="nm">Heavy Bear Trap</div><div class="cost">Forge · 2 Iron + 1 Hardwood</div></div></button>
            <button class="craft-item" data-craft="alphacoat"><div class="ico">🧥</div><div><div class="nm">Alpha Fur Coat</div><div class="cost">Grizzly Trophy Pelt</div></div></button>
          </div>
        </div>
        <div class="craft-panel" id="build">
          <div class="drawer-head">
            <div class="drawer-title">Build</div>
            <button class="drawer-close" id="buildClose" type="button">× Close</button>
          </div>
          <div class="drawer-body">
            <button class="craft-item" data-build="floor"><div class="ico">🟫</div><div><div class="nm">Wood Flooring</div><div class="cost">2 Wood · tap to lay planks</div></div></button>
            <button class="craft-item" data-build="cabin"><div class="ico">🏠</div><div><div class="nm">Log Cabin</div><div class="cost">10 Wood + 2 Stone</div></div></button>
            <button class="craft-item" data-build="upgrade"><div class="ico">🛠</div><div><div class="nm">Stone-Chimney Lodge</div><div class="cost">8 Wood + 6 Stone + 2 Iron</div></div></button>
            <button class="craft-item" data-build="wall"><div class="ico">🪵</div><div><div class="nm">Palisade Wall</div><div class="cost">3 Wood</div></div></button>
            <button class="craft-item" data-build="gate"><div class="ico">🚪</div><div><div class="nm">Gate / Barricade</div><div class="cost">4 Wood</div></div></button>
            <button class="craft-item" data-build="fire"><div class="ico">🔥</div><div><div class="nm">Campfire Upgrade</div><div class="cost">4 Wood + 2 Stone</div></div></button>
            <button class="craft-item" data-build="lantern"><div class="ico">🏮</div><div><div class="nm">Lantern Post</div><div class="cost">2 Wood + 1 Pelt</div></div></button>
            <button class="craft-item" data-build="workbench"><div class="ico">🪚</div><div><div class="nm">Workbench</div><div class="cost">4 Wood</div></div></button>
            <button class="craft-item" data-build="rack"><div class="ico">🧥</div><div><div class="nm">Pelt Rack</div><div class="cost">3 Wood + 1 Pelt</div></div></button>
            <button class="craft-item" data-build="dryrack"><div class="ico">🥓</div><div><div class="nm">Drying Rack</div><div class="cost">4 Wood · jerky travel rations</div></div></button>
            <button class="craft-item" data-build="chest"><div class="ico">📦</div><div><div class="nm">Storage Chest</div><div class="cost">5 Wood + 1 Iron</div></div></button>
            <button class="craft-item" data-build="forge"><div class="ico">⚒</div><div><div class="nm">Smithing Forge</div><div class="cost">6 Stone + 3 Iron + 2 Hardwood</div></div></button>
            <button class="craft-item" data-build="trap"><div class="ico">🪤</div><div><div class="nm">Bear Trap</div><div class="cost">2 Wood + 1 Pelt</div></div></button>
          </div>
        </div>
        <div class="craft-panel" id="chest">
          <div class="drawer-head">
            <div class="drawer-title">Chest</div>
            <button class="drawer-close" id="chestClose" type="button">× Close</button>
          </div>
          <div class="drawer-body" id="chestBody"></div>
        </div>
        <div class="place-bar" id="placeBar">
          <button class="place-btn" id="btnPlaceCancel" type="button">Cancel</button>
          <button class="place-btn rotate" id="btnPlaceRotate" type="button">↻ Rotate</button>
          <button class="place-btn confirm" id="btnPlaceConfirm" type="button">Place</button>
        </div>
        <div class="prompt" id="prompt"></div>
        <div class="toast" id="toast"></div>
      </div>
      <div class="overlay show" id="ov-title">
        <div class="card">
          <div class="tag">WILDERNESS SURVIVAL</div>
          <h1>LAST CAMPFIRE</h1>
          <p>Keep the fire alive. Hunt the timberline. Hold the palisade when the wolves come with the dark.</p>
          <div class="row">
            <button class="primary" id="btnPlay">Play</button>
            <button id="btnContinue">Continue</button>
            <button id="btnControls">Controls</button>
            <button id="btnFullscreen">Landscape fullscreen</button>
          </div>
        </div>
      </div>
      <div class="overlay" id="ov-controls">
        <div class="card controls-card">
          <div class="drawer-head overlay-head">
            <h1 style="font-size:28px;letter-spacing:.08em">CONTROLS</h1>
            <button class="drawer-close" id="btnControlsClose" type="button">× Close</button>
          </div>
          <div class="controls-list">
            <p><b>Phone</b> — rotate to landscape. Left thumb steers with a floating stick. Right thumb holds Chop or Attack, and taps Swap, Stoke, Build, Craft, and Stalk. Hold Attack with the bow to charge a stronger shot. Traps live in the Build menu. While placing, tap Rotate to spin a structure, then tap the snow or Place. Walk through the cabin doorway to shelter; Rest stays available inside even if wolves are nearby.</p>
            <p><b>PC</b> — WASD move, mouse aim, Q or 6 to chop, click or Space to shoot / strike, hold click or Space to draw the bow, E or F to stoke, cook, fish, loot, and repair. Shift or C toggles Stalk. 1 Craft, 2 Build, 4 Traps, 5 Swap/Rest. Inside the cabin, Rest or E / F lets you recover even with wolves outside. Esc closes menus.</p>
            <p><b>Steam Deck</b> — left stick move, right stick aim, A/X interact, RT/B attack (hold to draw the bow), LT chop nearby pines, L3 Stalk, LB/RB cycle tools, Y crafting. While placing, LB/RB rotate the ghost.</p>
          </div>
          <div class="row"><button class="primary" id="btnBack">Back</button></div>
        </div>
      </div>
      <div class="overlay" id="ov-pause">
        <div class="card">
          <h1 style="font-size:28px">PAUSED</h1>
          <p>The fire still burns. For now.</p>
          <div class="row">
            <button class="primary" id="btnResume">Resume</button>
            <button id="btnRestart">New Run</button>
          </div>
        </div>
      </div>
      <div class="overlay" id="ov-over">
        <div class="card">
          <div class="tag">THE FIRE WENT COLD</div>
          <h1 style="font-size:32px">GAME OVER</h1>
          <p id="overStats"></p>
          <div class="row"><button class="primary" id="btnOverRestart">Restart</button></div>
        </div>
      </div>
      <div class="overlay rotate-overlay" id="ov-rotate">
        <div class="rotate-card">
          <div class="rotate-icon" aria-hidden="true">
            <svg viewBox="0 0 64 64">
              <rect x="22" y="8" width="20" height="36" rx="4"></rect>
              <path d="M18 50c8 8 20 8 28 0"></path>
              <path d="M42 46l6 4-2 7"></path>
            </svg>
          </div>
          <h2>Rotate your phone to landscape</h2>
          <p>Last Campfire plays best with the long edge of the screen in your hands.</p>
          <button class="portrait-dismiss" id="btnPortrait">Play in portrait anyway</button>
        </div>
      </div>
    `;
  }
}
