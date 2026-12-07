import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js?v=8';
import { createTooth, archSample, toothCentres } from './geometry.js?v=8';
import { buildGums } from './mouth.js?v=8';
import { createPlaqueBand, createWhiteSpot, createCavity, createGumLesion, lesionSites } from './lesions.js?v=8';
import { PRIMARY_TEETH, PERMANENT_TEETH } from './data.js?v=8';

const smooth = (a, b, x) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Interdental contacts for one side of an arch, ordered front to back. */
function contactProfile(list) {
  const contacts = [{ d: 0, w: 0.11 }];
  let d = 0;
  for (let i = 0; i < list.length - 1; i++) {
    d += list[i].width * 0.94;
    contacts.push({ d, w: 0.10 + 0.05 * Math.min(list[i].width, list[i + 1].width) });
  }
  return contacts;
}

function gradientTexture(renderer) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, '#0f0c0d');
  g.addColorStop(0.42, '#0b0a0b');
  g.addColorStop(1, '#050707');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);
  // A soft, off-centre glow keeps the backdrop from looking like a flat sheet.
  const glow = ctx.createRadialGradient(700, 120, 0, 700, 120, 900);
  glow.addColorStop(0, 'rgba(84, 58, 55, .28)');
  glow.addColorStop(0.55, 'rgba(20, 16, 16, .12)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 1024);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function environmentTexture(renderer) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#d9e6ea');
  g.addColorStop(0.45, '#b9a79e');
  g.addColorStop(0.7, '#6c5450');
  g.addColorStop(1, '#241a1c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  const blobs = [[120, 70, 90, '#fff8ee'], [360, 55, 120, '#ffe8d4'], [460, 120, 60, '#f6c8ae']];
  blobs.forEach(([x, y, r, col]) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, 512, 256);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  tex.dispose();
  return env;
}

export function createOralScene(canvas, callbacks = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = gradientTexture(renderer);
  scene.environment = environmentTexture(renderer);

  const camera = new THREE.PerspectiveCamera(37, 1, 0.05, 100);
  const HOME_POS = new THREE.Vector3(0, 1.1, 11.8);
  const HOME_TARGET = new THREE.Vector3(0, 0.1, 0.55);
  camera.position.copy(HOME_POS);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(HOME_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.rotateSpeed = 0.6;
  controls.zoomSpeed = 0.7;
  controls.panSpeed = 0.5;
  controls.minDistance = 2.2;
  controls.maxDistance = 22;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI * 0.62;
  controls.autoRotateSpeed = 0.55;
  controls.update();

  // Debug camera presets for local review.
  const debugView = new URLSearchParams(location.search).get('view');
  if (debugView === 'far') {
    camera.position.set(0, 14, 26);
    controls.target.set(0, 0, 0.4);
    controls.update();
  } else if (debugView === 'front') {
    camera.position.set(0, 3, 18);
    controls.target.set(0, 0.4, 0.4);
    controls.update();
  } else if (debugView === 'close') {
    camera.position.set(0, 1.7, 8.2);
    controls.target.set(0, 0.15, 2.4);
    controls.update();
  } else if (debugView === 'side') {
    camera.position.set(10, 1.0, 1.2);
    controls.target.set(0, 0.1, 1.2);
    controls.update();
  } else if (debugView === 'top') {
    camera.position.set(0, 10, 0.8);
    controls.target.set(0, 0, 0.8);
    controls.update();
  }

  // Lighting
  scene.add(new THREE.HemisphereLight(0xe9f2ff, 0x4a272b, 0.75));
  const key = new THREE.DirectionalLight(0xfff4e6, 2.0);
  key.position.set(5, 9, 7);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xbdd4ff, 0.7);
  fill.position.set(-7, 3, 5);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffb9a4, 1.15);
  rim.position.set(-2, 4, -9);
  scene.add(rim);
  const under = new THREE.PointLight(0xffd9c4, 0.35, 18);
  under.position.set(0, -4, 4);
  scene.add(under);

  // Mouth
  const mouthRoot = new THREE.Group();
  scene.add(mouthRoot);

  const UPPER_LIFT = 0.45;
  const upperNeck = 1.04 + UPPER_LIFT;

  const centres = {};
  const contacts = {};
  for (const dentition of ['permanent', 'primary']) {
    const lowerList = (dentition === 'permanent' ? PERMANENT_TEETH : PRIMARY_TEETH)
      .filter((t) => t.arch === 'lower' && t.side === 'left')
      .sort((a, b) => a.index - b.index);
    centres[dentition] = { lower: toothCentres(lowerList) };
    const upperList = (dentition === 'permanent' ? PERMANENT_TEETH : PRIMARY_TEETH)
      .filter((t) => t.arch === 'upper' && t.side === 'left')
      .sort((a, b) => a.index - b.index);
    centres[dentition].upper = toothCentres(upperList);
    if (dentition === 'permanent') {
      contacts.lower = contactProfile(lowerList);
      contacts.upper = contactProfile(upperList);
    }
  }

  const upperSpecs = PERMANENT_TEETH
    .filter((t) => t.arch === 'upper' && t.side === 'left')
    .sort((a, b) => a.index - b.index)
    .map((t, i) => ({ d: centres.permanent.upper[i], def: t, neck: upperNeck, lift: t.type.includes('canine') ? 0.005 : 0 }));
  const lowerSpecs = PERMANENT_TEETH
    .filter((t) => t.arch === 'lower' && t.side === 'left')
    .sort((a, b) => a.index - b.index)
    .map((t, i) => ({ d: centres.permanent.lower[i], def: t, neck: -1.04, lift: t.type.includes('canine') ? -0.005 : 0 }));

  const upperGum = buildGums('upper', {
    marginBase: upperNeck - 0.065, papillaDrop: 0.13, topY: 1.72, topBack: 1.66, shade: 0xc48680,
    toothDists: centres.permanent.upper,
    contacts: contacts.upper,
    teeth: upperSpecs,
  });
  const lowerGum = buildGums('lower', {
    marginBase: -0.975, papillaDrop: 0.11, topY: -1.40, topBack: -1.32, shade: 0xbd7d78,
    toothDists: centres.permanent.lower,
    contacts: contacts.lower,
    teeth: lowerSpecs,
  });
  upperGum.userData.gum = 'upper';
  lowerGum.userData.gum = 'lower';
  mouthRoot.add(upperGum, lowerGum);

  // Soft-tissue lesions for the Gum health topic.
  const gumLesions = {
    gingivitis: createGumLesion('gingivitis'),
    periodontitis: createGumLesion('periodontitis'),
    canker: createGumLesion('canker'),
  };
  Object.values(gumLesions).forEach((m) => {
    m.visible = false;
    mouthRoot.add(m);
  });
  const gumUp = new THREE.Vector3(0, 1, 0);
  const gumNormal = new THREE.Vector3();
  const gumRight = new THREE.Vector3();
  const gumBasis = new THREE.Matrix4();
  if (new URLSearchParams(location.search).get('gums') === '0') {
    upperGum.visible = false;
    lowerGum.visible = false;
  }

  const occ = [];
  [upperGum, lowerGum].forEach((o) => o.traverse((n) => { if (n.isMesh) occ.push(n); }));

  // Teeth ---------------------------------------------------------------
  const toothGroups = [];
  const byFdi = {};
  const plaqueMeshes = [];
  let lesionFdi = null;

  function makePlacement(def) {
    const dist = centres[def.dentition][def.arch][def.index];
    const sample = archSample(def.arch, dist);
    const nx = sample.normal.x * def.sign;
    const nz = sample.normal.z;
    const x = sample.point.x * def.sign;
    const z = sample.point.z;
    const yaw = Math.atan2(nx, nz);
    return { x, y: def.arch === 'upper' ? 1.04 + UPPER_LIFT : -1.04, z, yaw, nx, nz };
  }

  function buildTeeth() {
    for (const def of [...PRIMARY_TEETH, ...PERMANENT_TEETH]) {
      const baseColor = def.isPrimary ? 0xf7f1e2 : 0xefe4cf;
      const material = new THREE.MeshPhysicalMaterial({
        color: baseColor,
        roughness: def.isPrimary ? 0.38 : 0.34,
        metalness: 0,
        clearcoat: 0.55,
        clearcoatRoughness: 0.38,
        envMapIntensity: 0.7,
        emissive: 0x000000,
      });
      const group = createTooth(def, material, { withRoots: false });
      const p = makePlacement(def);
      group.position.set(p.x, p.y, p.z);
      group.rotation.order = 'YXZ';
      group.rotation.set(0, p.yaw, def.arch === 'upper' ? Math.PI : 0);
      group.visible = false;

      // Cervical biofilm collar.
      const plaque = createPlaqueBand(def);
      plaque.visible = false;
      group.add(plaque);
      plaqueMeshes.push(plaque);

      const sites = lesionSites(def);
      const whiteSpots = sites.map((site) => {
        const spot = createWhiteSpot(def, site);
        spot.visible = false;
        group.add(spot);
        return spot;
      });
      const cavities = sites.map((site) => {
        const cavity = createCavity(def, site);
        cavity.visible = false;
        group.add(cavity);
        return cavity;
      });

      toothGroups.push({
        def, group, material, base: p,
        primary: def.isPrimary,
      });
      byFdi[def.fdi] = { def, group, material, base: p, whiteSpots, cavities, lesionLabels: sites.map((x) => x.label) };
      mouthRoot.add(group);
    }
  }
  buildTeeth();
  if (new URLSearchParams(location.search).get('tint') === '1') {
    toothGroups.forEach((e) => {
      e.material.color.setHex(e.def.arch === 'upper' ? 0xff8a72 : 0x8ee6ff);
    });
  }

  // State
  let age = 12;
  let selected = null;
  let hovered = null;
  let quadrant = null;
  let decayOn = false;
  let decayStage = 0;
  let decaySite = 0;
  let gumMode = false;
  let wisdomOn = false;
  let counts = { primary: 0, permanent: 0 };

  function toothEmissive(entry) {
    if (!entry.group.visible) {
      entry.material.emissive.setHex(0x000000);
      return;
    }
    const isSel = selected && selected.fdi === entry.def.fdi;
    const isHov = hovered && hovered.fdi === entry.def.fdi;
    const inQ = quadrant && entry.def.quadrant === quadrant;
    if (isSel) {
      entry.material.emissive.setHex(0x2ec9a2);
      entry.material.emissiveIntensity = 0.30;
    } else if (inQ) {
      entry.material.emissive.setHex(0xff7d6a);
      entry.material.emissiveIntensity = 0.22;
    } else if (isHov) {
      entry.material.emissive.setHex(0x2ec9a2);
      entry.material.emissiveIntensity = 0.12;
    } else {
      entry.material.emissive.setHex(0x000000);
      entry.material.emissiveIntensity = 0;
    }
  }

  function refreshHighlights() { toothGroups.forEach(toothEmissive); }

  function applyAge(next) {
    age = next;
    mouthRoot.scale.setScalar(0.86 + 0.14 * smooth(0, 15, age));
    let pc = 0, ac = 0;

    for (const entry of toothGroups) {
      const def = entry.def;
      const dir = def.arch === 'upper' ? -1 : 1;
      let visible = false;
      let scaleXZ = 1;
      let scaleY = 1;
      let rise = 0;
      const apical = def.arch === 'upper' ? 1 : -1;

      if (def.isPrimary) {
        if (age >= def.er - 0.35 && age <= def.shed + 0.01) {
          const erT = smooth(def.er - 0.35, def.er + 0.6, age);
          const shedT = 1 - smooth(def.shed - 0.22, def.shed, age);
          scaleY = (0.34 + 0.66 * erT) * Math.pow(shedT, 0.7);
          scaleXZ = (0.9 + 0.1 * erT) * (0.98 + 0.02 * shedT);
          rise = (1 - erT) * 0.16;
          visible = scaleY > 0.03 && scaleXZ > 0.05;
          if (visible) pc++;
        }
      } else {
        const molar = def.type.includes('molar');
        const third = molar && def.index >= 7;
        const lead = third ? 1.8 : molar ? 1.4 : 1.15;
        const tail = third ? 0.9 : molar ? 0.7 : 0.55;
        let startAge = def.er - lead;
        let endAge = def.er + tail;
        if (def.type.includes('canine')) {
          const baby = PRIMARY_TEETH.find(
            (p) => p.arch === def.arch && p.side === def.side && p.index === def.index,
          );
          if (baby) {
            // The baby canine should be gone before the adult canine emerges.
            startAge = Math.max(startAge, baby.shed + 0.08);
            endAge = startAge + 0.45;
          }
        }
        if (age >= startAge) {
          const erT = smooth(startAge, endAge, age);
          scaleY = 0.32 + 0.68 * erT;
          scaleXZ = 0.96 + 0.04 * erT;
          rise = Math.pow(1 - erT, 1.4) * (third ? 0.05 : molar ? 0.10 : 0.2);
          visible = erT > 0.002;
          if (visible && erT > 0.35) ac++;
        }
      }

      if (wisdomOn && def.arch === 'upper') visible = false;
      entry.group.visible = visible;
      entry.group.scale.set(visible ? scaleXZ : 1, visible ? scaleY : 1, visible ? scaleXZ : 1);
      // An erupting permanent crown starts slightly lingual to the baby tooth
      // it replaces, then settles into the arch as the root lengthens.
      const inset = def.isPrimary ? 0 : rise * 1.1;
      entry.group.position.set(
        entry.base.x - entry.base.nx * inset,
        entry.base.y + apical * rise,
        entry.base.z - entry.base.nz * inset,
      );
    }

    counts = { primary: pc, permanent: ac };
    if (selected) {
      const still = byFdi[selected.fdi];
      if (!still || !still.group.visible) selected = null;
    }
    refreshHighlights();
    applyDecayVisuals();
    if (callbacks.onAge) callbacks.onAge(age, counts);
  }

  function applyDecayVisuals() {
    plaqueMeshes.forEach((m) => { m.visible = decayOn; });
    Object.values(byFdi).forEach((e) => {
      (e.whiteSpots || []).forEach((m) => { m.visible = false; });
      (e.cavities || []).forEach((c) => {
        c.visible = false;
        if (c.userData.pulpGlow) c.userData.pulpGlow.visible = false;
      });
    });
    if (!decayOn || !lesionFdi || decayStage === 0) return;
    const entry = byFdi[lesionFdi];
    if (!entry || !entry.group.visible) return;
    const spot = entry.whiteSpots?.[decaySite];
    const cavity = entry.cavities?.[decaySite];
    if (decayStage === 1) {
      if (spot) spot.visible = true;
    } else if (cavity) {
      cavity.visible = true;
      cavity.scale.setScalar(decayStage === 3 ? 1.28 : 1);
      if (cavity.userData.pulpGlow) {
        cavity.userData.pulpGlow.visible = decayStage === 3;
      }
    }
  }

  // The lesion decals render without depth testing, so hide them whenever the
  // tooth turns its back to the camera.
  const faceNormal = new THREE.Vector3();
  const facePoint = new THREE.Vector3();
  const faceQuat = new THREE.Quaternion();
  const faceDir = new THREE.Vector3();
  function updateLesionFacing() {
    if (!decayOn || !lesionFdi) return;
    const entry = byFdi[lesionFdi];
    const spot = entry?.whiteSpots?.[decaySite];
    const cavity = entry?.cavities?.[decaySite];
    if (!entry || !entry.group.visible) {
      if (spot) spot.visible = false;
      if (cavity) cavity.visible = false;
      return;
    }
    entry.group.getWorldQuaternion(faceQuat);
    entry.group.getWorldPosition(facePoint);
    faceNormal.set(0, 0, 1).applyQuaternion(faceQuat);
    faceDir.copy(camera.position).sub(facePoint).normalize();
    // Interproximal sites face up to ~35 degrees away from the buccal normal.
    const facing = faceNormal.dot(faceDir) > -0.14;
    if (decayStage === 1 && spot) spot.visible = facing;
    if (decayStage >= 2 && cavity) cavity.visible = facing;
  }

  // Picking -------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDown = null;
  let lastPointer = { x: 0, y: 0 };
  let needPick = false;

  function setPointer(e) {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    lastPointer = { x: e.clientX, y: e.clientY };
  }

  function pick() {
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([
      ...toothGroups.filter((t) => t.group.visible).map((t) => t.group),
      ...occ.filter((o) => o.visible),
    ], true);
    if (!hits.length) return null;
    const first = hits[0];
    if (first.object.userData.gum) {
      const normal = first.face
        ? first.face.normal.clone().transformDirection(first.object.matrixWorld).normalize()
        : new THREE.Vector3(0, 0, 1);
      const point = first.point.clone();
      return {
        gum: first.object.userData.gum,
        arch: first.object.userData.gum,
        point,
        normal,
        local: mouthRoot.worldToLocal(point.clone()),
      };
    }
    let o = first.object;
    while (o && !o.userData.def && o !== mouthRoot) o = o.parent;
    return o?.userData.def ? byFdi[o.userData.def.fdi] : null;
  }

  function handleMove(e) {
    setPointer(e);
    needPick = true;
  }

  function handleDown(e) {
    pointerDown = { x: e.clientX, y: e.clientY };
    camAnim = null;
  }

  function handleUp(e) {
    if (!pointerDown) return;
    const dx = e.clientX - pointerDown.x;
    const dy = e.clientY - pointerDown.y;
    pointerDown = null;
    if (dx * dx + dy * dy > 36) return;
    setPointer(e);
    const hit = pick();
    if (hit?.gum) {
      if (callbacks.onGum) callbacks.onGum(hit);
    } else if (hit) {
      select(hit.def, true);
    } else if (callbacks.onBackground) {
      callbacks.onBackground();
    }
  }

  canvas.addEventListener('pointermove', handleMove);
  canvas.addEventListener('pointerdown', handleDown);
  canvas.addEventListener('pointerup', handleUp);

  // Camera tween
  let camAnim = null;
  controls.addEventListener('start', () => { camAnim = null; });

  function flyTo(position, target, duration = 950) {
    camAnim = {
      t: 0, duration,
      fromPos: camera.position.clone(), toPos: position.clone(),
      fromTarget: controls.target.clone(), toTarget: target.clone(),
    };
  }

  function select(def, fly) {
    if (callbacks.onHover) callbacks.onHover(null, 0, 0);
    selected = def ? byFdi[def.fdi]?.def ?? null : null;
    lesionFdi = selected ? selected.fdi : null;
    decaySite = 0;
    refreshHighlights();
    applyDecayVisuals();
    if (def && fly) focusTooth(def);
    if (callbacks.onSelect) callbacks.onSelect(selected);
  }

  function focusTooth(def) {
    const entry = byFdi[def.fdi];
    if (!entry || !entry.group.visible) return;
    const target = new THREE.Vector3(0, def.crownH * 0.5, 0);
    entry.group.localToWorld(target);
    const n = new THREE.Vector3(entry.base.nx, 0, entry.base.nz).normalize();
    const up = def.arch === 'upper' ? -1 : 1;
    const pos = target.clone()
      .add(n.multiplyScalar(3.1))
      .add(new THREE.Vector3(0, up * 0.85 + 0.35, 0));
    // Keep the focused tooth clear of the desktop info panel.
    if (window.innerWidth >= 980) {
      const forward = target.clone().sub(pos).normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
      pos.add(right.multiplyScalar(1.25));
    }
    flyTo(pos, target);
  }

  function resetView(fly = true) {
    select(null, false);
    if (fly) flyTo(HOME_POS, HOME_TARGET, 1000);
    else { camera.position.copy(HOME_POS); controls.target.copy(HOME_TARGET); controls.update(); }
  }

  function homeView(duration = 900) {
    flyTo(HOME_POS, HOME_TARGET, duration);
  }

  function wisdomView() {
    const second = byFdi['37'];
    const third = byFdi['38'];
    if (!second || !third) return;
    const a = new THREE.Vector3(0, second.def.crownH * 0.5, 0);
    second.group.localToWorld(a);
    const b = new THREE.Vector3(0, third.def.crownH * 0.5, 0);
    third.group.localToWorld(b);
    const target = a.clone().add(b).multiplyScalar(0.5);
    const pos = target.clone().add(new THREE.Vector3(5.6, 1.35, 1.2));
    if (window.innerWidth >= 980) {
      const forward = target.clone().sub(pos).normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
      pos.add(right.multiplyScalar(1.2));
    }
    flyTo(pos, target, 1100);
  }

  function setQuadrant(q) {
    quadrant = q;
    refreshHighlights();
  }

  function defaultGumPoint() {
    const point = new THREE.Vector3(mouthRoot.position.x, 1.57, 3.86);
    return {
      gum: 'upper', arch: 'upper', point,
      normal: new THREE.Vector3(0, 0.04, 1).normalize(),
      local: mouthRoot.worldToLocal(point.clone()),
    };
  }

  function setGumMode(on) {
    gumMode = on;
    if (!on) Object.values(gumLesions).forEach((m) => { m.visible = false; });
  }

  function showGumCondition(condition, point, normal) {
    Object.values(gumLesions).forEach((m) => { m.visible = false; });
    if (!point || condition === 'healthy' || !gumLesions[condition]) return;
    const mesh = gumLesions[condition];
    const p = mouthRoot.worldToLocal(point.clone());
    gumNormal.copy(normal).normalize();
    mesh.position.copy(p).addScaledVector(gumNormal, 0.020);
    // Keep the lesion upright on the gum: Y follows the ridge, X runs along it.
    const up = gumUp.clone().projectOnPlane(gumNormal);
    if (up.lengthSq() < 1e-4) up.set(0, 0, 1);
    up.normalize();
    gumRight.crossVectors(up, gumNormal).normalize();
    gumBasis.makeBasis(gumRight, up, gumNormal);
    mesh.quaternion.setFromRotationMatrix(gumBasis);
    mesh.visible = true;
  }

  let hiddenUpperState = null;
  function setWisdom(on) {
    wisdomOn = on;
    if (on) {
      hiddenUpperState = { gum: upperGum.visible };
      upperGum.visible = false;
    } else if (hiddenUpperState) {
      upperGum.visible = hiddenUpperState.gum;
      hiddenUpperState = null;
    }
    toothGroups.forEach((e) => {
      if (e.def.index >= 7) {
        const baseZ = e.def.arch === 'upper' ? Math.PI : 0;
        // Local +X points distally on the left and mesially on the right, so
        // the signs mirror to make both third molars lean toward the 2nd molar.
        const dir = e.def.side === 'left' ? 1 : -1;
        e.group.rotation.z = baseZ + (on ? dir * 0.7 : 0);
        e.group.rotation.x = 0;
      }
    });
    applyAge(age);
  }

  function setDecaySite(n) {
    decaySite = ((n % 3) + 3) % 3;
    applyDecayVisuals();
    return decaySite;
  }

  function cycleDecaySite(dir) {
    setDecaySite(decaySite + dir);
    const entry = lesionFdi ? byFdi[lesionFdi] : null;
    return {
      index: decaySite,
      total: 3,
      label: entry?.lesionLabels?.[decaySite] ?? 'Common cavity area',
    };
  }

  function setDecay(on) {
    decayOn = on;
    applyDecayVisuals();
  }

  function setDecayStage(n) {
    decayStage = n;
    applyDecayVisuals();
  }

  function setAutoRotate(on) {
    controls.autoRotate = on;
  }

  // Resize + loop
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    mouthRoot.position.x = w >= 1100 ? -1.15 : 0;
  }
  window.addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  let hoverFrame = 0;

  function render() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (needPick) {
      needPick = false;
      const hit = pick();
      const def = hit && !hit.gum ? hit.def : null;
      const changed = (def?.fdi ?? null) !== (hovered?.fdi ?? null);
      hovered = def;
      if (changed) {
        refreshHighlights();
        if (callbacks.onHover) callbacks.onHover(def, lastPointer.x, lastPointer.y);
      }
      canvas.style.cursor = def || (hit?.gum && gumMode) ? 'pointer' : 'grab';
    }

    if (callbacks.onHoverMove && hovered) callbacks.onHoverMove(lastPointer.x, lastPointer.y);

    if (camAnim) {
      camAnim.t += dt * 1000;
      const k = Math.min(1, camAnim.t / camAnim.duration);
      const e = easeInOut(k);
      camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, e);
      controls.target.lerpVectors(camAnim.fromTarget, camAnim.toTarget, e);
      if (k >= 1) camAnim = null;
    }

    controls.update();
    updateLesionFacing();
    renderer.render(scene, camera);
    requestAnimationFrame(render);
  }

  const q = new URLSearchParams(location.search);
  const ageParam = parseFloat(q.get('age'));
  applyAge(Number.isFinite(ageParam) ? ageParam : age);
  if (q.get('teeth') === '0') {
    const hide = () => toothGroups.forEach((e) => { e.group.visible = false; });
    hide();
  }
  if (q.get('view') === 'top') {
    camera.position.set(0, 13, 6.5);
    controls.target.set(0, 0, 0.8);
    controls.update();
  } else if (q.get('view') === 'side') {
    camera.position.set(11, 2.4, 4.2);
    controls.target.set(0, 0.2, -0.2);
    controls.update();
  }
  requestAnimationFrame(render);

  return {
    setAge: applyAge,
    getAge: () => age,
    getCounts: () => ({ ...counts }),
    select,
    resetView,
    homeView,
    wisdomView,
    setQuadrant,
    defaultGumPoint,
    setGumMode,
    showGumCondition,
    setWisdom,
    setDecay,
    setDecayStage,
    setDecaySite,
    cycleDecaySite,
    setAutoRotate,
    getTooth: (fdi) => byFdi[fdi],
    focusTooth,
    getMeshes: () => toothGroups.map((t) => t.group),
    canvas,
    camera,
    controls,
    scene,
  };
}
