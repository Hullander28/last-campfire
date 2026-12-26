import * as THREE from "three";

const matCache = new Map<string, THREE.MeshStandardMaterial>();

export function mat(
  color: number,
  opts: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number; transparent?: boolean; opacity?: number } = {},
): THREE.MeshStandardMaterial {
  const key = `${color}|${opts.roughness ?? 0.86}|${opts.metalness ?? 0.04}|${opts.emissive ?? 0}|${opts.emissiveIntensity ?? 0}|${opts.transparent ? 1 : 0}|${opts.opacity ?? 1}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.86,
      metalness: opts.metalness ?? 0.04,
      flatShading: true,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
    });
    matCache.set(key, m);
  }
  return m;
}

function mesh(geo: THREE.BufferGeometry, material: THREE.Material, cast = true, receive = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

function hash2(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function jagged(geo: THREE.BufferGeometry, amount: number, seed: number): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = hash2(x * 3.1 + seed, z * 2.7 - y) - 0.5;
    pos.setXYZ(i, x * (1 + n * amount), y * (1 + n * amount * 0.45), z * (1 + n * amount));
  }
  geo.computeVertexNormals();
}

export function makeGround(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(168, 168, 128, 128);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cSnow = new THREE.Color(0xf7f1e6);
  const cLit = new THREE.Color(0xfff6e8);
  const cShade = new THREE.Color(0x7f9bb8);
  const cDeep = new THREE.Color(0x3a5678);
  const cIce = new THREE.Color(0x2f6a8c);
  const cIceLit = new THREE.Color(0x9ec8dc);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 0.09) * Math.cos(z * 0.08) * 1.45 +
      Math.sin(x * 0.24 + z * 0.18) * 0.68 +
      Math.cos(x * 0.05 - z * 0.07) * 0.72 +
      Math.sin(x * 0.46 - z * 0.38) * 0.32 +
      (hash2(Math.floor(x * 0.45), Math.floor(z * 0.45)) - 0.5) * 0.5;
    const lake = Math.hypot(x - 34, z - 32);
    const creek = Math.abs(z - Math.sin(x * 0.08) * 6 - 10);
    let y = n;
    const camp = Math.hypot(x, z);
    if (camp < 11.2) y *= 0.08 + 0.92 * (camp / 11.2);
    if (lake < 16.4) y = -0.12 + Math.sin(x * 0.42) * 0.03 + Math.cos(z * 0.38) * 0.025;
    else if (creek < 2.5) y = -0.16;
    pos.setY(i, y);
    const facet = hash2(Math.floor(x * 0.85), Math.floor(z * 0.85));
    if (lake < 15.6) tmp.copy(cIce).lerp(cIceLit, 0.22 + facet * 0.62);
    else if (creek < 2.3) tmp.copy(cIce).lerp(cSnow, 0.38 + facet * 0.28);
    else {
      const shade = THREE.MathUtils.clamp(0.18 + n * 0.28 + facet * 0.42, 0, 1);
      tmp.copy(cDeep).lerp(cShade, shade * 0.72).lerp(cSnow, 0.52 + shade * 0.4).lerp(cLit, facet * 0.22);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const ground = new THREE.Mesh(geo, material);
  ground.receiveShadow = true;
  return ground;
}

export function makeSnowdrift(scale = 1): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(1.05 * scale, 0);
  jagged(geo, 0.22, scale * 4);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, pos.getX(i) * 1.7, Math.max(0.02, pos.getY(i) * 0.32), pos.getZ(i) * 1.28);
  }
  geo.computeVertexNormals();
  const drift = mesh(geo, mat(0xf8fcff), false, true);
  drift.position.y = 0.05 * scale;
  return drift;
}

export function makeLakeCracks(): THREE.Group {
  const g = new THREE.Group();
  const crackMat = mat(0x1e3a50, { roughness: 0.22, metalness: 0.28 });
  const iceMat = mat(0x7eafc4, { roughness: 0.18, metalness: 0.2, transparent: true, opacity: 0.55 });
  const sheet = mesh(new THREE.CircleGeometry(15.2, 18), iceMat, false, true);
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(34, 0.02, 32);
  g.add(sheet);
  for (let i = 0; i < 34; i++) {
    const len = 2.2 + hash2(i, 3) * 6.4;
    const crack = mesh(new THREE.BoxGeometry(len, 0.04, 0.07), crackMat, false, false);
    const a = hash2(i, 9) * Math.PI;
    crack.position.set(34 + Math.cos(a) * hash2(i, 2) * 11, 0.04, 32 + Math.sin(a) * hash2(i, 5) * 11);
    crack.rotation.y = a + hash2(i, 7);
    g.add(crack);
  }
  return g;
}

export function makePine(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = mesh(new THREE.CylinderGeometry(0.13 * scale, 0.28 * scale, 2.9 * scale, 6), mat(0x2a1a10));
  trunk.position.y = 1.35 * scale;
  g.add(trunk);
  const greens = [0x245844, 0x2a634c, 0x316e54, 0x38785c, 0x408464, 0x4a9070];
  const layers = [
    { y: 2.15, r: 1.22, h: 2.15 },
    { y: 3.28, r: 1.02, h: 1.95 },
    { y: 4.28, r: 0.82, h: 1.75 },
    { y: 5.18, r: 0.62, h: 1.52 },
    { y: 5.98, r: 0.42, h: 1.28 },
    { y: 6.68, r: 0.24, h: 1.05 },
  ];
  layers.forEach((L, i) => {
    const cone = mesh(new THREE.ConeGeometry(L.r * scale, L.h * scale, 7), mat(greens[i]!));
    cone.position.y = L.y * scale;
    cone.rotation.y = i * 0.38;
    g.add(cone);
    const snow = mesh(new THREE.ConeGeometry(L.r * 0.7 * scale, L.h * 0.16 * scale, 7), mat(0xf7fbfe), false, true);
    snow.position.y = (L.y + L.h * 0.36) * scale;
    snow.rotation.y = i * 0.38 + 0.1;
    g.add(snow);
    for (let b = 0; b < 3; b++) {
      const a = i * 0.9 + b * 2.1;
      const bough = mesh(new THREE.ConeGeometry(0.28 * scale, 0.7 * scale, 5), mat(greens[Math.min(i + 1, 5)]!));
      bough.position.set(Math.cos(a) * L.r * 0.78 * scale, (L.y - L.h * 0.28) * scale, Math.sin(a) * L.r * 0.78 * scale);
      bough.rotation.z = Math.cos(a) * 1.15;
      bough.rotation.x = -Math.sin(a) * 1.15;
      g.add(bough);
      const boughSnow = mesh(new THREE.ConeGeometry(0.16 * scale, 0.12 * scale, 5), mat(0xf8fcff), false, true);
      boughSnow.position.set(
        Math.cos(a) * L.r * 0.86 * scale,
        (L.y - L.h * 0.16) * scale,
        Math.sin(a) * L.r * 0.86 * scale,
      );
      boughSnow.rotation.z = Math.cos(a) * 0.8;
      boughSnow.rotation.x = -Math.sin(a) * 0.8;
      g.add(boughSnow);
    }
  });
  return g;
}

export function makeStump(): THREE.Group {
  const g = new THREE.Group();
  const stump = mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.4, 7), mat(0x3e2a1c));
  stump.position.y = 0.2;
  g.add(stump);
  const top = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 7), mat(0xd2b07a), false, true);
  top.position.y = 0.41;
  g.add(top);
  const ring = mesh(new THREE.TorusGeometry(0.12, 0.015, 5, 10), mat(0xb08958), false, false);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.44;
  g.add(ring);
  const snow = mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.035, 7), mat(0xeef5fa), false, true);
  snow.position.y = 0.45;
  g.add(snow);
  return g;
}

export function makeRock(scale = 1, kind: "stone" | "iron" | "flint" = "stone"): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(0.92 * scale, 0);
  jagged(geo, 0.28, scale * 7);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, pos.getX(i) * 1.05, pos.getY(i) * 0.62, pos.getZ(i) * 0.98);
  }
  geo.computeVertexNormals();
  const color = kind === "iron" ? 0x6a5348 : kind === "flint" ? 0x4a5560 : 0x7a92a4;
  const rock = mesh(geo, mat(color, { roughness: kind === "stone" ? 0.32 : 0.42, metalness: kind === "iron" ? 0.38 : 0.18 }));
  rock.position.y = 0.34 * scale;
  const snow = mesh(new THREE.IcosahedronGeometry(0.58 * scale, 0), mat(0xf4f9fc), false, true);
  snow.position.y = 0.52 * scale;
  snow.scale.set(1.22, 0.3, 1.1);
  rock.add(snow);
  if (kind !== "stone") {
    const vein = mesh(
      new THREE.IcosahedronGeometry(0.22 * scale, 0),
      mat(kind === "iron" ? 0xc47848 : 0x9aa8b4, { metalness: 0.45, roughness: 0.28, emissive: kind === "iron" ? 0x4a2810 : 0x203040, emissiveIntensity: 0.25 }),
      false,
      false,
    );
    vein.position.set(0.28 * scale, 0.42 * scale, 0.18 * scale);
    rock.add(vein);
  }
  return rock;
}

export function makeCampfire(): { group: THREE.Group; flames: THREE.Mesh[]; light: THREE.PointLight; glow: THREE.Mesh } {
  const group = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const stone = mesh(new THREE.IcosahedronGeometry(0.32 + (i % 3) * 0.04, 0), mat(i % 2 ? 0x4a5560 : 0x6a7680));
    stone.position.set(Math.cos(a) * 1.42, 0.2, Math.sin(a) * 1.42);
    stone.scale.set(1.25, 0.72, 1.1);
    stone.rotation.set(0.2, a, 0.1);
    group.add(stone);
  }
  const ash = mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.08, 10), mat(0x2a2420), false, true);
  ash.position.y = 0.05;
  group.add(ash);
  for (let i = 0; i < 6; i++) {
    const log = mesh(new THREE.CylinderGeometry(0.12, 0.15, 1.85, 6), mat(i % 2 ? 0x4a301c : 0x3a2616));
    log.rotation.z = Math.PI / 2;
    log.rotation.y = (i / 6) * Math.PI + 0.2;
    log.position.y = 0.2 + (i % 3) * 0.11;
    group.add(log);
    const end = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 6), mat(0xd0aa72), false, true);
    end.rotation.copy(log.rotation);
    end.position.set(Math.cos(log.rotation.y) * 0.9, log.position.y, Math.sin(log.rotation.y) * 0.9);
    group.add(end);
  }
  const ember = mesh(
    new THREE.IcosahedronGeometry(0.38, 0),
    mat(0xff6a22, { emissive: 0xff4a10, emissiveIntensity: 2.1, roughness: 0.32 }),
    false,
    false,
  );
  ember.position.y = 0.26;
  group.add(ember);
  const flames: THREE.Mesh[] = [];
  const tongues: { color: number; r: number; h: number; x: number; z: number; y: number; lean: number; yaw: number }[] = [
    { color: 0xff3a08, r: 0.34, h: 1.55, x: 0.22, z: 0.08, y: 0.72, lean: 0.22, yaw: 0.4 },
    { color: 0xff4a0c, r: 0.32, h: 1.42, x: -0.2, z: 0.16, y: 0.68, lean: -0.18, yaw: 2.1 },
    { color: 0xff5410, r: 0.3, h: 1.62, x: 0.06, z: -0.22, y: 0.74, lean: 0.16, yaw: 3.6 },
    { color: 0xff6a14, r: 0.26, h: 1.28, x: -0.16, z: -0.12, y: 0.7, lean: -0.2, yaw: 4.8 },
    { color: 0xff8a22, r: 0.24, h: 1.48, x: 0.14, z: 0.18, y: 0.86, lean: 0.12, yaw: 1.2 },
    { color: 0xffa030, r: 0.2, h: 1.22, x: -0.1, z: 0.04, y: 0.9, lean: -0.1, yaw: 2.8 },
    { color: 0xffc04a, r: 0.16, h: 1.08, x: 0.04, z: -0.06, y: 0.98, lean: 0.08, yaw: 0.9 },
    { color: 0xffe08a, r: 0.12, h: 0.86, x: 0.0, z: 0.02, y: 1.08, lean: 0.04, yaw: 1.7 },
    { color: 0xfff4c8, r: 0.08, h: 0.62, x: 0.0, z: 0.0, y: 1.16, lean: 0.02, yaw: 0.2 },
  ];
  tongues.forEach((t) => {
    const flame = mesh(
      new THREE.ConeGeometry(t.r, t.h, 5),
      mat(t.color, { emissive: t.color, emissiveIntensity: t.color > 0xffc000 ? 2.6 : 2.15, roughness: 0.22 }),
      false,
      false,
    );
    flame.position.set(t.x * 1.15, t.y, t.z * 1.15);
    flame.scale.setScalar(1.18);
    flame.rotation.z = t.lean;
    flame.rotation.y = t.yaw;
    flame.userData.baseY = t.y;
    flame.userData.baseLean = t.lean;
    group.add(flame);
    flames.push(flame);
  });
  const light = new THREE.PointLight(0xff8a32, 42, 32, 1.45);
  light.position.set(0, 1.9, 0);
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  light.shadow.bias = -0.002;
  group.add(light);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(6.4, 32),
    new THREE.MeshBasicMaterial({
      color: 0xff9a40,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.045;
  group.add(glow);
  return { group, flames, light, glow };
}

export const CABIN_HX = 3.22;
export const CABIN_HZ = 2.78;
export const CABIN_WALL = 0.24;
export const CABIN_DOOR_HALF = 1.05;
export const CABIN_WALL_H = 4.08;
export const CABIN_CHIMNEY = { x: -1.72, z: -0.62, smokeY: 7.35 };

function roofMat(color: number, opacity = 1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.86,
    metalness: 0.04,
    flatShading: true,
    transparent: opacity < 1,
    opacity,
  });
}

function addLogWall(
  g: THREE.Group,
  wood: THREE.Material,
  axis: "x" | "z",
  along: number,
  y: number,
  fixed: number,
  skipCenter = 0,
): void {
  if (skipCenter > 0 && axis === "x") {
    const half = along / 2;
    const leftLen = half - skipCenter;
    const rightLen = half - skipCenter;
    if (leftLen > 0.2) {
      const logL = mesh(new THREE.CylinderGeometry(0.16, 0.16, leftLen, 6), wood);
      logL.rotation.z = Math.PI / 2;
      logL.position.set(-skipCenter - leftLen / 2, y, fixed);
      g.add(logL);
    }
    if (rightLen > 0.2) {
      const logR = mesh(new THREE.CylinderGeometry(0.16, 0.16, rightLen, 6), wood);
      logR.rotation.z = Math.PI / 2;
      logR.position.set(skipCenter + rightLen / 2, y, fixed);
      g.add(logR);
    }
    return;
  }
  const log = mesh(new THREE.CylinderGeometry(0.16, 0.16, along, 6), wood);
  if (axis === "x") {
    log.rotation.z = Math.PI / 2;
    log.position.set(0, y, fixed);
  } else {
    log.rotation.x = Math.PI / 2;
    log.position.set(fixed, y, 0);
  }
  g.add(log);
}

export function makeCabin(level: number): THREE.Group {
  const g = new THREE.Group();
  const lodge = level >= 2;
  const wood = mat(lodge ? 0x8a5830 : 0x744828);
  const dark = mat(0x3a2818);
  const stone = mat(lodge ? 0x6a727c : 0x5c656e);
  const floorWood = mat(0xc48a4a);
  const hx = CABIN_HX;
  const hz = CABIN_HZ;
  const wallH = CABIN_WALL_H;
  const doorHalf = CABIN_DOOR_HALF;

  const foundation = mesh(new THREE.BoxGeometry(hx * 2 + 0.42, 0.32, hz * 2 + 0.42), stone);
  foundation.position.y = 0.16;
  g.add(foundation);

  const floor = mesh(new THREE.BoxGeometry(hx * 2 - 0.28, 0.1, hz * 2 - 0.28), floorWood, false, true);
  floor.position.y = 0.34;
  g.add(floor);
  for (let i = 0; i < 9; i++) {
    const plank = mesh(new THREE.BoxGeometry(hx * 2 - 0.42, 0.04, 0.42), mat(i % 2 ? 0xb57a3c : 0xd09858), false, true);
    plank.position.set(0, 0.4, -hz + 0.42 + i * 0.58);
    g.add(plank);
  }

  const wallY = 0.32 + wallH / 2;
  const back = mesh(new THREE.BoxGeometry(hx * 2, wallH, CABIN_WALL), wood);
  back.position.set(0, wallY, -hz);
  g.add(back);
  const left = mesh(new THREE.BoxGeometry(CABIN_WALL, wallH, hz * 2), wood);
  left.position.set(-hx, wallY, 0);
  g.add(left);
  const right = mesh(new THREE.BoxGeometry(CABIN_WALL, wallH, hz * 2), wood);
  right.position.set(hx, wallY, 0);
  g.add(right);
  const frontW = hx - doorHalf;
  const frontL = mesh(new THREE.BoxGeometry(frontW, wallH, CABIN_WALL), wood);
  frontL.position.set(-(doorHalf + frontW / 2), wallY, hz);
  g.add(frontL);
  const frontR = mesh(new THREE.BoxGeometry(frontW, wallH, CABIN_WALL), wood);
  frontR.position.set(doorHalf + frontW / 2, wallY, hz);
  g.add(frontR);
  const lintel = mesh(new THREE.BoxGeometry(doorHalf * 2 + 0.18, 0.42, CABIN_WALL + 0.04), wood);
  lintel.position.set(0, 0.32 + wallH - 0.28, hz);
  g.add(lintel);

  for (let i = 0; i < 11; i++) {
    const y = 0.52 + i * 0.34;
    if (y > wallH + 0.1) break;
    addLogWall(g, wood, "x", hx * 2 + 0.18, y, hz + 0.08, y < 2.55 ? doorHalf + 0.08 : 0);
    addLogWall(g, wood, "x", hx * 2 + 0.18, y, -hz - 0.08);
    addLogWall(g, wood, "z", hz * 2 + 0.12, y, -hx - 0.08);
    addLogWall(g, wood, "z", hz * 2 + 0.12, y, hx + 0.08);
    for (const [x, z] of [
      [-hx, hz],
      [hx, hz],
      [-hx, -hz],
      [hx, -hz],
    ] as const) {
      const end = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.2, 6), mat(0xd0aa72), false, true);
      end.rotation.z = Math.PI / 2;
      end.position.set(x, y, z);
      g.add(end);
    }
  }

  const doorFrameL = mesh(new THREE.BoxGeometry(0.14, 2.55, 0.16), dark);
  doorFrameL.position.set(-doorHalf, 1.58, hz + 0.08);
  g.add(doorFrameL);
  const doorFrameR = mesh(new THREE.BoxGeometry(0.14, 2.55, 0.16), dark);
  doorFrameR.position.set(doorHalf, 1.58, hz + 0.08);
  g.add(doorFrameR);
  const doorSwing = mesh(new THREE.BoxGeometry(0.1, 2.42, 1.18), dark);
  doorSwing.position.set(-doorHalf - 0.08, 1.52, hz + 0.62);
  doorSwing.rotation.y = 1.15;
  g.add(doorSwing);

  const winMat = mat(0xffd080, { emissive: 0xffb040, emissiveIntensity: 2.6, roughness: 0.22 });
  const addWindow = (x: number, y: number, z: number, yaw: number): void => {
    const frame = mesh(new THREE.BoxGeometry(0.78, 0.78, 0.08), dark, false, false);
    frame.position.set(x, y, z);
    frame.rotation.y = yaw;
    g.add(frame);
    const w = mesh(new THREE.BoxGeometry(0.58, 0.58, 0.06), winMat, false, false);
    w.position.set(x + Math.sin(yaw) * 0.04, y, z + Math.cos(yaw) * 0.04);
    w.rotation.y = yaw;
    g.add(w);
  };
  addWindow(-1.72, 2.15, hz + 0.1, 0);
  addWindow(1.72, 2.15, hz + 0.1, 0);
  addWindow(-hx - 0.1, 2.15, 0.2, Math.PI / 2);
  addWindow(hx + 0.1, 2.15, -0.35, -Math.PI / 2);

  const hearth = mesh(new THREE.BoxGeometry(1.35, 1.15, 0.72), stone);
  hearth.position.set(-1.55, 0.92, -hz + 0.52);
  g.add(hearth);
  const fireBox = mesh(
    new THREE.BoxGeometry(0.72, 0.42, 0.28),
    mat(0xff6a22, { emissive: 0xff4a10, emissiveIntensity: 2.2, roughness: 0.3 }),
    false,
    false,
  );
  fireBox.position.set(-1.55, 0.72, -hz + 0.82);
  g.add(fireBox);
  const bed = mesh(new THREE.BoxGeometry(1.85, 0.22, 0.92), mat(0x6a4a32));
  bed.position.set(1.55, 0.5, -1.55);
  g.add(bed);
  const bedroll = mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.55, 8), mat(0x8a6a48));
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(1.55, 0.68, -1.55);
  g.add(bedroll);
  const pillow = mesh(new THREE.BoxGeometry(0.42, 0.16, 0.55), mat(0xd8c4a0), false, true);
  pillow.position.set(2.18, 0.7, -1.55);
  g.add(pillow);

  const roof = new THREE.Group();
  roof.name = "cabinRoof";
  const pitch = 0.58;
  const halfSpan = hz + 0.62;
  const slopeLen = halfSpan / Math.cos(pitch);
  const eaveY = 0.32 + wallH + 0.08;
  const ridgeY = eaveY + halfSpan * Math.tan(pitch);
  const midY = (eaveY + ridgeY) / 2;
  const midZ = halfSpan / 2;
  const roofDark = roofMat(0x2c3844);
  const snowMat = roofMat(0xf7fbfe);
  const ridgeMat = roofMat(0xf4f9fc);
  const gableMat = roofMat(level > 1 ? 0x8a5830 : 0x744828);
  const chimMat = roofMat(0x5c656e);
  const capMat = roofMat(0x4a525a);

  const roofBack = mesh(new THREE.BoxGeometry(hx * 2 + 1.2, 0.2, slopeLen), roofDark);
  roofBack.position.set(0, midY, -midZ);
  roofBack.rotation.x = -pitch;
  roof.add(roofBack);
  const roofFront = mesh(new THREE.BoxGeometry(hx * 2 + 1.2, 0.2, slopeLen), roofDark);
  roofFront.position.set(0, midY, midZ);
  roofFront.rotation.x = pitch;
  roof.add(roofFront);
  const snowLift = 0.16;
  const snowBack = mesh(new THREE.BoxGeometry(hx * 2 + 1.34, 0.14, slopeLen - 0.18), snowMat, false, true);
  snowBack.position.set(0, midY + snowLift, -midZ);
  snowBack.rotation.x = -pitch;
  roof.add(snowBack);
  const snowFront = mesh(new THREE.BoxGeometry(hx * 2 + 1.34, 0.14, slopeLen - 0.18), snowMat, false, true);
  snowFront.position.set(0, midY + snowLift, midZ);
  snowFront.rotation.x = pitch;
  roof.add(snowFront);
  const ridge = mesh(new THREE.BoxGeometry(hx * 2 + 1.4, 0.2, 0.42), ridgeMat, false, true);
  ridge.position.set(0, ridgeY + 0.04, 0);
  roof.add(ridge);

  const gableH = ridgeY - (0.32 + wallH) + 0.08;
  const gableFront = mesh(new THREE.ConeGeometry(hx * 0.98, gableH, 4), gableMat);
  gableFront.rotation.y = Math.PI / 4;
  gableFront.position.set(0, 0.32 + wallH + gableH / 2, hz - 0.02);
  gableFront.scale.set(1.12, 1, 0.14);
  roof.add(gableFront);
  const gableBack = mesh(new THREE.ConeGeometry(hx * 0.98, gableH, 4), gableMat);
  gableBack.rotation.y = Math.PI / 4;
  gableBack.position.set(0, 0.32 + wallH + gableH / 2, -hz + 0.02);
  gableBack.scale.set(1.12, 1, 0.14);
  roof.add(gableBack);

  const chimW = lodge ? 0.92 : 0.68;
  const chimH = lodge ? 2.85 : 2.35;
  const lodgeChim = lodge ? roofMat(0x6e7882) : chimMat;
  const chimney = mesh(new THREE.BoxGeometry(chimW, chimH, chimW), lodgeChim);
  chimney.position.set(CABIN_CHIMNEY.x, ridgeY + (lodge ? 0.55 : 0.35), CABIN_CHIMNEY.z);
  roof.add(chimney);
  const cap = mesh(new THREE.BoxGeometry(chimW + 0.18, 0.16, chimW + 0.18), capMat);
  cap.position.set(CABIN_CHIMNEY.x, ridgeY + (lodge ? 2.02 : 1.58), CABIN_CHIMNEY.z);
  roof.add(cap);
  g.add(roof);
  g.userData.roof = roof;
  g.userData.roofMats = [roofDark, snowMat, ridgeMat, gableMat, chimMat, capMat, lodgeChim];

  if (lodge) {
    const skirt = mesh(new THREE.BoxGeometry(hx * 2 + 0.18, 0.72, hz * 2 + 0.18), stone);
    skirt.position.y = 0.52;
    g.add(skirt);
    const chimBase = mesh(new THREE.BoxGeometry(1.15, 1.55, 0.95), stone);
    chimBase.position.set(-1.55, 1.12, -hz + 0.42);
    g.add(chimBase);
  }

  const cabinLight = new THREE.PointLight(0xffc078, 11 + level * 1.8, 20, 1.35);
  cabinLight.position.set(0, 2.8, 0.15);
  g.add(cabinLight);
  const hearthLight = new THREE.PointLight(0xff8a40, (lodge ? 8.4 : 5.2) + level * 0.8, lodge ? 16 : 12, 1.5);
  hearthLight.position.set(-1.55, 1.35, -hz + 0.9);
  g.add(hearthLight);
  const porchLight = new THREE.PointLight(0xffb060, 3.2 + level, 12, 1.5);
  porchLight.position.set(0, 2.1, hz + 0.8);
  g.add(porchLight);

  if (level > 1) {
    const porch = mesh(new THREE.BoxGeometry(hx * 2 - 0.2, 0.12, 1.55), mat(0x6a4428));
    porch.position.set(0, 0.26, hz + 0.95);
    g.add(porch);
    const step = mesh(new THREE.BoxGeometry(1.35, 0.1, 0.46), mat(0x5a3c24));
    step.position.set(0, 0.12, hz + 1.85);
    g.add(step);
  }
  return g;
}

export function makeFloorTile(): THREE.Group {
  const g = new THREE.Group();
  const plank = mat(0xe0a45a);
  const mid = mat(0xc47a3c);
  const dark = mat(0xa86430);
  const frame = mat(0x6a3e1c);
  const base = mesh(new THREE.BoxGeometry(2.08, 0.12, 2.08), frame);
  base.position.y = 0.08;
  g.add(base);
  for (let i = 0; i < 6; i++) {
    const p = mesh(new THREE.BoxGeometry(1.88, 0.12, 0.28), i % 3 === 0 ? plank : i % 2 ? mid : dark);
    p.position.set(0, 0.2, -0.74 + i * 0.3);
    g.add(p);
  }
  const borderN = mesh(new THREE.BoxGeometry(2.16, 0.16, 0.16), frame);
  borderN.position.set(0, 0.18, 1.0);
  g.add(borderN);
  const borderS = mesh(new THREE.BoxGeometry(2.16, 0.16, 0.16), frame);
  borderS.position.set(0, 0.18, -1.0);
  g.add(borderS);
  const sideL = mesh(new THREE.BoxGeometry(0.16, 0.16, 2.16), frame);
  sideL.position.set(-1.0, 0.18, 0);
  g.add(sideL);
  const sideR = mesh(new THREE.BoxGeometry(0.16, 0.16, 2.16), frame);
  sideR.position.set(1.0, 0.18, 0);
  g.add(sideR);
  return g;
}

export function makePalisade(reinforced: boolean): THREE.Group {
  const g = new THREE.Group();
  const wood = mat(reinforced ? 0x6e4826 : 0x825830);
  for (let i = 0; i < 7; i++) {
    const h = 1.95 + (i % 2) * 0.22;
    const post = mesh(new THREE.CylinderGeometry(0.12, 0.16, h, 5), wood);
    post.position.set((i - 3) * 0.34, h / 2, 0);
    g.add(post);
    const tip = mesh(new THREE.ConeGeometry(0.15, 0.38, 5), wood);
    tip.position.set((i - 3) * 0.34, h + 0.16, 0);
    g.add(tip);
  }
  const rail = mesh(new THREE.BoxGeometry(2.3, 0.1, 0.1), wood);
  rail.position.set(0, 0.96, 0.12);
  g.add(rail);
  if (reinforced) {
    const rail2 = mesh(new THREE.BoxGeometry(2.3, 0.1, 0.1), wood);
    rail2.position.set(0, 1.4, 0.12);
    g.add(rail2);
  }
  return g;
}

export function makeGate(): THREE.Group {
  const g = new THREE.Group();
  const wood = mat(0x6a4424);
  const postL = mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.15, 5), wood);
  postL.position.set(-0.95, 1.08, 0);
  g.add(postL);
  const postR = mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.15, 5), wood);
  postR.position.set(0.95, 1.08, 0);
  g.add(postR);
  const bar = mesh(new THREE.BoxGeometry(1.9, 0.12, 0.1), wood);
  bar.position.set(0, 1.28, 0.06);
  g.add(bar);
  const bar2 = mesh(new THREE.BoxGeometry(1.9, 0.12, 0.1), wood);
  bar2.position.set(0, 0.6, 0.06);
  g.add(bar2);
  const brace = mesh(new THREE.BoxGeometry(1.8, 0.08, 0.08), wood);
  brace.position.set(0, 0.94, 0.08);
  brace.rotation.z = 0.55;
  g.add(brace);
  return g;
}

export function makeTrap(armed: boolean, heavy = false): THREE.Group {
  const g = new THREE.Group();
  const steel = mat(heavy ? 0x7a848e : 0x9aa2ac, { metalness: 0.58, roughness: 0.32 });
  const scale = heavy ? 1.28 : 1;
  const ring = mesh(new THREE.TorusGeometry(0.48 * scale, 0.055 * scale, 6, 14), steel);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tooth = mesh(new THREE.ConeGeometry(0.05 * scale, 0.26 * scale, 4), steel);
    tooth.position.set(Math.cos(a) * 0.36 * scale, armed ? 0.2 * scale : 0.08, Math.sin(a) * 0.36 * scale);
    tooth.rotation.z = armed ? Math.cos(a) * 0.9 : Math.PI / 2;
    tooth.rotation.x = armed ? Math.sin(a) * 0.9 : 0;
    g.add(tooth);
  }
  return g;
}

export function makeLantern(): { group: THREE.Group; light: THREE.PointLight } {
  const group = new THREE.Group();
  const post = mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.45, 6), mat(0x5a3c24));
  post.position.y = 1.22;
  group.add(post);
  const arm = mesh(new THREE.BoxGeometry(0.68, 0.08, 0.08), mat(0x5a3c24));
  arm.position.set(0.28, 2.36, 0);
  group.add(arm);
  const hook = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 5), mat(0x8a929c, { metalness: 0.4 }));
  hook.position.set(0.54, 2.22, 0);
  group.add(hook);
  const lamp = mesh(
    new THREE.BoxGeometry(0.34, 0.46, 0.34),
    mat(0xffc56a, { emissive: 0xffb040, emissiveIntensity: 1.85, roughness: 0.3 }),
    false,
    false,
  );
  lamp.position.set(0.54, 1.96, 0);
  group.add(lamp);
  const cap = mesh(new THREE.ConeGeometry(0.24, 0.16, 4), mat(0x3a2818), false, false);
  cap.position.set(0.54, 2.24, 0);
  group.add(cap);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(3.8, 22),
    new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.16, depthWrite: false }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.05;
  group.add(glow);
  const light = new THREE.PointLight(0xffb060, 5.6, 16, 1.5);
  light.position.set(0.54, 2.02, 0);
  group.add(light);
  return { group, light };
}

export function makeLogPile(): THREE.Group {
  const g = new THREE.Group();
  for (let row = 0; row < 3; row++) {
    const count = row === 2 ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const log = mesh(new THREE.CylinderGeometry(0.13, 0.15, 1.5, 6), mat(row === 1 ? 0x5a3a22 : 0x6e4828));
      log.rotation.z = Math.PI / 2;
      log.position.set((i - (count - 1) / 2) * 0.28, 0.15 + row * 0.26, 0);
      g.add(log);
      const end = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.045, 6), mat(0xd0aa72), false, true);
      end.rotation.z = Math.PI / 2;
      end.position.set((i - (count - 1) / 2) * 0.28, 0.15 + row * 0.26, 0.76);
      g.add(end);
    }
  }
  return g;
}

export function makeWorkbench(): THREE.Group {
  const g = new THREE.Group();
  const top = mesh(new THREE.BoxGeometry(1.9, 0.12, 0.95), mat(0x7a4e2c));
  top.position.y = 0.94;
  g.add(top);
  for (const x of [-0.76, 0.76]) {
    for (const z of [-0.34, 0.34]) {
      const leg = mesh(new THREE.BoxGeometry(0.12, 0.94, 0.12), mat(0x4a301c));
      leg.position.set(x, 0.47, z);
      g.add(leg);
    }
  }
  const tool = mesh(new THREE.BoxGeometry(0.34, 0.06, 0.12), mat(0x9aa2ac, { metalness: 0.45 }));
  tool.position.set(0.34, 1.04, 0.1);
  g.add(tool);
  const block = mesh(new THREE.BoxGeometry(0.3, 0.16, 0.22), mat(0x5a3c24));
  block.position.set(-0.42, 1.08, -0.1);
  g.add(block);
  const hide = mesh(new THREE.BoxGeometry(0.4, 0.04, 0.28), mat(0x8a6a48));
  hide.position.set(0.1, 1.02, -0.22);
  g.add(hide);
  return g;
}

export function makeDryingRack(): THREE.Group {
  const g = new THREE.Group();
  const postL = mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.05, 5), mat(0x5a3c24));
  postL.position.set(-0.95, 1.02, 0);
  g.add(postL);
  const postR = mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.05, 5), mat(0x5a3c24));
  postR.position.set(0.95, 1.02, 0);
  g.add(postR);
  const bar = mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.0, 5), mat(0x5a3c24));
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.92;
  g.add(bar);
  for (let i = 0; i < 3; i++) {
    const pelt = mesh(new THREE.BoxGeometry(0.44, 0.68, 0.05), mat(i === 1 ? 0x9a7854 : 0x8a6a48));
    pelt.position.set(-0.52 + i * 0.52, 1.5, 0);
    g.add(pelt);
  }
  return g;
}

export function makeSled(): THREE.Group {
  const g = new THREE.Group();
  const bed = mesh(new THREE.BoxGeometry(2.05, 0.12, 1.12), mat(0x5a3c24));
  bed.position.y = 0.32;
  g.add(bed);
  const runnerL = mesh(new THREE.BoxGeometry(2.25, 0.08, 0.08), mat(0x4a301c));
  runnerL.position.set(0, 0.08, 0.46);
  g.add(runnerL);
  const runnerR = mesh(new THREE.BoxGeometry(2.25, 0.08, 0.08), mat(0x4a301c));
  runnerR.position.set(0, 0.08, -0.46);
  g.add(runnerR);
  const crate = mesh(new THREE.BoxGeometry(0.66, 0.44, 0.54), mat(0x7a5430));
  crate.position.set(-0.32, 0.58, 0);
  g.add(crate);
  const crate2 = mesh(new THREE.BoxGeometry(0.5, 0.36, 0.44), mat(0x6a727c));
  crate2.position.set(0.46, 0.54, 0.1);
  g.add(crate2);
  return g;
}

export function makePlayer(): {
  group: THREE.Group;
  axe: THREE.Group;
  bow: THREE.Group;
  spear: THREE.Group;
  torch: THREE.Group;
  torchLight: THREE.PointLight;
  cloak: THREE.Mesh;
  legL: THREE.Group;
  legR: THREE.Group;
} {
  const group = new THREE.Group();
  const parka = mat(0x7a4c2e);
  const parkaDark = mat(0x5a3822);
  const furTrim = mat(0xead6b6);
  const hoodMat = mat(0x8d6240);
  const pants = mat(0x2a3642);
  const skin = mat(0xd8b892);
  const bootMat = mat(0x241c16);

  const makeLeg = (x: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.78, 0);
    const thigh = mesh(new THREE.BoxGeometry(0.18, 0.36, 0.2), pants);
    thigh.position.y = -0.18;
    leg.add(thigh);
    const shin = mesh(new THREE.BoxGeometry(0.16, 0.3, 0.18), pants);
    shin.position.y = -0.5;
    leg.add(shin);
    const boot = mesh(new THREE.BoxGeometry(0.2, 0.14, 0.3), bootMat);
    boot.position.set(0, -0.7, 0.05);
    leg.add(boot);
    return leg;
  };
  const legL = makeLeg(-0.13);
  const legR = makeLeg(0.13);
  group.add(legL);
  group.add(legR);

  const hips = mesh(new THREE.BoxGeometry(0.42, 0.16, 0.28), pants);
  hips.position.y = 0.8;
  group.add(hips);
  const torso = mesh(new THREE.BoxGeometry(0.54, 0.58, 0.36), parka);
  torso.position.y = 1.16;
  group.add(torso);
  const hem = mesh(new THREE.BoxGeometry(0.5, 0.16, 0.34), parkaDark);
  hem.position.y = 0.9;
  group.add(hem);
  const collar = mesh(new THREE.TorusGeometry(0.2, 0.075, 6, 10), furTrim);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.44;
  group.add(collar);
  const furL = mesh(new THREE.IcosahedronGeometry(0.13, 0), furTrim);
  furL.position.set(-0.3, 1.4, 0.02);
  furL.scale.set(1.15, 0.72, 0.95);
  group.add(furL);
  const furR = mesh(new THREE.IcosahedronGeometry(0.13, 0), furTrim);
  furR.position.set(0.3, 1.4, 0.02);
  furR.scale.set(1.15, 0.72, 0.95);
  group.add(furR);
  const cloak = mesh(new THREE.BoxGeometry(0.78, 0.86, 0.5), mat(0xc4a078));
  cloak.position.y = 1.12;
  cloak.visible = false;
  group.add(cloak);

  const head = mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), skin);
  head.position.set(0, 1.58, 0.05);
  group.add(head);
  const hood = mesh(new THREE.IcosahedronGeometry(0.24, 0), hoodMat);
  hood.position.set(0, 1.66, -0.02);
  hood.scale.set(1.08, 1.02, 1.06);
  group.add(hood);
  const hoodPeak = mesh(new THREE.ConeGeometry(0.1, 0.16, 5), mat(0xa87850));
  hoodPeak.position.set(0, 1.9, -0.04);
  group.add(hoodPeak);
  const hoodRim = mesh(new THREE.TorusGeometry(0.15, 0.045, 5, 8), furTrim);
  hoodRim.position.set(0, 1.56, 0.12);
  hoodRim.rotation.x = 0.9;
  group.add(hoodRim);
  const face = mesh(new THREE.BoxGeometry(0.14, 0.12, 0.06), skin);
  face.position.set(0, 1.56, 0.16);
  group.add(face);
  const hoodBack = mesh(new THREE.IcosahedronGeometry(0.14, 0), mat(0x6e4a30));
  hoodBack.position.set(0, 1.58, -0.2);
  hoodBack.scale.set(1.15, 0.9, 0.8);
  group.add(hoodBack);

  const pack = mesh(new THREE.BoxGeometry(0.3, 0.36, 0.16), mat(0x5a4636));
  pack.position.set(0, 1.16, -0.28);
  group.add(pack);
  const bedroll = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.32, 6), mat(0x6a5844));
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.36, -0.3);
  group.add(bedroll);

  const armL = mesh(new THREE.BoxGeometry(0.15, 0.5, 0.16), parka);
  armL.position.set(-0.36, 1.12, 0.02);
  group.add(armL);
  const armR = mesh(new THREE.BoxGeometry(0.15, 0.5, 0.16), parka);
  armR.position.set(0.36, 1.12, 0.08);
  group.add(armR);
  const hand = mesh(new THREE.BoxGeometry(0.11, 0.1, 0.11), skin);
  hand.position.set(0.38, 0.84, 0.16);
  group.add(hand);

  const axe = new THREE.Group();
  const haft = mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.92, 5), mat(0x6a4428));
  haft.position.y = 0.28;
  axe.add(haft);
  const headAxe = mesh(new THREE.BoxGeometry(0.34, 0.2, 0.08), mat(0xc8d0d8, { metalness: 0.52, roughness: 0.28 }));
  headAxe.position.set(0.12, 0.68, 0);
  axe.add(headAxe);
  const bit = mesh(new THREE.BoxGeometry(0.1, 0.24, 0.06), mat(0xeef4f8, { metalness: 0.58, roughness: 0.22 }));
  bit.position.set(0.3, 0.68, 0);
  axe.add(bit);
  axe.position.set(0.42, 0.62, 0.22);
  axe.rotation.z = -0.32;
  group.add(axe);

  const bow = new THREE.Group();
  const limb = mesh(new THREE.TorusGeometry(0.32, 0.026, 5, 12, Math.PI), mat(0x6a4428));
  limb.rotation.z = Math.PI / 2;
  bow.add(limb);
  const string = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.62, 4), mat(0xd8c8a8), false, false);
  string.position.x = 0.02;
  bow.add(string);
  bow.position.set(0.4, 1.08, 0.12);
  bow.visible = false;
  group.add(bow);

  const spear = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.35, 5), mat(0x5a3c24));
  shaft.position.y = 0.42;
  spear.add(shaft);
  const tip = mesh(new THREE.ConeGeometry(0.055, 0.28, 5), mat(0xd0d8e0, { metalness: 0.55, roughness: 0.24 }));
  tip.position.y = 1.18;
  spear.add(tip);
  spear.position.set(0.42, 0.55, 0.2);
  spear.rotation.z = -0.18;
  spear.visible = false;
  group.add(spear);

  const torch = new THREE.Group();
  const stick = mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.54, 5), mat(0x5a3c24));
  stick.position.y = 0.14;
  torch.add(stick);
  const fire = mesh(
    new THREE.ConeGeometry(0.1, 0.28, 5),
    mat(0xff9a32, { emissive: 0xff7a22, emissiveIntensity: 1.8 }),
    false,
    false,
  );
  fire.position.y = 0.46;
  torch.add(fire);
  const torchLight = new THREE.PointLight(0xff9a40, 3.2, 13, 1.6);
  torchLight.position.y = 0.5;
  torch.add(torchLight);
  torch.position.set(0.4, 0.9, 0.16);
  torch.visible = false;
  group.add(torch);

  return { group, axe, bow, spear, torch, torchLight, cloak, legL, legR };
}

export function makeDeer(): THREE.Group {
  const g = new THREE.Group();
  const hide = mat(0xa87440);
  const body = mesh(new THREE.BoxGeometry(0.56, 0.48, 1.22), hide);
  body.position.y = 0.88;
  g.add(body);
  const chest = mesh(new THREE.BoxGeometry(0.5, 0.4, 0.36), mat(0xb88850));
  chest.position.set(0, 0.86, 0.42);
  g.add(chest);
  const neck = mesh(new THREE.BoxGeometry(0.24, 0.5, 0.24), hide);
  neck.position.set(0, 1.16, 0.54);
  neck.rotation.x = -0.42;
  g.add(neck);
  const head = mesh(new THREE.BoxGeometry(0.26, 0.24, 0.42), hide);
  head.position.set(0, 1.38, 0.8);
  g.add(head);
  const snout = mesh(new THREE.BoxGeometry(0.16, 0.14, 0.18), mat(0x6a4a2c));
  snout.position.set(0, 1.3, 1.04);
  g.add(snout);
  const tail = mesh(new THREE.BoxGeometry(0.12, 0.16, 0.2), mat(0xf4eee4));
  tail.position.set(0, 0.98, -0.68);
  g.add(tail);
  const antlerMat = mat(0xd0bc98);
  const antlerL = mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.68, 4), antlerMat);
  antlerL.position.set(-0.14, 1.72, 0.68);
  antlerL.rotation.z = 0.48;
  g.add(antlerL);
  const antlerR = mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.68, 4), antlerMat);
  antlerR.position.set(0.14, 1.72, 0.68);
  antlerR.rotation.z = -0.48;
  g.add(antlerR);
  const tineL = mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.32, 4), antlerMat);
  tineL.position.set(-0.32, 1.88, 0.62);
  tineL.rotation.z = 1.15;
  g.add(tineL);
  const tineR = mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.32, 4), antlerMat);
  tineR.position.set(0.32, 1.88, 0.62);
  tineR.rotation.z = -1.15;
  g.add(tineR);
  const tineL2 = mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.22, 4), antlerMat);
  tineL2.position.set(-0.22, 1.92, 0.78);
  tineL2.rotation.x = 0.6;
  g.add(tineL2);
  const tineR2 = mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.22, 4), antlerMat);
  tineR2.position.set(0.22, 1.92, 0.78);
  tineR2.rotation.x = 0.6;
  g.add(tineR2);
  for (const [x, z] of [
    [-0.18, 0.38],
    [0.18, 0.38],
    [-0.18, -0.38],
    [0.18, -0.38],
  ] as const) {
    const leg = mesh(new THREE.BoxGeometry(0.11, 0.62, 0.11), hide);
    leg.position.set(x, 0.32, z);
    g.add(leg);
  }
  return g;
}

export function makeWolf(): THREE.Group {
  const g = new THREE.Group();
  const fur = mat(0x161c26);
  const body = mesh(new THREE.BoxGeometry(0.56, 0.44, 1.22), fur);
  body.position.y = 0.58;
  g.add(body);
  const ruff = mesh(new THREE.BoxGeometry(0.6, 0.3, 0.36), mat(0x2c343e));
  ruff.position.set(0, 0.72, 0.36);
  g.add(ruff);
  const head = mesh(new THREE.BoxGeometry(0.34, 0.3, 0.46), fur);
  head.position.set(0, 0.7, 0.7);
  g.add(head);
  const snout = mesh(new THREE.BoxGeometry(0.18, 0.15, 0.28), mat(0x2a3138));
  snout.position.set(0, 0.6, 0.98);
  g.add(snout);
  const earL = mesh(new THREE.ConeGeometry(0.1, 0.26, 4), fur);
  earL.position.set(-0.11, 0.94, 0.6);
  g.add(earL);
  const earR = mesh(new THREE.ConeGeometry(0.1, 0.26, 4), fur);
  earR.position.set(0.11, 0.94, 0.6);
  g.add(earR);
  const tail = mesh(new THREE.BoxGeometry(0.13, 0.13, 0.52), fur);
  tail.position.set(0, 0.62, -0.76);
  tail.rotation.x = 0.42;
  g.add(tail);
  for (const [x, z] of [
    [-0.16, 0.36],
    [0.16, 0.36],
    [-0.16, -0.36],
    [0.16, -0.36],
  ] as const) {
    const leg = mesh(new THREE.BoxGeometry(0.11, 0.4, 0.11), fur);
    leg.position.set(x, 0.2, z);
    g.add(leg);
  }
  const eye = mat(0xffe08a, { emissive: 0xffc044, emissiveIntensity: 2.8 });
  const e1 = mesh(new THREE.BoxGeometry(0.07, 0.07, 0.03), eye, false, false);
  e1.position.set(-0.09, 0.74, 0.94);
  g.add(e1);
  const e2 = mesh(new THREE.BoxGeometry(0.07, 0.07, 0.03), eye, false, false);
  e2.position.set(0.09, 0.74, 0.94);
  g.add(e2);
  return g;
}

export function makeBear(): THREE.Group {
  const g = new THREE.Group();
  const fur = mat(0x5a3a22);
  const body = mesh(new THREE.BoxGeometry(1.9, 1.32, 2.7), fur);
  body.position.y = 1.38;
  g.add(body);
  const hump = mesh(new THREE.BoxGeometry(1.46, 0.7, 1.12), fur);
  hump.position.set(0, 2.12, 0.22);
  g.add(hump);
  const head = mesh(new THREE.BoxGeometry(0.88, 0.68, 0.82), fur);
  head.position.set(0, 1.7, 1.58);
  g.add(head);
  const snout = mesh(new THREE.BoxGeometry(0.42, 0.3, 0.42), mat(0x3e2818));
  snout.position.set(0, 1.5, 2.04);
  g.add(snout);
  const earL = mesh(new THREE.SphereGeometry(0.18, 5, 4), fur);
  earL.position.set(-0.34, 2.1, 1.38);
  g.add(earL);
  const earR = mesh(new THREE.SphereGeometry(0.18, 5, 4), fur);
  earR.position.set(0.34, 2.1, 1.38);
  g.add(earR);
  const eye = mat(0x1a120c, { emissive: 0x4a2810, emissiveIntensity: 0.55 });
  const e1 = mesh(new THREE.BoxGeometry(0.09, 0.09, 0.04), eye, false, false);
  e1.position.set(-0.2, 1.78, 2.0);
  g.add(e1);
  const e2 = mesh(new THREE.BoxGeometry(0.09, 0.09, 0.04), eye, false, false);
  e2.position.set(0.2, 1.78, 2.0);
  g.add(e2);
  for (const [x, z] of [
    [-0.6, 0.8],
    [0.6, 0.8],
    [-0.6, -0.8],
    [0.6, -0.8],
  ] as const) {
    const leg = mesh(new THREE.BoxGeometry(0.42, 0.82, 0.42), fur);
    leg.position.set(x, 0.42, z);
    g.add(leg);
    const claw = mesh(new THREE.BoxGeometry(0.36, 0.1, 0.18), mat(0x2a1c12));
    claw.position.set(x, 0.08, z + 0.22);
    g.add(claw);
  }
  return g;
}

export function makePickup(kind: "wood" | "pelt" | "meat" | "iron" | "stone" | "flint" | "hardwood" | "jerky" | "trophy"): THREE.Group {
  const g = new THREE.Group();
  if (kind === "wood" || kind === "hardwood") {
    for (let i = 0; i < 3; i++) {
      const log = mesh(
        new THREE.CylinderGeometry(0.11, 0.13, 0.95, 6),
        mat(kind === "hardwood" ? (i === 1 ? 0x3e2818 : 0x4a301c) : i === 1 ? 0x5a3a22 : 0x6e4828),
      );
      log.rotation.z = Math.PI / 2;
      log.position.set((i - 1) * 0.18, 0.14 + (i === 1 ? 0.2 : 0), 0);
      g.add(log);
    }
  } else if (kind === "pelt" || kind === "trophy") {
    const p = mesh(new THREE.BoxGeometry(kind === "trophy" ? 0.62 : 0.46, 0.06, kind === "trophy" ? 0.5 : 0.36), mat(kind === "trophy" ? 0x6a4428 : 0x8a6a48));
    p.position.y = 0.06;
    g.add(p);
  } else if (kind === "meat" || kind === "jerky") {
    const m = mesh(new THREE.BoxGeometry(0.32, 0.13, 0.24), mat(kind === "jerky" ? 0x8a4a28 : 0x8a3030));
    m.position.y = 0.08;
    g.add(m);
  } else if (kind === "stone" || kind === "flint") {
    const s = mesh(new THREE.IcosahedronGeometry(0.2, 0), mat(kind === "flint" ? 0x4a5560 : 0x6d7e8c));
    s.position.y = 0.18;
    g.add(s);
  } else {
    const i = mesh(new THREE.IcosahedronGeometry(0.16, 0), mat(0x8a929c, { metalness: 0.5, roughness: 0.4 }));
    i.position.y = 0.16;
    g.add(i);
  }
  return g;
}

export function makeArrow(): THREE.Mesh {
  const arrow = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5), mat(0xc4b090), false, false);
  arrow.rotation.x = Math.PI / 2;
  return arrow;
}

export function makeChoppedLog(): THREE.Mesh {
  const log = mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.1, 6), mat(0x6a4428));
  log.rotation.z = Math.PI / 2;
  log.position.y = 0.12;
  return log;
}

export function makeTreeHighlight(): THREE.Mesh {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.2, 1.58, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.1;
  const marker = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.44, 5),
    new THREE.MeshBasicMaterial({ color: 0xffd27a }),
  );
  marker.position.y = 7.4;
  marker.rotation.x = Math.PI;
  ring.add(marker);
  return ring;
}

export function makeChip(): THREE.Mesh {
  return mesh(new THREE.BoxGeometry(0.1, 0.05, 0.14), mat(0xd0aa72), false, false);
}

export function makeSmokePuff(): THREE.Mesh {
  return mesh(
    new THREE.IcosahedronGeometry(0.2, 0),
    mat(0xd0d8e0, { transparent: true, opacity: 0.48 }).clone(),
    false,
    false,
  );
}

export function makeChest(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(1.15, 0.62, 0.78), mat(0x6a4428));
  body.position.y = 0.36;
  g.add(body);
  const lid = mesh(new THREE.BoxGeometry(1.18, 0.16, 0.82), mat(0x7a5430));
  lid.position.y = 0.74;
  g.add(lid);
  const band = mesh(new THREE.BoxGeometry(1.2, 0.08, 0.84), mat(0x8a929c, { metalness: 0.45, roughness: 0.35 }));
  band.position.y = 0.5;
  g.add(band);
  const lock = mesh(new THREE.BoxGeometry(0.14, 0.16, 0.08), mat(0xc4a060, { metalness: 0.4 }));
  lock.position.set(0, 0.52, 0.42);
  g.add(lock);
  return g;
}

export function makeForge(): THREE.Group {
  const g = new THREE.Group();
  const base = mesh(new THREE.BoxGeometry(1.55, 0.72, 1.15), mat(0x5c656e));
  base.position.y = 0.36;
  g.add(base);
  const pit = mesh(
    new THREE.BoxGeometry(0.72, 0.22, 0.52),
    mat(0xff6a22, { emissive: 0xff4a10, emissiveIntensity: 1.8, roughness: 0.3 }),
    false,
    false,
  );
  pit.position.set(0, 0.78, 0.08);
  g.add(pit);
  const anvil = mesh(new THREE.BoxGeometry(0.62, 0.22, 0.28), mat(0x8a929c, { metalness: 0.55, roughness: 0.3 }));
  anvil.position.set(0.72, 0.84, -0.28);
  g.add(anvil);
  const stack = mesh(new THREE.BoxGeometry(0.38, 1.15, 0.38), mat(0x4a525a));
  stack.position.set(-0.48, 1.22, -0.28);
  g.add(stack);
  const light = new THREE.PointLight(0xff7a30, 4.2, 10, 1.5);
  light.position.set(0, 1.1, 0.1);
  g.add(light);
  return g;
}

export function makeMeatRack(): THREE.Group {
  const g = new THREE.Group();
  const postL = mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.05, 5), mat(0x5a3c24));
  postL.position.set(-0.95, 1.02, 0);
  g.add(postL);
  const postR = mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.05, 5), mat(0x5a3c24));
  postR.position.set(0.95, 1.02, 0);
  g.add(postR);
  const bar = mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.0, 5), mat(0x5a3c24));
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.92;
  g.add(bar);
  for (let i = 0; i < 4; i++) {
    const strip = mesh(new THREE.BoxGeometry(0.16, 0.72, 0.06), mat(i % 2 ? 0x8a4a28 : 0x7a3a22));
    strip.position.set(-0.6 + i * 0.4, 1.48, 0);
    g.add(strip);
  }
  return g;
}

export function makeFishingHole(): THREE.Group {
  const g = new THREE.Group();
  const hole = mesh(new THREE.CircleGeometry(2.05, 20), mat(0x0a2233, { roughness: 0.14, metalness: 0.32 }), false, true);
  hole.rotation.x = -Math.PI / 2;
  hole.position.y = 0.07;
  g.add(hole);
  const rim = mesh(new THREE.TorusGeometry(2.08, 0.16, 6, 22), mat(0xf2fbff), false, true);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.1;
  g.add(rim);
  const pole = mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.6, 5), mat(0x6a4428));
  pole.position.set(2.35, 1.3, 0.2);
  g.add(pole);
  const flag = mesh(new THREE.BoxGeometry(0.7, 0.38, 0.06), mat(0xff5a28, { emissive: 0xa02810, emissiveIntensity: 0.55 }), false, false);
  flag.position.set(2.72, 2.35, 0.2);
  g.add(flag);
  const rod = mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.2, 5), mat(0x6a4428));
  rod.position.set(-1.7, 0.7, 0.9);
  rod.rotation.z = -0.7;
  g.add(rod);
  return g;
}

export function makeHoofprint(): THREE.Mesh {
  const print = mesh(
    new THREE.CircleGeometry(0.16, 7),
    mat(0x8aa0b4, { transparent: true, opacity: 0.55 }).clone(),
    false,
    false,
  );
  print.rotation.x = -Math.PI / 2;
  print.position.y = 0.04;
  return print;
}

export function makeChargeRing(): THREE.Mesh {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 0.92, 28),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  return ring;
}

export function makeElk(): THREE.Group {
  const g = makeDeer();
  g.scale.setScalar(1.32);
  return g;
}

export function makeRidgeMarker(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const rock = makeRock(1.4 + (i % 3) * 0.35, i % 2 ? "iron" : "flint");
    rock.position.set((i - 2) * 2.1, 0, (i % 2) * 1.4);
    g.add(rock);
  }
  return g;
}
