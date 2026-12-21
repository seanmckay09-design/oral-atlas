import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js?v=10';
import { createAnatomyTooth, createAnatomySlice } from './geometry.js?v=10';
import { PERMANENT_TEETH } from './data.js?v=10';

export const ANATOMY_LAYERS = [
  {
    key: 'enamel', group: 'enamel', name: 'Enamel', meta: 'Outer shell', color: '#f6f0e3',
    title: 'Enamel — the shield',
    body: 'The hardest tissue in the body, about 96% mineral. Enamel has no living cells, so it cannot repair itself. Acid made by plaque dissolves it; fluoride helps rebuild the minerals before a hole forms.',
  },
  {
    key: 'dentin', group: 'dentin', name: 'Dentin', meta: 'Under the enamel', color: '#e5c48d',
    title: 'Dentin — the layer beneath',
    body: 'Softer than enamel and pale yellow. Microscopic tubules run through it and connect to the nerve, which is why a cavity that reaches dentin can feel sharp or cold. Decay moves faster here than in enamel.',
  },
  {
    key: 'pulp', group: 'pulp', name: 'Pulp', meta: 'Living core', color: '#c45760',
    title: 'Pulp — nerves and blood vessels',
    body: 'The living centre of the tooth. It senses temperature and pressure and keeps the dentin supplied with fluid. If bacteria reach the pulp, the tooth can become painful and may need root canal treatment.',
  },
  {
    key: 'canal', group: 'pulp', name: 'Root canal', meta: 'Inside the root', color: '#9c3d4a',
    title: 'Root canal — down the root',
    body: 'The narrow channel that carries the pulp from the crown to the tip of the root, where blood vessels enter. Root canal treatment removes infected tissue from this space, then cleans and seals it.',
  },
  {
    key: 'gum', group: 'gum', name: 'Gum', meta: 'The seal', color: '#c47e7b',
    title: 'Gum — the seal around the tooth',
    body: 'Healthy gums are firm and pink and sit snug against the neck of each tooth. Plaque at this margin causes inflammation: gums that bleed when brushed. Daily cleaning keeps the seal intact.',
  },
];

export function initAnatomy({ modal, canvas, layerList, layerDetail, closeBtn }) {
  let initialized = false;
  let renderer, scene, camera, controls, group, sliceGroup, layerGroups = [];
  let mode = 'side';
  let current = 'enamel';
  let raf = null;

  function build() {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(34, 1, 0.05, 50);
    camera.position.set(1.7, 0.55, 5.4);

    controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.05, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 3.2;
    controls.maxDistance = 9;
    controls.minPolarAngle = 0.65;
    controls.maxPolarAngle = 2.25;
    controls.minAzimuthAngle = -1.05;
    controls.maxAzimuthAngle = 1.05;
    controls.rotateSpeed = 0.55;
    controls.update();

    scene.add(new THREE.HemisphereLight(0xeef5ff, 0x3a2422, 1.0));
    const key = new THREE.DirectionalLight(0xfff2df, 2.4);
    key.position.set(3, 5, 6);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xa9c8ff, 0.9);
    fill.position.set(-5, 1, 3);
    scene.add(fill);
    const top = new THREE.DirectionalLight(0xfff4e2, 0.85);
    top.position.set(0, 9, 1);
    scene.add(top);
    const rim = new THREE.DirectionalLight(0xffa98f, 1.3);
    rim.position.set(0, 2, -5);
    scene.add(rim);

    const def = PERMANENT_TEETH.find((t) => t.fdi === '11');
    const built = createAnatomyTooth(def);
    group = built.group;
    group.scale.setScalar(1.02);
    group.position.y = 0.01;
    group.rotation.y = 0.34;
    scene.add(group);

    const slice = createAnatomySlice(def);
    sliceGroup = slice.group;
    sliceGroup.visible = false;
    scene.add(sliceGroup);
    layerGroups = ['enamel', 'dentin', 'pulp', 'gum'].flatMap((key) => [
      { key, group: built.layers[key] },
      { key, group: slice.layers[key] },
    ]);

    modal.querySelectorAll('.anatomy-mode').forEach((b) => {
      b.addEventListener('click', () => setMode(b.dataset.mode));
    });

    buildLayerList();
    selectLayer('enamel');
    setMode('side');

    const loop = () => {
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();
    resize();
    initialized = true;
  }

  function buildLayerList() {
    layerList.innerHTML = '';
    ANATOMY_LAYERS.forEach((l) => {
      const b = document.createElement('button');
      b.className = 'layer-btn';
      b.dataset.key = l.key;
      b.innerHTML = `<span class="swatch" style="background:${l.color}"></span>
        <span class="lname">${l.name}</span><span class="lmeta">${l.meta}</span>`;
      b.addEventListener('click', () => selectLayer(l.key));
      layerList.appendChild(b);
    });
  }

  function selectLayer(key) {
    const item = ANATOMY_LAYERS.find((l) => l.key === key) ?? ANATOMY_LAYERS[0];
    current = item.key;
    [...layerList.children].forEach((b) => b.classList.toggle('active', b.dataset.key === item.key));
    layerDetail.innerHTML = `<h3>${item.title}</h3><p>${item.body}</p>`;
    layerGroups.forEach(({ key, group: g }) => {
      const active = key === item.group;
      g.traverse((o) => {
        if (!o.isMesh) return;
        o.material.transparent = true;
        o.material.opacity = active ? 1 : 0.18;
        o.material.depthWrite = active;
        if (o.material.emissive) {
          o.material.emissive.setHex(active ? 0x0d241e : 0x000000);
          o.material.emissiveIntensity = active ? 0.6 : 0;
        }
      });
    });
  }

  function setMode(next) {
    mode = next === 'top' ? 'top' : 'side';
    group.visible = mode === 'side';
    sliceGroup.visible = mode === 'top';
    if (mode === 'top') {
      camera.position.set(0.82, 3.85, 0.82);
      controls.target.set(0, -0.02, 0);
      controls.minPolarAngle = 0.12;
      controls.maxPolarAngle = 1.55;
    } else {
      camera.position.set(1.7, 0.55, 5.4);
      controls.target.set(0, 0.05, 0);
      controls.minPolarAngle = 0.65;
      controls.maxPolarAngle = 2.25;
    }
    controls.update();
    const title = modal.querySelector('#anatomyTitle');
    const lead = modal.querySelector('#anatomyLead');
    if (title) title.textContent = mode === 'top' ? 'A slice through the crown' : 'Inside a tooth';
    if (lead) {
      lead.textContent = mode === 'top'
        ? 'Looking down through the enamel, dentin and pulp. Select a layer to light it; the outer rim is gum.'
        : 'An incisor cut in half, from crown to root. Select a layer to see what it does.';
    }
    modal.querySelectorAll('.anatomy-mode').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
      b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    });
  }

  function resize() {
    if (!renderer) return;
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function open() {
    modal.hidden = false;
    if (!initialized) build();
    requestAnimationFrame(() => {
      resize();
      controls.update();
    });
  }

  function close() {
    modal.hidden = true;
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    if (initialized) {
      const loop = () => {
        if (modal.hidden) return;
        controls.update();
        renderer.render(scene, camera);
        raf = requestAnimationFrame(loop);
      };
      // restart only on next open
    }
  }

  function restartRender() {
    if (!initialized || raf) return;
    const loop = () => {
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  window.addEventListener('resize', () => { if (!modal.hidden) resize(); });

  return {
    open() { open(); restartRender(); },
    close,
    isOpen: () => !modal.hidden,
  };
}
