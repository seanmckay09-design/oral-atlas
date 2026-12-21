import * as THREE from 'three';
import { archCurve, archSample, crownSectionAt } from './geometry.js?v=10';

const smoothstep = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const fract = (n) => n - Math.floor(n);
const hash = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const noise1 = (x) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
};
const fbm = (x) => noise1(x) * 0.65 + noise1(x * 2.13 + 5.2) * 0.35;

/** Smooth, compact bump centred on an interdental contact. */
function papillaBump(d, contacts) {
  let p = 0;
  for (const c of contacts) {
    const t = Math.abs(d - c.d) / c.w;
    if (t < 1) p = Math.max(p, Math.pow(1 - t * t, 0.78));
  }
  return p;
}

/**
 * Gingival margin height at arch distance `d`.
 * The margin sits apically over the middle of each tooth and dips coronally
 * into each embrasure, where the interdental papilla fills the contact.
 */
function marginProfile(arch, d, marginBase, papillaDrop, contacts) {
  const apical = arch === 'upper' ? 1 : -1;
  const p = papillaBump(d, contacts);
  // A shallow arc over each tooth span, then a coronal dip at the contact.
  let arc = 0;
  if (contacts.length >= 2) {
    let i = 0;
    while (i < contacts.length - 2 && d > contacts[i + 1].d) i++;
    const a = contacts[i].d;
    const b = contacts[i + 1].d;
    if (d >= a && d <= b) {
      arc = Math.sin(Math.PI * ((d - a) / Math.max(0.001, b - a)));
    }
  }
  const wobble = (fbm(d * 11.3 + (arch === 'upper' ? 2 : 17)) - 0.5) * 0.006;
  return marginBase + apical * (0.028 * arc - papillaDrop * p) + wobble;
}

/** Gingiva: a denture-like base whose margin hugs the cervical contour. */
export function buildGums(arch, {
  marginBase, papillaDrop = 0.09, topY, topBack = topY, shade = 0xb97a76,
  widthOuter = 0.20, widthInner = 0.20,
  toothDists = [], contacts = [], teeth = [],
} = {}) {
  const curve = archCurve(arch);
  let maxD = curve.getLength() - 0.06;
  if (toothDists.length) {
    maxD = Math.min(maxD, toothDists[toothDists.length - 1] + 0.32);
  }
  if (!contacts.length && toothDists.length) {
    contacts = toothDists.map((d, i) => ({
      d: i === 0 ? 0 : (toothDists[i - 1] + d) / 2,
      w: 0.14,
    }));
  }

  // Labial depth of the crown at arch distance d. Taking the maximum over
  // nearby teeth gives the outer envelope of the tooth row, so the gum margin
  // can never sit in front of the enamel. Between teeth the envelope collapses
  // into the embrasure, which is exactly where the papilla belongs.
  function cervicalFit(d, localY) {
    if (!teeth.length) return widthOuter;
    let fit = 0;
    for (const t of teeth) {
      const sec = crownSectionAt(t.def, localY);
      const u = Math.abs(d - t.d) / Math.max(0.001, sec.halfW);
      if (u < 1) {
        fit = Math.max(fit, sec.halfD * Math.pow(1 - Math.pow(u, sec.sq), 1 / sec.sq));
      }
    }
    return Math.max(fit, 0.055);
  }

  function marginLift(d) {
    let lift = 0;
    for (const t of teeth) {
      if (!t.lift) continue;
      const u = Math.abs(d - t.d) / Math.max(0.001, t.def.width);
      if (u < 1.3) lift = Math.max(lift, t.lift * Math.pow(1 - u / 1.3, 1.8));
    }
    return lift;
  }

  const N = 240;
  const half = [];
  for (let i = 0; i <= N; i++) {
    const d = (i / N) * maxD;
    const s = archSample(arch, d);
    // The base gets shallower toward the back molars, following the ridge.
    const back = smoothstep(d, 0.3, 4.9);
    const marginY = marginProfile(arch, d, marginBase, papillaDrop, contacts) + marginLift(d);
    const neck = teeth.length ? teeth[0].neck : marginBase;
    const localY = arch === 'upper' ? neck - marginY : marginY - neck;
    // Round the base down at the back so it ends on the retromolar pad
    // instead of finishing in a flat wing behind the last molar.
    const endT = 0.12 + 0.88 * (1 - smoothstep(d, maxD - 0.28, maxD - 0.02));
    const fullTop = topY + (topBack - topY) * back;
    half.push({
      x: s.point.x, z: s.point.z, nx: s.normal.x, nz: s.normal.z,
      y: marginY,
      top: marginY + (fullTop - marginY) * endT,
      d, p: papillaBump(d, contacts),
      fit: cervicalFit(d, Math.max(0, localY)),
    });
  }
  const path = [
    ...half.map((p) => ({ ...p, x: -p.x, nx: -p.nx })).reverse(),
    ...half.slice(1),
  ];
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  const K = 20;
  const base = new THREE.Color(shade);
  const marginCol = base.clone().offsetHSL(0.004, -0.05, 0.045);
  const deepCol = base.clone().offsetHSL(-0.008, 0.05, -0.06);
  const tmp = new THREE.Color();

  path.forEach((p, idx) => {
    const h = p.top - p.y;
    const fit = p.fit + 0.008 + 0.012 * p.p;
    const crest = Math.max(0.02, fit * 0.42);
    // Cross-section: labial free margin -> rounded crest -> lingual flange,
    // then back under the tooth row. The base is one solid pink block, like a
    // modern denture, with the crowns emerging from it at the cervical line.
    const profile = [
      [fit, 0],
      [fit + 0.013, 0.025 * h],
      [fit + 0.010, 0.070 * h],
      [fit + 0.002, 0.130 * h],
      [fit - 0.016, 0.250 * h],
      [fit - 0.030, 0.360 * h],
      [fit - 0.048, 0.52 * h],
      [fit - 0.086, 0.73 * h],
      [fit * 0.62, 0.88 * h],
      [fit * 0.24, 0.97 * h],
      [-fit * 0.12, 1.0 * h],
      [-(fit + 0.05), 0.96 * h],
      [-(fit + 0.09), 0.88 * h],
      [-(fit + 0.11), 0.78 * h],
      [-(fit + 0.11), 0.56 * h],
      [-(fit + 0.06), 0.28 * h],
      [-(fit + 0.012), 0.07 * h],
      [-fit, 0],
      [-fit * 0.5, -0.022 * Math.abs(h)],
      [fit * 0.5, -0.022 * Math.abs(h)],
    ];
    if (profile.length !== K) throw new Error(`gum profile ${profile.length} != ${K}`);
    profile.forEach(([o, dy], j) => {
      const lift = THREE.MathUtils.clamp(dy / Math.max(0.001, h), 0, 1);
      const grain = (fbm(p.d * 30 + j * 1.4) - 0.5) * 0.004 * (j < 2 ? 0.2 : 1);
      const along = (j > 0 && j < K - 3) ? 1 : 0.3;
      positions.push(
        p.x + p.nx * (o + grain * along),
        p.y + dy + (grain * 0.25),
        p.z + p.nz * (o + grain * along),
      );
      if (lift < 0.5) {
        tmp.copy(marginCol).lerp(base, smoothstep(lift, 0, 0.5));
      } else {
        tmp.copy(base).lerp(deepCol, smoothstep(lift, 0.5, 1));
      }
      const mottle = 0.965 + 0.06 * fbm(p.d * 9 + j * 4.1);
      tmp.multiplyScalar(mottle);
      if (j === 0) tmp.multiplyScalar(0.93);
      else if (j === 1) tmp.multiplyScalar(0.97);
      else if (j >= K - 2) tmp.multiplyScalar(0.9);
      colors.push(tmp.r, tmp.g, tmp.b);
      uvs.push((idx / path.length) * 2.6, lift * 1.2 + (j === 0 ? 0.01 : 0));
    });
  });

  for (let i = 0; i < path.length - 1; i++) {
    for (let j = 0; j < K; j++) {
      const a = i * K + j;
      const b = i * K + ((j + 1) % K);
      const c = (i + 1) * K + ((j + 1) % K);
      const d = (i + 1) * K + j;
      indices.push(a, c, b, a, d, c);
    }
  }
  [0, path.length - 1].forEach((pi) => {
    const start = positions.length / 3;
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < K; j++) {
      cx += positions[(pi * K + j) * 3];
      cy += positions[(pi * K + j) * 3 + 1];
      cz += positions[(pi * K + j) * 3 + 2];
    }
    positions.push(cx / K, cy / K, cz / K);
    colors.push(base.r * 0.8, base.g * 0.8, base.b * 0.8);
    uvs.push(pi === 0 ? 0 : 11, 1);
    for (let j = 0; j < K; j++) {
      const a = pi * K + j;
      const b = pi * K + ((j + 1) % K);
      if (pi === 0) indices.push(start, a, b);
      else indices.push(start, b, a);
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0,
    clearcoat: 0.14,
    clearcoatRoughness: 0.55,
    sheen: 0.1,
    sheenColor: new THREE.Color(0xffc9bf),
    sheenRoughness: 0.8,
    envMapIntensity: 0.55,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  return mesh;
}
