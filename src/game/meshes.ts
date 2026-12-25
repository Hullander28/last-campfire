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

export function makeGround(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(140, 140, 56, 56);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cSnow = new THREE.Color(0xdce8f1);
  const cShade = new THREE.Color(0xb4c6d6);
  const cIce = new THREE.Color(0x8fb4c8);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 0.17) * Math.cos(z * 0.13) * 0.18 +
      Math.sin(x * 0.41 + z * 0.27) * 0.08;
    const lake = Math.hypot(x - 34, z - 32);
    const creek = Math.abs(z - Math.sin(x * 0.08) * 6 - 10);
    let y = n;
    if (lake < 16) y = -0.04;
    else if (creek < 2.4) y = -0.08;
    pos.setY(i, y);
    if (lake < 15.2) tmp.copy(cIce);
    else if (creek < 2.2) tmp.copy(cIce).lerp(cSnow, 0.35);
    else tmp.copy(cSnow).lerp(cShade, 0.35 + n * 0.8);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });
  const ground = new THREE.Mesh(geo, material);
  ground.receiveShadow = true;
  return ground;
}

export function makeLakeCracks(): THREE.Group {
  const g = new THREE.Group();
  const crackMat = mat(0x4a6a80, { roughness: 0.4, metalness: 0.15 });
  for (let i = 0; i < 18; i++) {
    const len = 2.2 + Math.random() * 5;
    const crack = mesh(new THREE.BoxGeometry(len, 0.03, 0.08), crackMat, false, false);
    const a = Math.random() * Math.PI;
    crack.position.set(34 + Math.cos(a) * Math.random() * 10, 0.02, 32 + Math.sin(a) * Math.random() * 10);
    crack.rotation.y = a + Math.random();
    g.add(crack);
  }
  return g;
}

export function makePine(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = mesh(new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, 1.35 * scale, 6), mat(0x4a3424));
  trunk.position.y = 0.68 * scale;
  g.add(trunk);
  const greens = [0x1b3d34, 0x23483c, 0x2a5344];
  const layers = [
    { y: 1.4, r: 1.45, h: 1.7 },
    { y: 2.3, r: 1.12, h: 1.5 },
    { y: 3.1, r: 0.78, h: 1.3 },
  ];
  layers.forEach((L, i) => {
    const cone = mesh(new THREE.ConeGeometry(L.r * scale, L.h * scale, 7), mat(greens[i]!));
    cone.position.y = L.y * scale;
    g.add(cone);
    const snow = mesh(
      new THREE.ConeGeometry(L.r * 0.72 * scale, L.h * 0.28 * scale, 7),
      mat(0xe8eef4),
      false,
      true,
    );
    snow.position.y = (L.y + L.h * 0.28) * scale;
    g.add(snow);
  });
  return g;
}

export function makeStump(): THREE.Group {
  const g = new THREE.Group();
  const stump = mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.28, 6), mat(0x5a4030));
  stump.position.y = 0.14;
  g.add(stump);
  const top = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 6), mat(0xc4a882), false, true);
  top.position.y = 0.29;
  g.add(top);
  return g;
}

export function makeRock(scale = 1): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(0.7 * scale, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(
      i,
      pos.getX(i) * (0.85 + Math.random() * 0.3),
      pos.getY(i) * (0.55 + Math.random() * 0.25),
      pos.getZ(i) * (0.85 + Math.random() * 0.3),
    );
  }
  geo.computeVertexNormals();
  const rock = mesh(geo, mat(0x6d7682));
  rock.position.y = 0.28 * scale;
  const snow = mesh(new THREE.IcosahedronGeometry(0.42 * scale, 0), mat(0xe4edf4), false, true);
  snow.position.y = 0.42 * scale;
  snow.scale.y = 0.35;
  rock.add(snow);
  return rock;
}

export function makeCampfire(): { group: THREE.Group; flames: THREE.Mesh[]; light: THREE.PointLight } {
  const group = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const stone = mesh(new THREE.IcosahedronGeometry(0.28, 0), mat(0x6a727c));
    stone.position.set(Math.cos(a) * 1.15, 0.16, Math.sin(a) * 1.15);
    stone.scale.set(1.1, 0.7, 1);
    group.add(stone);
  }
  for (let i = 0; i < 5; i++) {
    const log = mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.35, 6), mat(0x5a3a22));
    log.rotation.z = Math.PI / 2;
    log.rotation.y = (i / 5) * Math.PI;
    log.position.y = 0.18 + (i % 2) * 0.08;
    group.add(log);
  }
  const flames: THREE.Mesh[] = [];
  const flameCols = [0xff6a1a, 0xff9a32, 0xffd56a];
  flameCols.forEach((c, i) => {
    const flame = mesh(
      new THREE.ConeGeometry(0.38 - i * 0.08, 1.15 - i * 0.18, 6),
      mat(c, { emissive: c, emissiveIntensity: 1.4, roughness: 0.4 }),
      false,
      false,
    );
    flame.position.y = 0.7 + i * 0.12;
    group.add(flame);
    flames.push(flame);
  });
  const light = new THREE.PointLight(0xff8a3a, 8, 22, 1.6);
  light.position.set(0, 1.6, 0);
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  group.add(light);
  return { group, flames, light };
}

export function makeCabin(level: number): THREE.Group {
  const g = new THREE.Group();
  const wood = mat(level > 1 ? 0x7a4e2a : 0x6b4423);
  const dark = mat(0x3a2818);
  const body = mesh(new THREE.BoxGeometry(3.4, 2.1, 2.8), wood);
  body.position.y = 1.05;
  g.add(body);
  const roofL = mesh(new THREE.BoxGeometry(3.9, 0.12, 1.9), mat(0x2c3138));
  roofL.position.set(0, 2.45, -0.7);
  roofL.rotation.x = 0.55;
  g.add(roofL);
  const roofR = mesh(new THREE.BoxGeometry(3.9, 0.12, 1.9), mat(0x2c3138));
  roofR.position.set(0, 2.45, 0.7);
  roofR.rotation.x = -0.55;
  g.add(roofR);
  const snowL = mesh(new THREE.BoxGeometry(3.95, 0.08, 1.7), mat(0xe6eef4), false, true);
  snowL.position.set(0, 2.58, -0.62);
  snowL.rotation.x = 0.55;
  g.add(snowL);
  const snowR = mesh(new THREE.BoxGeometry(3.95, 0.08, 1.7), mat(0xe6eef4), false, true);
  snowR.position.set(0, 2.58, 0.62);
  snowR.rotation.x = -0.55;
  g.add(snowR);
  const chimney = mesh(new THREE.BoxGeometry(0.42, 1.1, 0.42), mat(0x5a616a));
  chimney.position.set(-1.1, 2.7, -0.4);
  g.add(chimney);
  const door = mesh(new THREE.BoxGeometry(0.7, 1.25, 0.08), dark);
  door.position.set(0, 0.7, 1.42);
  g.add(door);
  const winMat = mat(0xffc56a, { emissive: 0xffb040, emissiveIntensity: 1.1, roughness: 0.3 });
  const w1 = mesh(new THREE.BoxGeometry(0.45, 0.45, 0.06), winMat, false, false);
  w1.position.set(-1.05, 1.25, 1.42);
  g.add(w1);
  const w2 = mesh(new THREE.BoxGeometry(0.45, 0.45, 0.06), winMat, false, false);
  w2.position.set(1.05, 1.25, 1.42);
  g.add(w2);
  if (level > 1) {
    const porch = mesh(new THREE.BoxGeometry(3.6, 0.12, 1.1), mat(0x5a3c24));
    porch.position.set(0, 0.08, 1.9);
    g.add(porch);
  }
  return g;
}

export function makePalisade(reinforced: boolean): THREE.Group {
  const g = new THREE.Group();
  const wood = mat(reinforced ? 0x6a4424 : 0x7a5430);
  for (let i = 0; i < 5; i++) {
    const h = 1.7 + (i % 2) * 0.15;
    const post = mesh(new THREE.CylinderGeometry(0.11, 0.13, h, 5), wood);
    post.position.set((i - 2) * 0.38, h / 2, 0);
    g.add(post);
    const tip = mesh(new THREE.ConeGeometry(0.12, 0.28, 5), wood);
    tip.position.set((i - 2) * 0.38, h + 0.1, 0);
    g.add(tip);
  }
  const rail = mesh(new THREE.BoxGeometry(1.9, 0.1, 0.1), wood);
  rail.position.set(0, 0.85, 0.08);
  g.add(rail);
  if (reinforced) {
    const rail2 = mesh(new THREE.BoxGeometry(1.9, 0.1, 0.1), wood);
    rail2.position.set(0, 1.25, 0.08);
    g.add(rail2);
  }
  return g;
}

export function makeTrap(armed: boolean): THREE.Group {
  const g = new THREE.Group();
  const steel = mat(0x8a929c, { metalness: 0.55, roughness: 0.35 });
  const ring = mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 12), steel);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const tooth = mesh(new THREE.ConeGeometry(0.05, 0.22, 4), steel);
    tooth.position.set(Math.cos(a) * 0.32, armed ? 0.16 : 0.08, Math.sin(a) * 0.32);
    tooth.rotation.z = armed ? Math.cos(a) * 0.9 : Math.PI / 2;
    tooth.rotation.x = armed ? Math.sin(a) * 0.9 : 0;
    g.add(tooth);
  }
  return g;
}

export function makeLantern(): { group: THREE.Group; light: THREE.PointLight } {
  const group = new THREE.Group();
  const post = mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.1, 6), mat(0x5a3c24));
  post.position.y = 1.05;
  group.add(post);
  const arm = mesh(new THREE.BoxGeometry(0.5, 0.07, 0.07), mat(0x5a3c24));
  arm.position.set(0.2, 2.05, 0);
  group.add(arm);
  const lamp = mesh(
    new THREE.BoxGeometry(0.28, 0.36, 0.28),
    mat(0xffc56a, { emissive: 0xffb040, emissiveIntensity: 1.3, roughness: 0.35 }),
    false,
    false,
  );
  lamp.position.set(0.42, 1.82, 0);
  group.add(lamp);
  const light = new THREE.PointLight(0xffb060, 3.2, 12, 1.8);
  light.position.set(0.42, 1.85, 0);
  group.add(light);
  return { group, light };
}

export function makeLogPile(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const log = mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.3, 6), mat(0x6a4428));
    log.rotation.z = Math.PI / 2;
    log.position.set((i % 3) * 0.22 - 0.22, 0.12 + Math.floor(i / 3) * 0.2, 0);
    g.add(log);
  }
  return g;
}

export function makeWorkbench(): THREE.Group {
  const g = new THREE.Group();
  const top = mesh(new THREE.BoxGeometry(1.6, 0.1, 0.8), mat(0x6a4428));
  top.position.y = 0.85;
  g.add(top);
  for (const x of [-0.65, 0.65]) {
    const leg = mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), mat(0x4a301c));
    leg.position.set(x, 0.42, 0.28);
    g.add(leg);
    const leg2 = mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), mat(0x4a301c));
    leg2.position.set(x, 0.42, -0.28);
    g.add(leg2);
  }
  return g;
}

export function makeDryingRack(): THREE.Group {
  const g = new THREE.Group();
  const postL = mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.8, 5), mat(0x5a3c24));
  postL.position.set(-0.8, 0.9, 0);
  g.add(postL);
  const postR = mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.8, 5), mat(0x5a3c24));
  postR.position.set(0.8, 0.9, 0);
  g.add(postR);
  const bar = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.7, 5), mat(0x5a3c24));
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.7;
  g.add(bar);
  for (let i = 0; i < 3; i++) {
    const pelt = mesh(new THREE.BoxGeometry(0.38, 0.55, 0.04), mat(0x8a6a48));
    pelt.position.set(-0.45 + i * 0.45, 1.35, 0);
    g.add(pelt);
  }
  return g;
}

export function makeSled(): THREE.Group {
  const g = new THREE.Group();
  const bed = mesh(new THREE.BoxGeometry(1.8, 0.12, 1.0), mat(0x5a3c24));
  bed.position.y = 0.28;
  g.add(bed);
  const runnerL = mesh(new THREE.BoxGeometry(2.0, 0.08, 0.08), mat(0x4a301c));
  runnerL.position.set(0, 0.08, 0.42);
  g.add(runnerL);
  const runnerR = mesh(new THREE.BoxGeometry(2.0, 0.08, 0.08), mat(0x4a301c));
  runnerR.position.set(0, 0.08, -0.42);
  g.add(runnerR);
  const crate = mesh(new THREE.BoxGeometry(0.6, 0.4, 0.5), mat(0x7a5430));
  crate.position.set(-0.3, 0.54, 0);
  g.add(crate);
  const crate2 = mesh(new THREE.BoxGeometry(0.45, 0.32, 0.4), mat(0x6a727c));
  crate2.position.set(0.4, 0.5, 0.1);
  g.add(crate2);
  return g;
}

export function makePlayer(): {
  group: THREE.Group;
  axe: THREE.Group;
  bow: THREE.Group;
  torch: THREE.Group;
  torchLight: THREE.PointLight;
  cloak: THREE.Mesh;
} {
  const group = new THREE.Group();
  const fur = mat(0x6a5848);
  const cloth = mat(0x3a4048);
  const skin = mat(0xc4a07a);
  const legs = mesh(new THREE.BoxGeometry(0.38, 0.55, 0.28), cloth);
  legs.position.y = 0.38;
  group.add(legs);
  const torso = mesh(new THREE.BoxGeometry(0.5, 0.55, 0.34), fur);
  torso.position.y = 0.9;
  group.add(torso);
  const cloak = mesh(new THREE.BoxGeometry(0.62, 0.7, 0.42), mat(0x8a7058));
  cloak.position.y = 0.88;
  cloak.visible = false;
  group.add(cloak);
  const head = mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), skin);
  head.position.y = 1.32;
  group.add(head);
  const hood = mesh(new THREE.BoxGeometry(0.36, 0.22, 0.36), fur);
  hood.position.y = 1.46;
  group.add(hood);
  const armL = mesh(new THREE.BoxGeometry(0.14, 0.42, 0.14), fur);
  armL.position.set(-0.34, 0.88, 0);
  group.add(armL);
  const armR = mesh(new THREE.BoxGeometry(0.14, 0.42, 0.14), fur);
  armR.position.set(0.34, 0.88, 0.05);
  group.add(armR);

  const axe = new THREE.Group();
  const haft = mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.7, 5), mat(0x5a3c24));
  haft.position.y = 0.2;
  axe.add(haft);
  const headAxe = mesh(new THREE.BoxGeometry(0.28, 0.16, 0.06), mat(0x9aa2ac, { metalness: 0.5, roughness: 0.35 }));
  headAxe.position.set(0.1, 0.5, 0);
  axe.add(headAxe);
  axe.position.set(0.38, 0.7, 0.18);
  group.add(axe);

  const bow = new THREE.Group();
  const limb = mesh(new THREE.TorusGeometry(0.32, 0.025, 5, 10, Math.PI), mat(0x6a4428));
  limb.rotation.z = Math.PI / 2;
  bow.add(limb);
  bow.position.set(0.4, 0.95, 0.1);
  bow.visible = false;
  group.add(bow);

  const torch = new THREE.Group();
  const stick = mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.55, 5), mat(0x5a3c24));
  stick.position.y = 0.15;
  torch.add(stick);
  const fire = mesh(
    new THREE.ConeGeometry(0.1, 0.28, 5),
    mat(0xff9a32, { emissive: 0xff7a22, emissiveIntensity: 1.5 }),
    false,
    false,
  );
  fire.position.y = 0.5;
  torch.add(fire);
  const torchLight = new THREE.PointLight(0xff9a40, 2.4, 10, 1.8);
  torchLight.position.y = 0.55;
  torch.add(torchLight);
  torch.position.set(0.4, 0.85, 0.15);
  torch.visible = false;
  group.add(torch);

  return { group, axe, bow, torch, torchLight, cloak };
}

export function makeDeer(): THREE.Group {
  const g = new THREE.Group();
  const hide = mat(0x8a6238);
  const body = mesh(new THREE.BoxGeometry(0.42, 0.38, 0.95), hide);
  body.position.y = 0.72;
  g.add(body);
  const neck = mesh(new THREE.BoxGeometry(0.18, 0.38, 0.18), hide);
  neck.position.set(0, 0.95, 0.42);
  neck.rotation.x = -0.4;
  g.add(neck);
  const head = mesh(new THREE.BoxGeometry(0.2, 0.18, 0.32), hide);
  head.position.set(0, 1.12, 0.62);
  g.add(head);
  const antlerL = mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.45, 4), mat(0xc4b090));
  antlerL.position.set(-0.1, 1.38, 0.55);
  antlerL.rotation.z = 0.4;
  g.add(antlerL);
  const antlerR = mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.45, 4), mat(0xc4b090));
  antlerR.position.set(0.1, 1.38, 0.55);
  antlerR.rotation.z = -0.4;
  g.add(antlerR);
  for (const [x, z] of [
    [-0.14, 0.28],
    [0.14, 0.28],
    [-0.14, -0.28],
    [0.14, -0.28],
  ] as const) {
    const leg = mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), hide);
    leg.position.set(x, 0.28, z);
    g.add(leg);
  }
  return g;
}

export function makeWolf(): THREE.Group {
  const g = new THREE.Group();
  const fur = mat(0x2c3138);
  const body = mesh(new THREE.BoxGeometry(0.32, 0.28, 0.78), fur);
  body.position.y = 0.42;
  g.add(body);
  const head = mesh(new THREE.BoxGeometry(0.22, 0.2, 0.32), fur);
  head.position.set(0, 0.5, 0.48);
  g.add(head);
  const snout = mesh(new THREE.BoxGeometry(0.12, 0.1, 0.16), mat(0x3a4048));
  snout.position.set(0, 0.44, 0.68);
  g.add(snout);
  const earL = mesh(new THREE.ConeGeometry(0.06, 0.14, 4), fur);
  earL.position.set(-0.08, 0.66, 0.42);
  g.add(earL);
  const earR = mesh(new THREE.ConeGeometry(0.06, 0.14, 4), fur);
  earR.position.set(0.08, 0.66, 0.42);
  g.add(earR);
  const tail = mesh(new THREE.BoxGeometry(0.08, 0.08, 0.32), fur);
  tail.position.set(0, 0.46, -0.5);
  tail.rotation.x = 0.4;
  g.add(tail);
  for (const [x, z] of [
    [-0.1, 0.22],
    [0.1, 0.22],
    [-0.1, -0.22],
    [0.1, -0.22],
  ] as const) {
    const leg = mesh(new THREE.BoxGeometry(0.07, 0.28, 0.07), fur);
    leg.position.set(x, 0.16, z);
    g.add(leg);
  }
  const eye = mat(0xffcc66, { emissive: 0xffaa33, emissiveIntensity: 0.8 });
  const e1 = mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), eye, false, false);
  e1.position.set(-0.06, 0.54, 0.64);
  g.add(e1);
  const e2 = mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), eye, false, false);
  e2.position.set(0.06, 0.54, 0.64);
  g.add(e2);
  return g;
}

export function makeBear(): THREE.Group {
  const g = new THREE.Group();
  const fur = mat(0x5a3a22);
  const body = mesh(new THREE.BoxGeometry(1.15, 0.85, 1.7), fur);
  body.position.y = 0.95;
  g.add(body);
  const hump = mesh(new THREE.BoxGeometry(0.9, 0.4, 0.7), fur);
  hump.position.set(0, 1.45, 0.15);
  g.add(hump);
  const head = mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), fur);
  head.position.set(0, 1.2, 1.05);
  g.add(head);
  const snout = mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), mat(0x4a301c));
  snout.position.set(0, 1.08, 1.38);
  g.add(snout);
  const earL = mesh(new THREE.SphereGeometry(0.12, 5, 4), fur);
  earL.position.set(-0.22, 1.48, 0.95);
  g.add(earL);
  const earR = mesh(new THREE.SphereGeometry(0.12, 5, 4), fur);
  earR.position.set(0.22, 1.48, 0.95);
  g.add(earR);
  for (const [x, z] of [
    [-0.38, 0.5],
    [0.38, 0.5],
    [-0.38, -0.5],
    [0.38, -0.5],
  ] as const) {
    const leg = mesh(new THREE.BoxGeometry(0.28, 0.55, 0.28), fur);
    leg.position.set(x, 0.3, z);
    g.add(leg);
  }
  return g;
}

export function makePickup(kind: "wood" | "pelt" | "meat" | "iron"): THREE.Group {
  const g = new THREE.Group();
  if (kind === "wood") {
    const log = mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.7, 6), mat(0x6a4428));
    log.rotation.z = Math.PI / 2;
    log.position.y = 0.12;
    g.add(log);
  } else if (kind === "pelt") {
    const p = mesh(new THREE.BoxGeometry(0.4, 0.06, 0.32), mat(0x8a6a48));
    p.position.y = 0.06;
    g.add(p);
  } else if (kind === "meat") {
    const m = mesh(new THREE.BoxGeometry(0.28, 0.12, 0.2), mat(0x8a3030));
    m.position.y = 0.08;
    g.add(m);
  } else {
    const i = mesh(new THREE.IcosahedronGeometry(0.14, 0), mat(0x8a929c, { metalness: 0.5, roughness: 0.4 }));
    i.position.y = 0.14;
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
