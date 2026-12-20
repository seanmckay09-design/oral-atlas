import * as THREE from 'three';

// The arch is a U curve in the XZ plane, built for the right half only.
// World +Z is the front of the mouth, +X is the patient's left.
const ARCH_POINTS = {
  upper: [
    [0, 3.45], [0.85, 3.36], [1.80, 2.86], [2.45, 1.92],
    [2.80, 0.76], [2.86, -0.48], [2.72, -1.72],
  ],
  lower: [
    [0, 3.20], [0.80, 3.12], [1.70, 2.66], [2.32, 1.76],
    [2.62, 0.62], [2.64, -0.46], [2.46, -1.66],
  ],
};

const curveCache = {};

export function archCurve(arch) {
  if (!curveCache[arch]) {
    const pts = ARCH_POINTS[arch].map(([x, z]) => new THREE.Vector3(x, 0, z));
    curveCache[arch] = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  }
  return curveCache[arch];
}

export function archLength(arch) {
  return archCurve(arch).getLength();
}

/** Position + outward normal at an arc-length distance from the front midline. */
export function archSample(arch, distance) {
  const curve = archCurve(arch);
  const len = curve.getLength();
  const u = THREE.MathUtils.clamp(distance / len, 0, 0.999);
  const point = curve.getPointAt(u);
  const tangent = curve.getTangentAt(u).normalize();
  const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
  return { point, tangent, normal };
}

/** Cumulative centres (cm from midline) for a list ordered front-to-back. */
export function toothCentres(list, spacing = 0.94) {
  let d = 0;
  return list.map((t) => {
    const c = d + t.width / 2;
    d += t.width * spacing;
    return c;
  });
}

// --- Lofted solids ---------------------------------------------------------

function squircle(theta, w, d, sq, sign = 1) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const p = 2 / sq;
  return [
    Math.sign(c) * Math.pow(Math.abs(c), p) * w * 0.5,
    sign * Math.sign(s) * Math.pow(Math.abs(s), p) * d * 0.5,
  ];
}

/**
 * Sweep rounded cross-sections. Returns { geometry, face } where `face` is an
 * optional flat cap for half-cutaway meshes.
 */
export function loftSolid(rings, opts = {}) {
  const {
    segments = 28, half = false, top = 'apex', bottom = 'apex',
    topExtra = 0.04, bottomExtra = 0.02, cutOffset = 0,
  } = opts;

  const positions = [];
  const indices = [];
  const ringStart = [];
  const n = half ? segments + 1 : segments;

  rings.forEach((r) => {
    ringStart.push(positions.length / 3);
    for (let j = 0; j < n; j++) {
      const theta = half
        ? (j / segments) * Math.PI
        : (j / segments) * Math.PI * 2;
      let [x, z] = squircle(theta, r.w, r.d, r.sq ?? 2.4, 1);
      if (half) z = -Math.abs(z);
      positions.push((r.cx ?? 0) + x, r.y, (r.cz ?? 0) + z);
    }
  });

  for (let i = 0; i < rings.length - 1; i++) {
    const a = ringStart[i];
    const b = ringStart[i + 1];
    const wrap = half ? n - 1 : n;
    for (let j = 0; j < wrap; j++) {
      const j2 = (j + 1) % n;
      indices.push(a + j, b + j2, a + j2);
      indices.push(a + j, b + j, b + j2);
    }
  }

  // Caps
  let apexTop = null;
  let apexBottom = null;
  if (top === 'apex') {
    const last = rings[rings.length - 1];
    apexTop = positions.length / 3;
    positions.push(last.cx ?? 0, last.y + topExtra, last.cz ?? 0);
    const base = ringStart[ringStart.length - 1];
    for (let j = 0; j < n - 1; j++) indices.push(base + j + 1, base + j, apexTop);
    if (!half) indices.push(base, base + n - 1, apexTop);
  } else if (top === 'flat') {
    const last = rings[rings.length - 1];
    apexTop = positions.length / 3;
    positions.push(last.cx ?? 0, last.y, last.cz ?? 0);
    const base = ringStart[ringStart.length - 1];
    for (let j = 0; j < n - 1; j++) indices.push(base + j + 1, base + j, apexTop);
    if (!half) indices.push(base, base + n - 1, apexTop);
  }

  if (bottom === 'apex') {
    const first = rings[0];
    apexBottom = positions.length / 3;
    positions.push(first.cx ?? 0, first.y - bottomExtra, first.cz ?? 0);
    const base = ringStart[0];
    for (let j = 0; j < n - 1; j++) indices.push(base + j + 1, base + j, apexBottom);
    if (!half) indices.push(base, base + n - 1, apexBottom);
  } else if (bottom === 'flat') {
    const first = rings[0];
    apexBottom = positions.length / 3;
    positions.push(first.cx ?? 0, first.y, first.cz ?? 0);
    const base = ringStart[0];
    for (let j = 0; j < n - 1; j++) indices.push(base + j + 1, base + j, apexBottom);
    if (!half) indices.push(base, base + n - 1, apexBottom);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  let face = null;
  if (half) {
    const outline = [];
    const yBottom = bottom === 'apex' ? rings[0].y - bottomExtra : rings[0].y;
    const yTop = top === 'apex' ? rings[rings.length - 1].y + topExtra : rings[rings.length - 1].y;
    outline.push(new THREE.Vector2(0, yBottom));
    rings.forEach((r) => outline.push(new THREE.Vector2((r.cx ?? 0) + r.w / 2, r.y)));
    outline.push(new THREE.Vector2(0, yTop));
    [...rings].reverse().forEach((r) => outline.push(new THREE.Vector2((r.cx ?? 0) - r.w / 2, r.y)));
    if (bottom === 'apex') outline.push(new THREE.Vector2(0, yBottom));
    const tris = THREE.ShapeUtils.triangulateShape(outline, []);
    const fp = outline.map((v) => [v.x, v.y, cutOffset]).flat();
    face = new THREE.BufferGeometry();
    face.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    const fi = [];
    tris.forEach((t) => fi.push(t[0], t[1], t[2]));
    face.setIndex(fi);
    face.computeVertexNormals();
  }

  return { geometry, face };
}

// --- Teeth -----------------------------------------------------------------

function profileFor(type) {
  if (type.includes('incisor')) {
    return { rings: [[0, 0.80, 0.70], [0.28, 0.92, 0.84], [0.68, 1.0, 0.94], [0.92, 0.99, 0.92], [1, 0.90, 0.80]], sq: 2.5, cap: 0.02 };
  }
  if (type.includes('canine')) {
    return { rings: [[0, 0.76, 0.72], [0.18, 0.88, 0.84], [0.52, 0.97, 0.99], [0.78, 0.90, 0.94], [0.92, 0.66, 0.70]], sq: 2.4, cap: 0.16, tip: true };
  }
  if (type.includes('premolar')) {
    return { rings: [[0, 0.82, 0.78], [0.22, 0.92, 0.90], [0.65, 1.0, 1.0], [0.90, 0.98, 0.98], [1, 0.86, 0.90]], sq: 2.9, cap: 0.05 };
  }
  return { rings: [[0, 0.84, 0.80], [0.20, 0.92, 0.90], [0.62, 1.0, 1.0], [0.90, 1.0, 1.0], [1, 0.88, 0.90]], sq: 3.2, cap: 0.055 };
}

function crownRings(def, scale = 1) {
  const w = def.width * scale;
  const d = def.depth * scale;
  const h = def.crownH * scale;
  const { rings, sq, cap, tip } = profileFor(def.type);
  const out = rings.map(([t, sw, sd]) => ({ y: t * h, w: w * sw, d: d * sd, sq }));
  const flatTop = def.type.includes('incisor') && !tip;
  if (tip) {
    out.push({ y: h + cap * 0.62, w: w * 0.30, d: d * 0.32, sq });
  } else if (!flatTop) {
    out.push({ y: h + cap * h * 0.35, w: w * 0.62, d: d * 0.62, sq });
    out.push({ y: h + cap * h * 0.75, w: w * 0.27, d: d * 0.27, sq });
  }
  return { rings: out, capH: flatTop ? 0.01 : cap * (tip ? 0.55 : h), sq, flatTop };
}

/** Crown cross-section at local height y: half width, half depth, power. */
export function crownSectionAt(def, y = 0) {
  const { rings } = crownRings(def);
  const clampY = THREE.MathUtils.clamp(y, rings[0].y, rings[rings.length - 1].y);
  let i = 0;
  while (i < rings.length - 2 && clampY > rings[i + 1].y) i++;
  const a = rings[i];
  const b = rings[i + 1];
  const k = THREE.MathUtils.clamp((clampY - a.y) / Math.max(0.0001, b.y - a.y), 0, 1);
  return {
    halfW: THREE.MathUtils.lerp(a.w, b.w, k) * 0.5,
    halfD: THREE.MathUtils.lerp(a.d, b.d, k) * 0.5,
    sq: profileFor(def.type).sq,
  };
}

/** Cervical cross-section of a crown. */
export function cervicalRing(def) {
  return crownSectionAt(def, 0);
}

function rootRings(def, scale = 1) {
  const w = def.width * scale;
  const d = def.depth * scale;
  const L = def.rootLen * scale;
  return [
    { y: -L, w: w * 0.07, d: d * 0.08, sq: 2.2 },
    { y: -L * 0.9, w: w * 0.16, d: d * 0.18, sq: 2.2 },
    { y: -L * 0.68, w: w * 0.32, d: d * 0.36, sq: 2.2 },
    { y: -L * 0.42, w: w * 0.48, d: d * 0.52, sq: 2.3 },
    { y: -L * 0.18, w: w * 0.60, d: d * 0.64, sq: 2.3 },
    { y: -0.02, w: w * 0.68, d: d * 0.72, sq: 2.4 },
  ];
}

function makeRootMesh(def, x, z, material, rotZ = 0, rotX = 0) {
  const L = (def.rootLen ?? 1.1) * 0.92;
  const r = (def.width ?? 0.7) * 0.34;
  const pts = [];
  const steps = 7;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -L * t;
    const radius = Math.max(0.008, r * Math.pow(1 - t, 0.78));
    pts.push(new THREE.Vector2(radius, y));
  }
  const geo = new THREE.LatheGeometry(pts.reverse(), 16);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, 0, z);
  mesh.rotation.z = rotZ;
  mesh.rotation.x = rotX;
  return mesh;
}

function addCusps(group, def, material) {
  const { width: w, depth: d, crownH: h } = def;
  const sphere = new THREE.SphereGeometry(1, 14, 10);
  const add = (x, z, sx, sy, sz, y) => {
    const m = new THREE.Mesh(sphere, material);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    group.add(m);
  };
  if (def.type.includes('molar')) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        add(sx * w * 0.24, sz * d * 0.21, w * 0.17, h * 0.07, d * 0.16, h * 0.955);
      }
    }
  } else if (def.type.includes('premolar')) {
    add(0, d * 0.22, w * 0.21, h * 0.08, d * 0.18, h * 0.95);
    add(0, -d * 0.22, w * 0.19, h * 0.07, d * 0.16, h * 0.95);
  }
}

export function createTooth(def, material, { withRoots = true } = {}) {
  const group = new THREE.Group();
  group.userData.def = def;
  const { rings, capH, flatTop } = crownRings(def);

  if (!withRoots) {
    const { geometry } = loftSolid(rings, {
      segments: 56, top: 'flat', bottom: 'flat', topExtra: capH,
    });
    group.add(new THREE.Mesh(geometry, material));
  } else if ((def.roots ?? 1) <= 1) {
    const all = [...rootRings(def), ...rings];
    const { geometry } = loftSolid(all, {
      segments: 56, top: flatTop ? 'flat' : 'apex', bottom: 'apex',
      topExtra: capH, bottomExtra: 0.01,
    });
    group.add(new THREE.Mesh(geometry, material));
  } else {
    const { geometry } = loftSolid(rings, {
      segments: 56, top: flatTop ? 'flat' : 'apex', bottom: 'flat', topExtra: capH,
    });
    group.add(new THREE.Mesh(geometry, material));
    const w = def.width;
    if (def.arch === 'upper' && def.roots >= 3) {
      group.add(makeRootMesh(def, -w * 0.23, def.depth * 0.12, material, 0.12));
      group.add(makeRootMesh(def, w * 0.23, def.depth * 0.12, material, -0.12));
      group.add(makeRootMesh(def, 0, -def.depth * 0.2, material, 0, -0.12));
    } else {
      group.add(makeRootMesh(def, -w * 0.24, 0, material, 0.14));
      group.add(makeRootMesh(def, w * 0.24, 0, material, -0.14));
    }
  }

  addCusps(group, def, material);
  return group;
}

// --- Anatomy cutaway -------------------------------------------------------

export function createAnatomyTooth(def) {
  const group = new THREE.Group();
  const layers = {};
  const enamelMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6f0e3, roughness: 0.24, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.18,
    emissive: 0x000000, side: THREE.DoubleSide,
  });
  const dentinMat = new THREE.MeshStandardMaterial({
    color: 0xe5c48d, roughness: 0.55, side: THREE.DoubleSide,
    emissive: 0x000000,
  });
  const pulpMat = new THREE.MeshStandardMaterial({
    color: 0xc45760, roughness: 0.6, side: THREE.DoubleSide,
    emissive: 0x000000,
  });
  const gumMat = new THREE.MeshStandardMaterial({
    color: 0xdaa19b, roughness: 0.62, side: THREE.DoubleSide,
    emissive: 0x000000,
  });
  const enamel = new THREE.Group();
  const dentin = new THREE.Group();
  const pulp = new THREE.Group();
  const gum = new THREE.Group();
  group.add(enamel, dentin, pulp, gum);
  layers.enamel = enamel;
  layers.dentin = dentin;
  layers.pulp = pulp;
  layers.gum = gum;

  const { rings: crow, capH } = crownRings(def);
  {
    const { geometry, face } = loftSolid(crow, {
      segments: 40, half: true, top: 'apex', bottom: 'flat', topExtra: capH,
    });
    enamel.add(new THREE.Mesh(geometry, enamelMat));
  }

  const dentDef = { ...def, width: def.width * 0.99, depth: def.depth * 0.99 };
  const { rings: dentCrown } = crownRings(dentDef, 0.845);
  {
    const { geometry, face } = loftSolid([...rootRings(dentDef, 0.94), ...dentCrown], {
      segments: 40, half: true, top: 'apex', bottom: 'apex',
      topExtra: capH * 0.7, cutOffset: 0.002,
    });
    dentin.add(new THREE.Mesh(geometry, dentinMat));
    if (face) dentin.add(new THREE.Mesh(face, dentinMat));
  }

  {
    const w = def.width, d = def.depth, h = def.crownH, L = def.rootLen;
    const pulpRings = [
      { y: -L * 0.88, w: w * 0.05, d: d * 0.06, sq: 2 },
      { y: -L * 0.6, w: w * 0.08, d: d * 0.09, sq: 2 },
      { y: -L * 0.25, w: w * 0.10, d: d * 0.11, sq: 2 },
      { y: -0.05, w: w * 0.18, d: d * 0.16, sq: 2.2 },
      { y: h * 0.35, w: w * 0.30, d: d * 0.36, sq: 2.2 },
      { y: h * 0.62, w: w * 0.22, d: d * 0.26, sq: 2.2 },
    ];
    const { geometry, face } = loftSolid(pulpRings, {
      segments: 32, half: true, top: 'apex', bottom: 'apex',
      topExtra: h * 0.10, cutOffset: 0.004,
    });
    pulp.add(new THREE.Mesh(geometry, pulpMat));
    if (face) pulp.add(new THREE.Mesh(face, pulpMat));
  }

  {
    const geo = new THREE.CylinderGeometry(def.width * 0.62, def.width * 0.72, 0.34, 30, 1, true, Math.PI / 2, Math.PI);
    const collar = new THREE.Mesh(geo, gumMat);
    collar.position.y = -0.10;
    gum.add(collar);
  }

  // Soft outline on the cut face.
  const linePts = [];
  {
    const outline = [];
    outline.push(new THREE.Vector2(0, -def.rootLen));
    crow.forEach((r) => outline.push(new THREE.Vector2(r.w / 2, r.y)));
    outline.push(new THREE.Vector2(0, def.crownH + capH));
    [...crow].reverse().forEach((r) => outline.push(new THREE.Vector2(-r.w / 2, r.y)));
    outline.forEach((p) => linePts.push(new THREE.Vector3(p.x, p.y, 0.006)));
    linePts.push(linePts[0].clone());
  }
  const outline = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(linePts),
    new THREE.LineBasicMaterial({ color: 0x4a332b, transparent: true, opacity: 0.55 }),
  );
  group.add(outline);

  group.userData.materials = { enamelMat, dentinMat, pulpMat, gumMat };
  return { group, layers };
}

// --- Anatomy top slice ----------------------------------------------------

function sliceLoop(w, d, sq, segments = 96) {
  const pts = [];
  for (let j = 0; j < segments; j++) {
    const theta = (j / segments) * Math.PI * 2;
    const [x, z] = squircle(theta, w, d, sq);
    pts.push([x, z]);
  }
  return pts;
}

function ringSliceMesh(outerW, outerD, innerW, innerD, sq, height) {
  const outer = sliceLoop(outerW, outerD, sq);
  const inner = sliceLoop(innerW, innerD, sq);
  const n = outer.length;
  const positions = [];
  const indices = [];
  // 0..n-1 outer top, n..2n-1 inner top, 2n..3n-1 outer bottom, 3n..4n-1 inner bottom
  for (const [x, z] of outer) positions.push(x, 0, z);
  for (const [x, z] of inner) positions.push(x, 0, z);
  for (const [x, z] of outer) positions.push(x, -height, z);
  for (const [x, z] of inner) positions.push(x, -height, z);
  const ot = (j) => j % n;
  const it = (j) => n + (j % n);
  const ob = (j) => 2 * n + (j % n);
  const ib = (j) => 3 * n + (j % n);
  for (let j = 0; j < n; j++) {
    const j2 = (j + 1) % n;
    indices.push(ot(j), it(j), it(j2), ot(j), it(j2), ot(j2));
    indices.push(ot(j), ot(j2), ob(j2), ot(j), ob(j2), ob(j));
    indices.push(it(j), ib(j), ib(j2), it(j), ib(j2), it(j2));
    indices.push(ob(j), ib(j), ib(j2), ob(j), ib(j2), ob(j2));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const normals = geo.attributes.normal;
  for (let i = 0; i < n * 2; i++) normals.setXYZ(i, 0, 1, 0);
  normals.needsUpdate = true;
  return geo;
}

function discSliceMesh(w, d, sq, height) {
  const rim = sliceLoop(w, d, sq);
  const n = rim.length;
  const positions = [0, 0, 0];
  const indices = [];
  for (const [x, z] of rim) positions.push(x, 0, z);
  for (const [x, z] of rim) positions.push(x, -height, z);
  const top = (j) => 1 + (j % n);
  const bot = (j) => 1 + n + (j % n);
  for (let j = 0; j < n; j++) {
    const j2 = (j + 1) % n;
    indices.push(0, top(j2), top(j));
    indices.push(top(j), top(j2), bot(j2), top(j), bot(j2), bot(j));
    indices.push(0, bot(j2), bot(j)); // bottom (hidden)
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const normals = geo.attributes.normal;
  for (let i = 0; i <= n; i++) normals.setXYZ(i, 0, 1, 0);
  normals.needsUpdate = true;
  return geo;
}

/** A horizontal slice through the cervical third of a tooth. */
export function createAnatomySlice(def) {
  const group = new THREE.Group();
  const layers = {
    enamel: new THREE.Group(),
    dentin: new THREE.Group(),
    pulp: new THREE.Group(),
    gum: new THREE.Group(),
  };
  group.add(layers.enamel, layers.dentin, layers.pulp, layers.gum);

  const enamelMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6f0e3, roughness: 0.24, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.18, side: THREE.DoubleSide,
  });
  const dentinMat = new THREE.MeshStandardMaterial({
    color: 0xf0d29a, roughness: 0.55, side: THREE.DoubleSide,
    emissive: 0x2a1a08, emissiveIntensity: 0.18,
  });
  const pulpMat = new THREE.MeshStandardMaterial({
    color: 0xc45760, roughness: 0.6, side: THREE.DoubleSide,
  });
  const gumMat = new THREE.MeshStandardMaterial({
    color: 0xe0aaa3, roughness: 0.62, side: THREE.DoubleSide,
  });

  const profile = profileFor(def.type);
  const t = 0.24;
  let k = 0;
  while (k < profile.rings.length - 2 && t > profile.rings[k + 1][0]) k++;
  const a = profile.rings[k];
  const b = profile.rings[k + 1];
  const f = (t - a[0]) / (b[0] - a[0]);
  const sw = a[1] + (b[1] - a[1]) * f;
  const sd = a[2] + (b[2] - a[2]) * f;
  const w = def.width * sw;
  const d = def.depth * sd;
  const sq = profile.sq;

  const enamel = new THREE.Mesh(
    ringSliceMesh(w * 1.005, d * 1.005, w * 0.845, d * 0.845, sq, 0.24),
    enamelMat,
  );
  const dentin = new THREE.Mesh(
    ringSliceMesh(w * 0.848, d * 0.848, w * 0.30, d * 0.34, sq, 0.18),
    dentinMat,
  );
  const pulp = new THREE.Mesh(
    discSliceMesh(w * 0.30, d * 0.34, sq, 0.12),
    pulpMat,
  );
  const gum = new THREE.Mesh(
    ringSliceMesh(w * 1.17, d * 1.17, w * 1.008, d * 1.008, sq, 0.10),
    gumMat,
  );
  gum.position.y = 0.018;
  layers.enamel.add(enamel);
  layers.dentin.add(dentin);
  layers.pulp.add(pulp);
  layers.gum.add(gum);

  group.rotation.y = 0.28;
  return { group, layers };
}
