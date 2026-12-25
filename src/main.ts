import "./style.css";
import { Game } from "./game/Game";

const canvas = document.querySelector<HTMLCanvasElement>("#game");
const hud = document.querySelector<HTMLElement>("#hud");
if (!canvas || !hud) throw new Error("Missing game canvas or HUD root");
new Game(canvas, hud);
