import type { HudSnapshot } from "./types";

const ICONS = {
  craft: `<svg viewBox="0 0 24 24"><path d="M3.2 15.2h11.2l1.8 3.2H4.6z"/><path d="M6.2 15.2v-2.4h5.2v2.4"/><path d="M14.2 4.2l5.4 5.4-2.1 2.1-5.4-5.4z"/><path d="M13.2 8.4L7.4 14.2l-1.6.4.4-1.6 5.8-5.8z"/></svg>`,
  build: `<svg viewBox="0 0 24 24"><path d="M4.2 19.6l7.2-7.2 1.8 1.8-7.2 7.2z"/><path d="M12.2 5.2l6.6 6.6-2.4 2.4-6.6-6.6z"/><path d="M14.8 3.4l5.8 5.8-1.8 1.8-5.8-5.8z"/><path d="M3.4 20.6h6.2"/></svg>`,
  fire: `<svg viewBox="0 0 24 24"><path d="M12 2.6c1.8 3.4 5.6 5.4 5.6 10.2A5.6 5.6 0 1 1 6.4 12.8C6.4 9.2 8.6 6.8 10.2 5c.7 1.6 1.5 2.5 1.8 2.6 0-1.8.1-3.4 0-5z"/><path d="M12 10.2c.8 1.4 2.2 2.2 2.2 4.1a2.2 2.2 0 1 1-4.4 0c0-1.5.9-2.5 1.6-3.3.3.7.6 1.1.6 1.1 0-.7 0-1.3 0-1.9z"/></svg>`,
  traps: `<svg viewBox="0 0 24 24"><path d="M12 2.4l1.5 3.1 3.3-1.2-.4 3.4 3.4.8-2.4 2.4 2.4 2.4-3.4.8.4 3.4-3.3-1.2L12 21.6l-1.5-3.1-3.3 1.2.4-3.4-3.4-.8 2.4-2.4-2.4-2.4 3.4-.8-.4-3.4 3.3 1.2z"/><circle cx="12" cy="12" r="3.1"/></svg>`,
  rest: `<svg viewBox="0 0 24 24"><path d="M3.4 12.2h17.2v5.4H3.4z"/><path d="M5.4 12.2V9.2h5.2v3"/><path d="M3.4 17.6v2.2M20.6 17.6v2.2"/></svg>`,
  bow: `<svg viewBox="0 0 24 24"><path d="M7.2 3.4c7.4 3.6 7.4 13.6 0 17.2"/><path d="M7.2 3.4c-1.4 2.8-1.4 14.4 0 17.2"/><path d="M7.4 12h11.4"/><path d="M16.4 9.6L20.2 12l-3.8 2.4"/></svg>`,
  chop: `<svg viewBox="0 0 24 24"><path d="M5.2 20.2l8.4-8.4 2 2-8.4 8.4z"/><path d="M12.4 3.6l7.8 7.8-3.4 3.4-7.8-7.8z"/><path d="M16.2 3.2l4.6 4.6-2.2 2.2-4.6-4.6z"/></svg>`,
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
};

export class Hud {
  root: HTMLElement;
  onPlay: () => void = () => {};
  onContinue: () => void = () => {};
  onControls: () => void = () => {};
  onBack: () => void = () => {};
  onRestart: () => void = () => {};
  onMute: () => void = () => {};
  onAction: (name: "craft" | "build" | "campfire" | "traps" | "fifth" | "chop") => void = () => {};
  onChopHold: (held: boolean) => void = () => {};
  onCraft: (id: string) => void = () => {};
  onBuild: (id: string) => void = () => {};
  stick!: HTMLElement;
  knob!: HTMLElement;

  constructor(root: HTMLElement) {
    this.root = root;
    this.root.innerHTML = this.template();
    this.stick = this.root.querySelector("#stick") as HTMLElement;
    this.knob = this.root.querySelector("#knob") as HTMLElement;
    this.bind();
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
    if (s.blizzard) meta = "Blizzard Active";
    else if (s.phase === "night" || s.phase === "dusk") meta = s.nightsUntilStorm <= 0 ? "Storm tonight" : `Storm in ${s.nightsUntilStorm} night${s.nightsUntilStorm === 1 ? "" : "s"}`;
    (this.root.querySelector("#phaseMeta") as HTMLElement).textContent = meta;

    (this.root.querySelector("#inv") as HTMLElement).innerHTML = [
      ["wood", ICONS.wood, s.wood, "Wood"],
      ["stone", ICONS.stone, s.stone, "Stone"],
      ["pelt", ICONS.pelt, s.pelts, "Pelts"],
      ["meat", ICONS.meat, s.rawMeat, "Meat"],
      ["cooked", ICONS.cooked, s.cookedMeat, "Cooked"],
      ["iron", ICONS.iron, s.iron, "Iron"],
    ]
      .map(
        ([kind, icon, value, label]) =>
          `<span class="res ${kind}" title="${label}"><i>${icon}</i><b>${value}</b></span>`,
      )
      .join("");
    const alert = this.root.querySelector("#alert") as HTMLElement;
    alert.textContent = s.fireOut ? "FIRE OUT" : "";
    alert.classList.toggle("show", s.fireOut);

    const fifth = this.root.querySelector("#btnFifth") as HTMLElement;
    fifth.querySelector(".name")!.textContent = s.fifthLabel;
    fifth.querySelector(".circle")!.innerHTML = s.fifthLabel === "Bow" ? ICONS.bow : ICONS.rest;
    (this.root.querySelector("#btnCamp") as HTMLElement).classList.toggle("hot", true);
    (this.root.querySelector("#btnChop") as HTMLElement).classList.toggle("hot", s.chopReady);
    (this.root.querySelector("#btnBuild") as HTMLElement).classList.toggle("hot", s.buildOpen || !!s.placeMode);
    (this.root.querySelector("#btnTraps") as HTMLElement).classList.toggle("hot", s.placeMode === "trap");

    const craft = this.root.querySelector("#craft") as HTMLElement;
    craft.classList.toggle("open", s.craftOpen && s.screen === "play");
    const build = this.root.querySelector("#build") as HTMLElement;
    build.classList.toggle("open", s.buildOpen && s.screen === "play");

    const prompt = this.root.querySelector("#prompt") as HTMLElement;
    prompt.textContent = s.prompt;
    prompt.classList.toggle("show", !!s.prompt && s.screen === "play");

    const toast = this.root.querySelector("#toast") as HTMLElement;
    toast.textContent = s.toast;
    toast.classList.toggle("show", !!s.toast);

    (this.root.querySelector("#mute") as HTMLElement).textContent = s.muted ? "🔇" : "🔊";
    this.stick.classList.toggle("show", s.usingTouch || window.matchMedia("(pointer: coarse)").matches);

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
    this.root.querySelector("#btnPlay")!.addEventListener("click", () => this.onPlay());
    this.root.querySelector("#btnContinue")!.addEventListener("click", () => this.onContinue());
    this.root.querySelector("#btnControls")!.addEventListener("click", () => this.onControls());
    this.root.querySelector("#btnBack")!.addEventListener("click", () => this.onBack());
    this.root.querySelector("#btnResume")!.addEventListener("click", () => this.onBack());
    this.root.querySelector("#btnRestart")!.addEventListener("click", () => this.onRestart());
    this.root.querySelector("#btnOverRestart")!.addEventListener("click", () => this.onRestart());
    this.root.querySelector("#mute")!.addEventListener("click", () => this.onMute());
    this.root.querySelector("#btnCraft")!.addEventListener("click", () => this.onAction("craft"));
    this.root.querySelector("#btnBuild")!.addEventListener("click", () => this.onAction("build"));
    this.root.querySelector("#btnCamp")!.addEventListener("click", () => this.onAction("campfire"));
    this.root.querySelector("#btnTraps")!.addEventListener("click", () => this.onAction("traps"));
    this.root.querySelector("#btnFifth")!.addEventListener("click", () => this.onAction("fifth"));
    const chopBtn = this.root.querySelector("#btnChop") as HTMLElement;
    chopBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.onAction("chop");
      this.onChopHold(true);
    });
    window.addEventListener("pointerup", () => this.onChopHold(false));
    this.root.querySelector("#radial")!.addEventListener("click", () => this.onAction("craft"));
    this.root.querySelectorAll<HTMLButtonElement>("[data-craft]").forEach((btn) => {
      btn.addEventListener("click", () => this.onCraft(btn.dataset.craft!));
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-build]").forEach((btn) => {
      btn.addEventListener("click", () => this.onBuild(btn.dataset.build!));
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
        <div class="alert-pill" id="alert"></div>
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
        <div class="bottom-bar">
          <button class="act" id="btnCraft"><div class="circle">${ICONS.craft}</div><div class="name">Craft</div><div class="bind">L1 / 1</div></button>
          <button class="act" id="btnBuild"><div class="circle">${ICONS.build}</div><div class="name">Build</div><div class="bind">R1 / 2</div></button>
          <button class="act" id="btnChop"><div class="circle">${ICONS.chop}</div><div class="name">Chop</div><div class="bind">Q / 6</div></button>
          <button class="act hot" id="btnCamp"><div class="circle">${ICONS.fire}</div><div class="name">Campfire</div><div class="bind">X / E</div></button>
          <button class="act" id="btnTraps"><div class="circle">${ICONS.traps}</div><div class="name">Traps</div><div class="bind">□ / 4</div></button>
          <button class="act" id="btnFifth"><div class="circle">${ICONS.rest}</div><div class="name">Rest</div><div class="bind">○ / 5</div></button>
        </div>
        <button class="radial-btn" id="radial" hidden>RADIAL MENU</button>
        <div class="stick" id="stick"><div class="knob" id="knob"></div></div>
        <div class="craft-panel" id="craft">
          <button class="craft-item" data-craft="cloak"><div class="ico">🧥</div><div><div class="nm">Fur Cloak</div><div class="cost">3 Pelts · halves cold drain</div></div></button>
          <button class="craft-item" data-craft="bow"><div class="ico">🏹</div><div><div class="nm">Recurve Bow</div><div class="cost">3 Wood + 2 Pelts</div></div></button>
          <button class="craft-item" data-craft="torch"><div class="ico">🔥</div><div><div class="nm">Torch</div><div class="cost">1 Wood · portable warmth</div></div></button>
          <button class="craft-item" data-craft="axe"><div class="ico">🪓</div><div><div class="nm">Reinforced Axe</div><div class="cost">3 Wood + 1 Iron</div></div></button>
          <button class="craft-item" data-craft="cook"><div class="ico">🍖</div><div><div class="nm">Cook Venison</div><div class="cost">1 Raw Meat · near fire</div></div></button>
          <button class="craft-item" data-craft="eat"><div class="ico">🍽</div><div><div class="nm">Eat Cooked Meat</div><div class="cost">Heal + hunger</div></div></button>
        </div>
        <div class="craft-panel" id="build">
          <button class="craft-item" data-build="floor"><div class="ico">🟫</div><div><div class="nm">Wood Flooring</div><div class="cost">2 Wood · tap to lay planks</div></div></button>
          <button class="craft-item" data-build="cabin"><div class="ico">🏠</div><div><div class="nm">Log Cabin</div><div class="cost">10 Wood + 2 Stone</div></div></button>
          <button class="craft-item" data-build="upgrade"><div class="ico">🛠</div><div><div class="nm">Upgrade Cabin</div><div class="cost">8 Wood + 3 Pelts</div></div></button>
          <button class="craft-item" data-build="wall"><div class="ico">🪵</div><div><div class="nm">Palisade Wall</div><div class="cost">3 Wood</div></div></button>
          <button class="craft-item" data-build="gate"><div class="ico">🚪</div><div><div class="nm">Gate / Barricade</div><div class="cost">4 Wood</div></div></button>
          <button class="craft-item" data-build="fire"><div class="ico">🔥</div><div><div class="nm">Campfire Upgrade</div><div class="cost">4 Wood + 2 Stone</div></div></button>
          <button class="craft-item" data-build="lantern"><div class="ico">🏮</div><div><div class="nm">Lantern Post</div><div class="cost">2 Wood + 1 Pelt</div></div></button>
          <button class="craft-item" data-build="workbench"><div class="ico">🪚</div><div><div class="nm">Workbench</div><div class="cost">4 Wood</div></div></button>
          <button class="craft-item" data-build="rack"><div class="ico">🧥</div><div><div class="nm">Pelt Rack</div><div class="cost">3 Wood + 1 Pelt</div></div></button>
          <button class="craft-item" data-build="trap"><div class="ico">🪤</div><div><div class="nm">Bear Trap</div><div class="cost">2 Wood + 1 Pelt</div></div></button>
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
          </div>
        </div>
      </div>
      <div class="overlay" id="ov-controls">
        <div class="card">
          <h1 style="font-size:28px;letter-spacing:.08em">CONTROLS</h1>
          <div class="controls-list">
            <p><b>Phone</b> — left stick to move, Chop to fell nearby pines, Build to raise the camp from wood, Campfire to stoke.</p>
            <p><b>PC</b> — WASD move, mouse aim, Q or 6 to chop, click or Space to shoot / strike, E or F to stoke, cook, loot, and repair. 1 Craft, 2 Build, 4 Traps, 5 Rest/Bow.</p>
            <p><b>Steam Deck</b> — left stick move, right stick aim, A/X interact, RT/B attack, LT chop nearby pines, LB/RB cycle tools, Y crafting.</p>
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
    `;
  }
}
