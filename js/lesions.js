import * as THREE from 'three';

// Small, deterministic helpers so plaque and lesions look organic rather than
// like smooth stickers.
const fract = (n) => n - Math.floor(n);
const hash = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const noise1 = (x) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
};
const fbm = (x) => noise1(x) * 0.64 + noise1(x * 2.17 + 5.3) * 0.36;

const CROWN_PROFILES = {
  incisor: [[0, 0.80, 0.70], [0.28, 0.92, 0.84], [0.68, 1.0, 0.94], [0.92, 0.99, 0.92], [1, 0.90, 0.80]],
  canine: [[0, 0.76, 0.72], [0.18, 0.88, 0.84], [0.52, 0.97, 0.99], [0.78, 0.90, 0.94], [0.92, 0.66, 0.70]],
  premolar: [[0, 0.82, 0.78], [0.22, 0.92, 0.90], [0.65, 1.0, 1.0], [0.90, 0.98, 0.98], [1, 0.86, 0.90]],
  molar: [[0, 0.84, 0.80], [0.20, 0.92, 0.90], [0.62, 1.0, 1.0], [0.90, 1.0, 1.0], [1, 0.88, 0.90]],
};

function crownKey(def) {
  if (def.type.includes('molar')) return 'molar';
  if (def.type.includes('premolar')) return 'premolar';
  if (def.type.includes('canine')) return 'canine';
  return 'incisor';
}

const SQUIRCLE = { molar: 3.2, premolar: 2.9, canine: 2.4, incisor: 2.5 };

function crownAt(def, t) {
  const prof = CROWN_PROFILES[crownKey(def)];
  const tt = THREE.MathUtils.clamp(t, 0, 1);
  let i = 0;
  while (i < prof.length - 2 && tt > prof[i + 1][0]) i++;
  const a = prof[i];
  const b = prof[i + 1];
  const k = (tt - a[0]) / (b[0] - a[0]);
  return {
    w: def.width * THREE.MathUtils.lerp(a[1], b[1], k),
    d: def.depth * THREE.MathUtils.lerp(a[2], b[2], k),
  };
}

function surfacePoint(def, theta, t) {
  const { w, d } = crownAt(def, t);
  const sq = SQUIRCLE[crownKey(def)];
  const p = 2 / sq;
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return {
    x: Math.sign(c) * Math.pow(Math.abs(c), p) * w * 0.5,
    z: Math.sign(s) * Math.pow(Math.abs(s), p) * d * 0.5,
    w, d, sq,
  };
}

let grainTex = null;
function grainTexture() {
  if (grainTex) return grainTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7d7d7d';
  ctx.fillRect(0, 0, 256, 256);
  ctx.filter = 'blur(1.1px)';
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 0.6 + Math.random() * 2.2;
    const v = 90 + Math.random() * 80;
    ctx.fillStyle = `rgba(${v},${v},${v},0.55)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';
  grainTex = new THREE.CanvasTexture(c);
  grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
  grainTex.repeat.set(3, 2);
  grainTex.colorSpace = THREE.NoColorSpace;
  return grainTex;
}

let lesionGrainTex = null;
function lesionGrainTexture() {
  if (lesionGrainTex) return lesionGrainTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  ctx.filter = 'blur(0.7px)';
  for (let i = 0; i < 1600; i++) {
    const v = 70 + Math.random() * 120;
    ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
    ctx.beginPath();
    ctx.arc(Math.random() * 128, Math.random() * 128, 0.4 + Math.random() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';
  lesionGrainTex = new THREE.CanvasTexture(c);
  lesionGrainTex.wrapS = lesionGrainTex.wrapT = THREE.RepeatWrapping;
  lesionGrainTex.repeat.set(2.4, 2.4);
  lesionGrainTex.colorSpace = THREE.NoColorSpace;
  return lesionGrainTex;
}

/**
 * A thin, ragged biofilm collar that follows the cervical third of a crown.
 * Vertex alpha keeps the edges soft so it melts into the enamel.
 */
export function createPlaqueBand(def) {
  const COLS = 40;
  const ROWS = 7;
  const thetaMid = Math.PI / 2;
  const thetaSpan = 1.12;
  const trench = def.crownH;
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];

  for (let j = 0; j <= COLS; j++) {
    const u = j / COLS;
    const theta = thetaMid - thetaSpan + u * thetaSpan * 2;
    const edgePhase = Math.sin(u * Math.PI);
    const edgeFade = Math.pow(edgePhase, 0.65);
    const topT = 0.10 + 0.09 * fbm(u * 7.3 + 1.7) + 0.03 * Math.pow(Math.abs(Math.sin(u * 17.0)), 6);
    const yTop = topT * trench;
    const jitter = (fbm(u * 23.0) - 0.5) * 0.008;

    for (let i = 0; i <= ROWS; i++) {
      const v = i / ROWS;
      const t = 0.09 + v * topT;
      const sp = surfacePoint(def, theta, t);
      const out = (0.012 + 0.014 * Math.pow(1 - v, 2.0)) + (fbm(u * 31 + v * 9) - 0.5) * 0.004;
      const nx = sp.x / Math.max(0.0001, sp.w * 0.5);
      const nz = sp.z / Math.max(0.0001, sp.d * 0.5);
      const nl = Math.hypot(nx, nz) || 1;
      positions.push(
        sp.x + (nx / nl) * out,
        v * yTop + jitter * (0.3 + v),
        sp.z + (nz / nl) * out,
      );
      const mottle = 1.0 + 0.06 * fbm(u * 19 + v * 13);
      const yellow = 0.95 + 0.03 * fbm(u * 7 + v * 5);
      colors.push(0.82 * mottle, 0.75 * mottle * yellow, 0.49 * mottle, 0);
      const vFade = THREE.MathUtils.smoothstep(v, 0.0, 0.10) * (1 - THREE.MathUtils.smoothstep(v, 0.78, 1.0));
      const patch = 0.72 + 0.28 * fbm(u * 6.2 + 3.1);
      const alpha = edgeFade * vFade * patch * (0.82 + 0.16 * fbm(u * 9 + 2.4));
      colors[colors.length - 1] = Math.min(0.92, alpha);
      uvs.push(u * 2.4, v * 1.2);
    }
  }

  for (let j = 0; j < COLS; j++) {
    for (let i = 0; i < ROWS; i++) {
      const a = j * (ROWS + 1) + i;
      const b = (j + 1) * (ROWS + 1) + i;
      const c = (j + 1) * (ROWS + 1) + i + 1;
      const d = j * (ROWS + 1) + i + 1;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 1,
    roughness: 0.94,
    metalness: 0,
    clearcoat: 0,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xfff1c4),
    sheenRoughness: 0.9,
    bumpMap: grainTexture(),
    bumpScale: 0.0035,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 3;
  return mesh;
}

/** Three common caries locations for the arrow-key stepper. */
export function lesionSites(def) {
  const posterior = def.type.includes('molar') || def.type.includes('premolar');
  if (posterior) {
    return [
      { theta: Math.PI / 2 + 0.04, t: 0.86, spotSize: 0.21, cavitySize: 0.135, label: 'Biting surface' },
      { theta: Math.PI / 2 - 0.55, t: 0.58, spotSize: 0.19, cavitySize: 0.125, label: 'Between teeth' },
      { theta: Math.PI / 2 + 0.16, t: 0.24, spotSize: 0.17, cavitySize: 0.105, label: 'Near the gum' },
    ];
  }
  return [
    { theta: Math.PI / 2 + 0.08, t: 0.58, spotSize: 0.22, cavitySize: 0.14, label: 'Front surface' },
    { theta: Math.PI / 2 - 0.55, t: 0.52, spotSize: 0.19, cavitySize: 0.12, label: 'Between teeth' },
    { theta: Math.PI / 2 + 0.20, t: 0.22, spotSize: 0.17, cavitySize: 0.10, label: 'Near the gum' },
  ];
}

/** Chalky, opaque demineralised enamel patch (stage 1). */
export function createWhiteSpot(def, site = {}) {
  const t = site.t ?? 0.36;
  const theta = site.theta ?? Math.PI / 2 - 0.10;
  const R = def.width * (site.spotSize ?? 0.24);
  const AX = 56;
  const AR = 10;
  const positions = [];
  const colors = [];
  const indices = [];

  const core = new THREE.Color(0.93, 0.97, 1.0);
  const rim = new THREE.Color(0.70, 0.77, 0.84);
  const shadow = new THREE.Color(0.52, 0.58, 0.64);
  const tmp = new THREE.Color();

  for (let i = 0; i <= AR; i++) {
    const rr = i / AR;
    for (let j = 0; j <= AX; j++) {
      const a = (j / AX) * Math.PI * 2;
      const wob = 1 + 0.10 * Math.sin(a * 3 + 0.4) + 0.05 * Math.sin(a * 7 + 1.1)
        + 0.025 * Math.sin(a * 11 + 2.7);
      const rad = rr * wob;
      const dx = Math.cos(a) * rad * R;
      const dy = Math.sin(a) * rad * R * 0.92;
      const localT = THREE.MathUtils.clamp(t + dy / def.crownH, 0.10, 0.90);
      const width = crownAt(def, localT).w;
      const offsetTheta = Math.asin(THREE.MathUtils.clamp(dx / Math.max(0.001, width * 0.5), -0.9, 0.9));
      const surf = surfacePoint(def, theta + offsetTheta, localT);
      const nx = surf.x / Math.max(0.0001, surf.w * 0.5);
      const nz = surf.z / Math.max(0.0001, surf.d * 0.5);
      const nl = Math.hypot(nx, nz) || 1;
      const out = 0.007 + 0.002 * (1 - rr);
      positions.push(
        surf.x + (nx / nl) * out,
        localT * def.crownH,
        surf.z + (nz / nl) * out,
      );

      const grain = fbm(a * 4.2 + rr * 8.5 + 1.3);
      tmp.copy(core).multiplyScalar(0.955 + 0.055 * grain);
      // The outside of a chalky lesion is duller and picks up a faint grey edge.
      tmp.lerp(rim, THREE.MathUtils.smoothstep(rr, 0.80, 0.97) * 0.5);
      const edge = 1 - THREE.MathUtils.smoothstep(rr, 0.90, 1.0);
      let alpha = Math.min(1, edge * (0.94 + 0.06 * grain) + 0.03);
      if (rr > 0.92) {
        tmp.lerp(shadow, 0.55);
        alpha *= 0.55;
      }
      colors.push(tmp.r, tmp.g, tmp.b, alpha);
    }
  }
  for (let i = 0; i < AR; i++) {
    for (let j = 0; j < AX; j++) {
      const a = i * (AX + 1) + j;
      const b = i * (AX + 1) + j + 1;
      const c = (i + 1) * (AX + 1) + j + 1;
      const d = (i + 1) * (AX + 1) + j;
      indices.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 4;
  return mesh;
}

let pulpTexture = null;
function pulpGlowTexture() {
  if (pulpTexture) return pulpTexture;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 176, 168, 1)');
  g.addColorStop(0.32, 'rgba(214, 74, 82, 0.95)');
  g.addColorStop(0.62, 'rgba(126, 24, 36, 0.7)');
  g.addColorStop(1, 'rgba(70, 8, 16, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  pulpTexture = new THREE.CanvasTexture(c);
  pulpTexture.colorSpace = THREE.SRGBColorSpace;
  return pulpTexture;
}

/**
 * An irregular cavitated lesion with a broken enamel rim, stained dentin
 * walls and a necrotic floor. A small pulp dome sits inside for stage 3.
 */
export function createCavity(def, site = {}) {
  const t = site.t ?? 0.55;
  const theta = site.theta ?? Math.PI / 2 - 0.05;
  const sp = surfacePoint(def, theta, t);
  const R = def.width * (site.cavitySize ?? 0.145);
  const AX = 72;
  const AR = 14;
  const positions = [];
  const colors = [];
  const indices = [];

  const floor = new THREE.Color(0x180c07);
  const inner = new THREE.Color(0x3d1c12);
  const leather = new THREE.Color(0x7b4726);
  const dentin = new THREE.Color(0xa87849);
  const rim = new THREE.Color(0xe6d8bd);
  const halo = new THREE.Color(0xf7f0df);
  const tmp = new THREE.Color();

  for (let i = 0; i <= AR; i++) {
    const rr = i / AR;
    for (let j = 0; j <= AX; j++) {
      const a = (j / AX) * Math.PI * 2;
      const wob = 1 + 0.12 * Math.sin(a * 3 + 0.6) + 0.06 * Math.sin(a * 7 + 1.9)
        + 0.03 * Math.sin(a * 13 + 0.2);
      const chip = 1 - 0.15 * Math.pow(Math.max(0, Math.cos(a * 5 + 0.8)), 12);
      const rad = rr * wob * chip;
      const dx = Math.cos(a) * rad * R;
      const dy = Math.sin(a) * rad * R * 0.92;
      const localT = THREE.MathUtils.clamp(t + dy / def.crownH, 0.16, 0.92);
      const surfW = crownAt(def, localT).w;
      const offsetTheta = Math.asin(THREE.MathUtils.clamp(dx / Math.max(0.001, surfW * 0.5), -0.85, 0.85));
      const surf = surfacePoint(def, theta + offsetTheta, localT);
      const nx = surf.x / Math.max(0.0001, surf.w * 0.5);
      const nz = surf.z / Math.max(0.0001, surf.d * 0.5);
      const nl = Math.hypot(nx, nz) || 1;

      const bowl = -0.10 * Math.pow(1 - Math.min(1, rad / 0.98), 1.35);
      const rimBump = 0.010 * Math.exp(-Math.pow((rad - 1.02) / 0.055, 2));
      const out = 0.006 + rimBump + bowl + (fbm(a * 8 + rr * 9) - 0.5) * 0.003;
      positions.push(
        surf.x + (nx / nl) * out,
        localT * def.crownH,
        surf.z + (nz / nl) * out,
      );

      const grain = fbm(a * 3.1 + rr * 10.3 + 4.2);
      const tubule = 0.5 + 0.5 * Math.sin(a * 17 + rr * 4.2);
      const band = rad + (fbm(a * 4.4 + rr * 3.1 + 8.1) - 0.5) * 0.11;
      if (band < 0.34) {
        tmp.copy(floor).lerp(inner, Math.max(0, band) / 0.34 * 0.55 + grain * 0.22);
      } else if (band < 0.64) {
        tmp.copy(inner).lerp(leather, (band - 0.34) / 0.30);
      } else if (band < 0.86) {
        tmp.copy(leather).lerp(dentin, (band - 0.64) / 0.22);
      } else if (band < 0.98) {
        tmp.copy(dentin).lerp(rim, (band - 0.86) / 0.12);
      } else {
        tmp.copy(rim).lerp(halo, Math.min(1, (band - 0.98) / 0.18));
      }
      // Dentinal tubules and a darker undercut just inside the enamel rim.
      if (rad > 0.48 && rad < 0.96) tmp.multiplyScalar(0.90 + 0.10 * tubule);
      if (rad > 0.74 && rad < 1.00) tmp.multiplyScalar(0.44);
      // Occlusal bowl shading: darker at the floor, lit on the upper-left wall.
      const depth = 1 - THREE.MathUtils.smoothstep(rad, 0.10, 0.92);
      const side = 1 - 0.34 * Math.max(0, Math.cos(a - 2.2));
      tmp.multiplyScalar((0.58 + 0.42 * depth) * side * (0.90 + 0.16 * grain));
      tmp.offsetHSL(0, 0.02, (grain - 0.5) * 0.05);

      let alpha = 1;
      if (rad > 0.98) alpha = Math.max(0, 1 - (rad - 0.98) / 0.18);
      colors.push(tmp.r, tmp.g, tmp.b, alpha);
    }
  }

  for (let i = 0; i < AR; i++) {
    for (let j = 0; j < AX; j++) {
      const a = i * (AX + 1) + j;
      const b = i * (AX + 1) + j + 1;
      const c = (i + 1) * (AX + 1) + j + 1;
      const d = (i + 1) * (AX + 1) + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    transparent: true,
    roughness: 0.7,
    metalness: 0,
    bumpMap: lesionGrainTexture(),
    bumpScale: 0.004,
    side: THREE.FrontSide,
    depthWrite: false,
    depthTest: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;

  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(R * 0.7, 32),
    new THREE.MeshBasicMaterial({
      map: pulpGlowTexture(), transparent: true, opacity: 0.42,
      depthTest: false, depthWrite: false,
    }),
  );
  glow.position.set(0, 0, 0.006);
  glow.renderOrder = 6;

  const pulp = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0xb23d45, roughness: 0.42, metalness: 0,
      clearcoat: 0.5, clearcoatRoughness: 0.35,
      emissive: 0x1a0305, emissiveIntensity: 0.2,
    }),
  );
  pulp.scale.set(R * 0.30, R * 0.19, R * 0.10);
  pulp.position.set(0, R * 0.03, 0.022);
  pulp.renderOrder = 7;

  const pulpGroup = new THREE.Group();
  pulpGroup.add(glow, pulp);
  pulpGroup.visible = false;
  pulpGroup.userData.isPulp = true;

  const group = new THREE.Group();
  group.add(mesh, pulpGroup);
  group.userData.pulpGlow = pulpGroup;
  group.position.set(sp.x, t * def.crownH, sp.z);
  geo.translate(-sp.x, -t * def.crownH, -sp.z);
  group.userData.material = mat;
  return group;
}

/**
 * Soft-tissue lesion decal for the gum-health topic. Built in local XY with
 * +Z as the surface normal so it can be seated on the gingiva with a quaternion.
 */
export function createGumLesion(kind = 'gingivitis') {
  const RINGS = 14;
  const SEG = 72;
  const cfg = {
    gingivitis: { rx: 0.23, ry: 0.075 },
    periodontitis: { rx: 0.25, ry: 0.09 },
    canker: { rx: 0.12, ry: 0.085 },
  }[kind] || { rx: 0.36, ry: 0.11 };
  const positions = [];
  const colors = [];
  const indices = [];

  const cGumDark = new THREE.Color(0x8c1c20);
  const cGumMid = new THREE.Color(0xb13836);
  const cGumLight = new THREE.Color(0xcf6a60);
  const cPerioDark = new THREE.Color(0x4c0a12);
  const cPerioMid = new THREE.Color(0x7a1620);
  const cPerioRim = new THREE.Color(0xb04b4b);
  const cPus = new THREE.Color(0xe0d39a);
  const cUlcerCore = new THREE.Color(0xfff2c9);
  const cUlcerWhite = new THREE.Color(0xfffaf0);
  const cUlcerRed = new THREE.Color(0xbe2d2d);
  const cUlcerRim = new THREE.Color(0x7d1618);
  const tmp = new THREE.Color();

  for (let i = 0; i <= RINGS; i++) {
    const rr = i / RINGS;
    for (let j = 0; j <= SEG; j++) {
      const a = (j / SEG) * Math.PI * 2;
      const irregular = kind === 'canker' ? 0.38 : 1;
      const wob = 1 + irregular * (0.10 * Math.sin(a * 3 + 0.7) + 0.05 * Math.sin(a * 7 + 2.1)
        + 0.022 * Math.sin(a * 11 + 0.3));
      const rad = rr * wob;
      const x = Math.cos(a) * rad * cfg.rx;
      const y = Math.sin(a) * rad * cfg.ry;
      const grain = fbm(a * 5.2 + rr * 9.4 + 3.7);

      let z = 0;
      let alpha = 1;
      if (kind === 'gingivitis') {
        z = 0.030 * Math.pow(1 - rr, 1.25) - 0.004 * Math.pow(rr, 3);
        tmp.copy(cGumDark)
          .lerp(cGumMid, THREE.MathUtils.smoothstep(rr, 0.0, 0.55))
          .lerp(cGumLight, THREE.MathUtils.smoothstep(rr, 0.55, 1.0));
        // dark crevice just above the free margin
        const crease = Math.exp(-Math.pow((Math.sin(a) - 0.1) / 0.24, 2))
          * Math.exp(-Math.pow((rr - 0.84) / 0.09, 2));
        tmp.multiplyScalar(1 - 0.42 * crease);
        tmp.multiplyScalar(0.90 + 0.18 * grain);
        alpha = (1 - THREE.MathUtils.smoothstep(rr, 0.80, 1.0)) * 0.92;
      } else if (kind === 'periodontitis') {
        z = -0.028 * Math.pow(1 - rr, 1.2) + 0.016 * Math.exp(-Math.pow((rr - 0.86) / 0.10, 2));
        tmp.copy(cPerioDark)
          .lerp(cPerioMid, THREE.MathUtils.smoothstep(rr, 0.0, 0.55))
          .lerp(cPerioRim, THREE.MathUtils.smoothstep(rr, 0.55, 1.0));
        // small suppuration bead inside the pocket
        const px = rad * Math.cos(a) + 0.035;
        const py = rad * Math.sin(a) + 0.045;
        const pus = Math.exp(-Math.pow(px / 0.045, 2) - Math.pow(py / 0.032, 2));
        tmp.lerp(cPus, Math.min(0.82, pus * 0.9));
        tmp.multiplyScalar(0.88 + 0.18 * grain);
        alpha = (1 - THREE.MathUtils.smoothstep(rr, 0.84, 1.0)) * 0.95;
      } else {
        z = -0.022 * Math.pow(1 - rr, 1.2) + 0.012 * Math.exp(-Math.pow((rr - 0.72) / 0.10, 2));
        if (rr < 0.50) {
          tmp.copy(cUlcerCore).lerp(cUlcerWhite, 0.25 + 0.2 * grain);
        } else if (rr < 0.70) {
          tmp.copy(cUlcerWhite).lerp(cUlcerCore, 0.15);
        } else if (rr < 0.90) {
          tmp.copy(cUlcerWhite).lerp(cUlcerRed, THREE.MathUtils.smoothstep(rr, 0.70, 0.90));
        } else {
          tmp.copy(cUlcerRed).lerp(cUlcerRim, 0.35);
        }
        tmp.multiplyScalar(0.97 + 0.05 * grain);
        alpha = (1 - THREE.MathUtils.smoothstep(rr, 0.82, 1.0)) * 0.97;
      }

      positions.push(x, y, z + (fbm(a * 9 + rr * 12) - 0.5) * 0.003);
      colors.push(tmp.r, tmp.g, tmp.b, Math.max(0, alpha));
    }
  }

  for (let i = 0; i < RINGS; i++) {
    for (let j = 0; j < SEG; j++) {
      const a = i * (SEG + 1) + j;
      const b = a + 1;
      const c = (i + 1) * (SEG + 1) + j + 1;
      const d = (i + 1) * (SEG + 1) + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    transparent: true,
    roughness: 0.58,
    metalness: 0,
    clearcoat: 0.28,
    clearcoatRoughness: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 7;
  mesh.raycast = () => {};
  return mesh;
}
