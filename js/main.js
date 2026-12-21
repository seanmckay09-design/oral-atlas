import { createOralScene } from './scene.js?v=10';
import { TYPE_INFO, QUADRANT_LABEL, PERMANENT_TEETH, toothNumber } from './data.js?v=10';
import { initAnatomy } from './anatomy.js?v=10';

const EMBED = new URLSearchParams(location.search).get('embed') === '1';
if (EMBED) document.body.classList.add('embed');

const $ = (s) => document.querySelector(s);
const canvas = $('#scene');
const panel = $('#infoPanel');
const panelBody = $('#panelBody');
const panelEyebrow = $('#panelEyebrow');
const carePanel = $('#carePanel');
const careBody = $('#careBody');
const ageRange = $('#ageRange');
const ageValue = $('#ageValue');
const ageUnit = $('#ageUnit');
const ageStage = $('#ageStage');
const babyCount = $('#babyCount');
const adultCount = $('#adultCount');
const playBtn = $('#playBtn');
const hoverTip = $('#hoverTip');
const decayCard = $('#decayCard');
const decayBtn = $('#decayBtn');

const homeBtn = document.getElementById('homeBtn');
if (homeBtn) {
  homeBtn.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    window.location.assign(window.location.pathname + '?v=10');
  });
}

let playing = false;
let playStart = 0;
let playAge = 12;
let playRaf = null;
let currentTooth = null;
let mode = 'explore';
let gumActive = false;
let wisdomActive = false;
let gumHit = null;
let gumCondition = 'gingivitis';
let gumSelection = 'Upper front gum';

function formatAge(age) {
  if (age < 2) {
    const months = Math.round(age * 12);
    return { value: months, unit: months === 1 ? 'month' : 'months' };
  }
  const years = Math.floor(age + 0.001);
  return { value: years, unit: years === 1 ? 'year' : 'years' };
}

function stageFor(age, counts) {
  if (counts.primary === 0 && counts.permanent === 0) return 'No teeth yet';
  if (counts.primary > 0 && counts.permanent > 0) return 'Mixed dentition';
  if (counts.primary > 0) return 'Baby teeth only';
  return 'Adult dentition';
}

function updateTimelineUI(age, counts) {
  const { value, unit } = formatAge(age);
  ageValue.textContent = value;
  ageUnit.textContent = unit;
  ageStage.textContent = stageFor(age, counts);
  babyCount.textContent = counts.primary;
  adultCount.textContent = counts.permanent;
  ageRange.value = String(age);
  ageRange.style.setProperty('--p', `${(age / 21) * 100}%`);
  document.querySelectorAll('.presets button').forEach((b) => {
    b.classList.toggle('active', Math.abs(parseFloat(b.dataset.age) - age) < 0.6);
  });
}

function setAge(age, fromPlay = false) {
  const clamped = Math.max(0, Math.min(21, age));
  playAge = clamped;
  scene.setAge(clamped);
  if (!fromPlay) stopPlay();
}

// Scene ------------------------------------------------------------------
const scene = createOralScene(canvas, {
  onAge: (age, counts) => updateTimelineUI(age, counts),
  onSelect: (def) => {
    currentTooth = def;
    const label = document.getElementById('decayTooth');
    if (label) label.textContent = def ? def.name : 'No tooth selected';
    if (mode === 'decay') {
      panel.hidden = true;
      carePanel.hidden = true;
      decayCard.hidden = false;
      return;
    }
    if (mode === 'gums' || mode === 'wisdom') return;
    if (mode === 'care' || mode === 'anatomy') {
      setMode('explore');
      return;
    }
    renderTooth(def);
    showInfoPanel();
  },
  onBackground: () => {
    currentTooth = null;
    scene.select(null, false);
    const label = document.getElementById('decayTooth');
    if (label) label.textContent = 'No tooth selected';
    if (mode === 'explore') {
      renderOverview();
setTimeout(() => document.getElementById('reveal')?.remove(), 3500);
      showInfoPanel();
    } else if (mode === 'decay') {
      panel.hidden = true;
      carePanel.hidden = true;
      decayCard.hidden = false;
    }
  },
  onGum: (hit) => {
    gumHit = hit;
    gumSelection = gumLabel(hit);
    if (mode !== 'gums') setMode('gums');
    else {
      renderGumPanel();
      applyGum();
    }
  },
  onHover: (def, x, y) => {
    if (!def) {
      hoverTip.hidden = true;
      return;
    }
    hoverTip.textContent = def.shortName + (def.isPrimary ? ' · baby tooth' : '');
    hoverTip.hidden = false;
    moveTip(x, y);
  },
  onHoverMove: (x, y) => { if (!hoverTip.hidden) moveTip(x, y); },
});


function moveTip(x, y) {
  const pad = 12;
  const w = hoverTip.offsetWidth || 120;
  const h = hoverTip.offsetHeight || 28;
  let left = x + 16;
  let top = y;
  if (left + w > window.innerWidth - pad) left = x - w - 16;
  top = Math.max(40, Math.min(window.innerHeight - 40, top));
  hoverTip.style.left = `${left}px`;
  hoverTip.style.top = `${top}px`;
}

// Timeline interactions ---------------------------------------------------
ageRange.addEventListener('input', () => {
  stopPlay();
  setAge(parseFloat(ageRange.value));
});

document.querySelectorAll('.presets button, .track-marks span').forEach((el) => {
  el.addEventListener('click', () => setAge(parseFloat(el.dataset.age)));
});

playBtn.addEventListener('click', () => {
  if (playing) stopPlay();
  else startPlay();
});

function startPlay() {
  if (playAge >= 20.95) playAge = 0;
  playing = true;
  playBtn.classList.add('playing');
  playStart = performance.now();
  const startAt = playAge;
  const step = (now) => {
    if (!playing) return;
    const t = (now - playStart) / 1000;
    const next = Math.min(21, startAt + t * 0.95);
    scene.setAge(next);
    if (next >= 21) {
      playing = false;
      playBtn.classList.remove('playing');
      playAge = 21;
      return;
    }
    playRaf = requestAnimationFrame(step);
  };
  playRaf = requestAnimationFrame(step);
}

function stopPlay() {
  playing = false;
  playBtn.classList.remove('playing');
  if (playRaf) cancelAnimationFrame(playRaf);
  playRaf = null;
}

// Info panel --------------------------------------------------------------
function showInfoPanel() {
  if (!['explore', 'gums', 'wisdom'].includes(mode)) return;
  panel.classList.remove('collapsed');
  panel.hidden = false;
  carePanel.hidden = true;
  decayCard.hidden = true;
}

function renderOverview() {
  panelEyebrow.textContent = 'Dentition overview';
  panelBody.innerHTML = `
    <h2>Two sets.<br><em>One mouth.</em></h2>
    <p class="lead">Baby teeth start around 6 months. Adult teeth arrive from about 6 years to the early 20s, replacing the front teeth while new molars appear at the back.</p>
    <div class="stat-grid">
      <div><b>20</b><span>Baby teeth</span></div>
      <div><b>32</b><span>Adult teeth</span></div>
      <div><b>~6 mo</b><span>First tooth</span></div>
      <div><b>17–21</b><span>Wisdom teeth</span></div>
    </div>
    <ul class="legend-list">
      <li><span class="dot baby"></span> Baby teeth — smaller, with thinner enamel</li>
      <li><span class="dot cream"></span> Adult teeth — from age 6 onward</li>
      <li><span class="dot mint"></span> Highlighted tooth or brushing quadrant</li>
    </ul>
    <p class="panel-note">Click any tooth for its name, timing and care notes. Scrub the age slider to watch the dentition change, or open the timeline from birth to 21.</p>
  `;
}

function renderTooth(def) {
  if (!def) return renderOverview();
  panelEyebrow.textContent = def.isPrimary ? 'Baby tooth' : 'Permanent tooth';
  const info = TYPE_INFO[def.type];
  const successor = def.isPrimary
    ? PERMANENT_TEETH.find((t) => t.arch === def.arch && t.side === def.side && t.index === def.index)
    : null;
  const rootLabel = def.roots === 1 ? '1 root' : `${def.roots} roots`;
  panelBody.innerHTML = `
    <div class="tooth-head">
      <div class="fdi-badge ${def.isPrimary ? 'baby' : ''}">${toothNumber(def)}</div>
      <div>
        <h2>${def.name}</h2>
        <div class="tooth-sub">${info.label} · ${QUADRANT_LABEL[def.quadrant]}</div>
      </div>
    </div>
    <div class="spec-grid">
      <div><span>Erupts</span><b>${def.erLabel}</b></div>
      <div><span>${def.isPrimary ? 'Sheds' : 'Roots'}</span><b>${def.isPrimary ? def.shedLabel : rootLabel}</b></div>
      <div><span>Tooth number</span><b>${toothNumber(def)}</b></div>
    </div>
    <div class="panel-section">
      <h3>What it does</h3>
      <p>${info.role}</p>
    </div>
    <div class="panel-section">
      <h3>Care notes</h3>
      <div class="care-box"><p>${info.care}</p></div>
    </div>
    ${successor ? `<div class="panel-section"><h3>What comes next</h3><p>This baby tooth usually falls out around <b>${def.shedLabel}</b>. The ${successor.name} is developing in the jaw underneath and takes its place.</p></div>` : ''}
    <div class="fact-box"><b>Did you know</b>${def.note}</div>
  `;
}

$('#closePanel').addEventListener('click', () => {
  panel.classList.toggle('collapsed');
  const collapsed = panel.classList.contains('collapsed');
  $('#closePanel').setAttribute('aria-label', collapsed ? 'Show panel' : 'Hide panel');
});
panel.querySelector('.panel-top').addEventListener('dblclick', () => panel.classList.toggle('collapsed'));

// Rail --------------------------------------------------------------------
$('#resetBtn').addEventListener('click', () => {
  if (mode === 'wisdom') scene.wisdomView();
  else scene.resetView(true);
});
$('#spinBtn').addEventListener('click', (e) => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', String(on));
  scene.setAutoRotate(on);
});

let decayOn = false;
let decayStage = 1;
const DECAY_TEXT = [
  'Enamel is intact. Saliva minerals, fluoride and brushing keep the surface strong.',
  'Acid has pulled minerals out of enamel, leaving a chalky white spot. Fluoride can still reverse damage at this stage.',
  'The damage has broken through enamel into softer dentin. A dentist would clean the area and place a filling.',
  'Bacteria have reached the pulp, where nerves and blood vessels sit. This usually needs root canal treatment or extraction.',
];

document.querySelectorAll('.stage-dot').forEach((b) => {
  b.addEventListener('click', () => {
    decayStage = parseInt(b.dataset.stage, 10);
    scene.setDecayStage(decayStage);
    document.querySelectorAll('.stage-dot').forEach((x) => x.classList.toggle('active', x === b));
    $('#decayDesc').textContent = DECAY_TEXT[decayStage];
    if (!currentTooth) {
      toast('Pick a tooth first; the stage will appear exactly there.');
    } else if (decayStage === 3) {
      toast('Stage 3: infection has reached the pulp. This is when a toothache usually starts.');
    }
  });
});
$('#decayDesc').textContent = DECAY_TEXT[decayStage];

// Toast -------------------------------------------------------------------
let toastTimer = null;
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3800);
}

// Anatomy -----------------------------------------------------------------
const anatomy = initAnatomy({
  modal: $('#anatomyModal'),
  canvas: $('#anatomyCanvas'),
  layerList: $('#layerList'),
  layerDetail: $('#layerDetail'),
  closeBtn: $('#closeAnatomy'),
});

// Learning modes -----------------------------------------------------------
const GUM_LABEL = {
  healthy: 'Healthy',
  gingivitis: 'Gingivitis',
  periodontitis: 'Periodontitis',
  canker: 'Canker sore',
};
const GUM_TEXT = {
  healthy: {
    title: 'Healthy gums',
    body: 'Firm, coral-pink tissue with a thin margin that hugs each tooth. Brushing and flossing should not make healthy gums bleed.',
    note: 'Bleeding is a sign of inflammation, not a normal part of brushing.',
  },
  gingivitis: {
    title: 'Gingivitis — the reversible stage',
    body: 'Plaque at the gumline makes the margin red, swollen and quick to bleed. The bone and the attachment are still intact, so daily brushing and flossing can usually reverse it within a few weeks.',
    note: 'If bleeding lasts more than two weeks, have a dentist look at it.',
  },
  periodontitis: {
    title: 'Periodontitis — deeper damage',
    body: 'Inflammation spreads below the gumline. The gum pulls away, pockets form, and the bone that holds the tooth can be lost. It is often painless until teeth start to loosen.',
    note: 'This needs professional treatment; a toothbrush cannot clean a deep pocket.',
  },
  canker: {
    title: 'Canker sore — a shallow ulcer',
    body: 'A round white or yellow ulcer with a red halo, usually on the inside of the lip, cheek or gum. Most heal in one to two weeks. Canker sores are not cold sores and are not contagious.',
    note: 'Avoid spicy or acidic food. See a dentist if a sore lasts more than three weeks or keeps returning.',
  },
};

function gumLabel(hit) {
  const x = hit?.local?.x ?? 0;
  const z = hit?.local?.z ?? 2;
  const side = Math.abs(x) < 0.35 ? '' : x < 0 ? 'right ' : 'left ';
  const zone = z > 2.1 ? 'front' : z > 0.1 ? 'side' : 'back';
  const arch = hit?.arch === 'lower' ? 'Lower' : 'Upper';
  return `${arch} ${side}${zone} gum`.replace(/\s+/g, ' ').trim();
}

function applyGum() {
  const hit = gumHit || scene.defaultGumPoint();
  if (!hit) return;
  scene.showGumCondition(gumCondition, hit.point, hit.normal, hit.gum || hit.arch);
}

function renderGumPanel() {
  panelEyebrow.textContent = 'Gum health';
  const info = GUM_TEXT[gumCondition];
  panelBody.innerHTML = `
    <h2>Gums tell you<br><em>early.</em></h2>
    <p class="lead">Click any part of the gums to place a spot, then choose what it looks like.</p>
    <p class="gum-place">${gumSelection}</p>
    <div class="gum-actions">
      ${Object.entries(GUM_LABEL).map(([key, label]) => `<button class="gum-action ${gumCondition === key ? 'active' : ''}" data-gum="${key}">${label}</button>`).join('')}
    </div>
    <div class="panel-section">
      <h3>${info.title}</h3>
      <p>${info.body}</p>
    </div>
    <div class="fact-box"><b>Remember</b>${info.note}</div>
    <p class="panel-note">Visual demo, not a diagnosis. Bleeding gums, swelling, or a sore that will not heal needs a dentist.</p>
  `;
  panelBody.querySelectorAll('.gum-action').forEach((b) => {
    b.addEventListener('click', () => {
      gumCondition = b.dataset.gum;
      renderGumPanel();
      applyGum();
    });
  });
}

function renderWisdomPanel() {
  panelEyebrow.textContent = 'Wisdom teeth';
  panelBody.innerHTML = `
    <h2>When wisdom teeth<br><em>come in crooked.</em></h2>
    <p class="lead">Third molars are the last teeth to arrive, often with little room. Many tilt forward, stay partly under the gum, or press against the second molar.</p>
    <ul class="article-list">
      <li><b>The trap.</b> A tilted crown leaves a narrow pocket behind the second molar where food and plaque collect.</li>
      <li><b>Hard to clean.</b> A brush barely reaches that pocket. Floss and interdental brushes help, but an impacted tooth can still stay dirty.</li>
      <li><b>Why it hurts.</b> Trapped food and bacteria inflame the gum flap over the tooth (pericoronitis). That causes swelling, throbbing pain, bad breath, or decay in the neighbouring tooth.</li>
      <li><b>What dentists do.</b> If the tooth is impacted, infected, or damaging the second molar, removal is often recommended.</li>
    </ul>
    <div class="fact-box"><b>In this model</b>The upper jaw is hidden so you can see the lower back teeth from above. The lower wisdom tooth is tilted forward to show a common impaction; rotate the view to see the pocket behind it.</div>
    <p class="panel-note">Educational model, not a diagnosis. Wisdom-tooth pain needs a dentist.</p>
  `;
}

function setMode(next) {
  if (!next) next = 'explore';
  mode = next;
  document.querySelectorAll('.topic-btn[data-topic]').forEach((b) => {
    const on = b.dataset.topic === next;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });

  if (next !== 'decay' && decayOn) {
    decayOn = false;
    scene.setDecay(false);
  }
  if (next !== 'gums' && gumActive) {
    gumActive = false;
    scene.setGumMode(false);
  }
  if (next !== 'wisdom' && wisdomActive) {
    wisdomActive = false;
    scene.setWisdom(false);
  }
  if (next !== 'anatomy') anatomy.close();
  if (next !== 'wisdom') scene.homeView(800);

  carePanel.hidden = true;
  decayCard.hidden = true;
  panel.classList.remove('collapsed');

  if (next === 'explore') {
    panel.hidden = false;
    if (currentTooth) renderTooth(currentTooth);
    else renderOverview();
    showInfoPanel();
  } else if (next === 'care') {
    panel.hidden = true;
    renderCare();
  } else if (next === 'anatomy') {
    panel.hidden = true;
    anatomy.open();
  } else if (next === 'decay') {
    panel.hidden = true;
    decayCard.hidden = false;
    decayOn = true;
    scene.setDecay(true);
    scene.setDecayStage(decayStage);
    const label = document.getElementById('decayTooth');
    if (label) label.textContent = currentTooth ? currentTooth.name : 'No tooth selected';
    toast(currentTooth
      ? `Plaque is on every tooth. ${currentTooth.shortName} is showing stage ${decayStage}.`
      : 'Plaque is on every tooth. Click one to apply the selected stage.');
  } else if (next === 'gums') {
    panel.hidden = false;
    gumActive = true;
    scene.setGumMode(true);
    if (!gumHit) gumHit = scene.defaultGumPoint();
    if (gumHit) gumSelection = gumLabel(gumHit);
    renderGumPanel();
    applyGum();
  } else if (next === 'wisdom') {
    panel.hidden = false;
    wisdomActive = true;
    scene.setWisdom(true);
    setAge(19);
    renderWisdomPanel();
    const third = PERMANENT_TEETH.find((t) => t.fdi === '38');
    if (third) {
      scene.select(third, false);
      scene.wisdomView();
    }
  }
}

$('#exploreBtn').addEventListener('click', () => setMode('explore'));
$('#careBtn').addEventListener('click', () => setMode(mode === 'care' ? 'explore' : 'care'));
$('#anatomyBtn').addEventListener('click', () => setMode(mode === 'anatomy' ? 'explore' : 'anatomy'));
$('#decayBtn').addEventListener('click', () => setMode(mode === 'decay' ? 'explore' : 'decay'));
$('#gumsBtn').addEventListener('click', () => setMode(mode === 'gums' ? 'explore' : 'gums'));
$('#wisdomBtn').addEventListener('click', () => setMode(mode === 'wisdom' ? 'explore' : 'wisdom'));
$('#closeDecay').addEventListener('click', () => setMode('explore'));
$('#closeAnatomy').addEventListener('click', () => setMode('explore'));
$('#anatomyModal').addEventListener('click', (e) => {
  if (e.target === $('#anatomyModal')) setMode('explore');
});
// Escape closes overlays
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    anatomy.close();
    setMode('explore');
    if (panel.classList.contains('collapsed')) panel.classList.remove('collapsed');
    return;
  }
  if (mode !== 'decay' || decayStage < 2) return;
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (!currentTooth) { toast('Pick a tooth first.'); return; }
  e.preventDefault();
  const info = scene.cycleDecaySite(e.key === 'ArrowRight' ? 1 : -1);
  toast(`Cavity area ${info.index + 1} of ${info.total} · ${info.label}`);
});

// Mobile default
if (window.innerWidth < 720) panel.classList.add('collapsed');

renderOverview();

// Care guide --------------------------------------------------------------
const QUADS = [
  { key: 'UR', label: 'Upper right' },
  { key: 'UL', label: 'Upper left' },
  { key: 'LL', label: 'Lower left' },
  { key: 'LR', label: 'Lower right' },
];
const CIRC = 289;

const CARE = {
  brush: () => `
    <p class="lead">Two minutes. Four quadrants. Thirty seconds each — the timer will light up the teeth you should be on.</p>
    <div class="timer-wrap">
      <div class="timer-ring">
        <svg viewBox="0 0 104 104" aria-hidden="true">
          <circle class="bg-circle" cx="52" cy="52" r="46"></circle>
          <circle class="fg-circle" id="ringCircle" cx="52" cy="52" r="46"></circle>
        </svg>
        <div class="timer-time"><span id="timerTime">2:00</span><small>2 min</small></div>
      </div>
      <div class="timer-side">
        <span class="eyebrow">Now brushing</span>
        <div class="timer-quadrant" id="timerQuad">Ready when you are</div>
        <div class="timer-btns">
          <button class="mini-btn primary" id="timerStart">Start</button>
          <button class="mini-btn" id="timerReset">Reset</button>
        </div>
      </div>
    </div>
    <div class="quad-grid" id="quadGrid">
      <div data-q="UR">Upper right</div><div data-q="UL">Upper left</div>
      <div data-q="LL">Lower left</div><div data-q="LR">Lower right</div>
    </div>
    <div class="care-section-title">The routine</div>
    <ol class="checklist">
      <li><span class="num">1</span><span>Hold a soft brush at <b>45°</b> to the gumline. Short, gentle circles — pressure should never hurt.</span></li>
      <li><span class="num">2</span><span>Work tooth by tooth, outside then inside, including the chewing tops and the very last molars.</span></li>
      <li><span class="num">3</span><span>Use the brush tip on the inside of the lower front teeth, where tartar hides.</span></li>
      <li><span class="num">4</span><span>Brush last thing at night and one other time each day. That is the whole secret.</span></li>
    </ol>
    <p class="myth"><b>Spit, don’t rinse.</b> Rinsing after brushing washes the fluoride off. Spit once and leave the rest on your teeth.</p>
  `,
  floss: `
    <p class="lead">Brushing reaches the front, back and top of each tooth. Floss reaches the two sides that touch.</p>
    <ol class="checklist">
      <li><span class="num">1</span><span>Break off about 45 cm. Wrap the ends around your middle fingers, leaving 3–4 cm to work with.</span></li>
      <li><span class="num">2</span><span>Slide gently between two teeth. Never snap it down onto the gum.</span></li>
      <li><span class="num">3</span><span>Curve the floss into a C and hug one side, working under the gumline. Then the other side.</span></li>
      <li><span class="num">4</span><span>Use a clean section for each gap. It should take about two minutes for the whole mouth.</span></li>
    </ol>
    <div class="care-card">
      <h4>Bleeding is a message, not a reason to stop</h4>
      <p>Gums that bleed have plaque at the margin. Gentle daily cleaning usually settles the bleeding within a week. If it continues, see a dentist.</p>
    </div>
    <p class="myth"><b>Floss picks count.</b> A floss pick or interdental brush is better than nothing. Choose whatever you will actually use every night.</p>
  `,
  daily: `
    <p class="lead">Oral health is mostly a routine problem: small actions, repeated daily, matter more than occasional effort.</p>
    <div class="care-card"><h4>Fluoride, correctly sized</h4><p>Under 3: a rice-grain smear. Ages 3–6: a pea-sized amount. Adults: a standard ribbon. Spit, don’t rinse.</p></div>
    <div class="care-card"><h4>Drink water between meals</h4><p>Fizzy drinks, juice and even sweet coffee bathe teeth in sugar and acid. Water is the one drink that helps.</p></div>
    <div class="care-card"><h4>Frequency beats quantity</h4><p>Every snack or sip restarts a 20–30 minute acid attack. Three meals and one or two snacks is kinder than grazing all day.</p></div>
    <div class="care-card"><h4>Nothing but water after brushing</h4><p>Brush last thing at night. Food or drink afterwards means the fluoride sits under a fresh layer of plaque overnight.</p></div>
    <div class="care-card"><h4>Protect the enamel you have</h4><p>Grinding or contact sport? Ask about a night guard or mouthguard. Enamel cannot regrow.</p></div>
    <p class="myth"><b>Charcoal toothpaste?</b> Abrasive and not proven to whiten. It can wear enamel. Plain fluoride toothpaste wins.</p>
  `,
  dentist: `
    <p class="lead">A checkup is cheap insurance. Most dental problems are painless until they are expensive.</p>
    <div class="care-card"><h4>First visit: by the first birthday</h4><p>Not for a deep clean — to get the child used to the chair and catch early patterns at low cost.</p></div>
    <div class="care-card"><h4>Every six months</h4><p>A checkup, a scale and polish, and X-rays only when needed. Your dentist is looking for early decay and gum changes you cannot see.</p></div>
    <div class="care-card"><h4>Sealants</h4><p>A thin coating painted over the grooves of the back molars at around ages 6 and 12. It blocks food and bacteria from the hardest places to brush.</p></div>
    <div class="care-card"><h4>Don’t wait for pain</h4><p>Pain is usually the last sign. Book sooner for gums that bleed, sensitivity to cold, persistent bad breath, a white spot that does not brush away, or jaw clicking.</p></div>
    <p class="myth"><b>Pregnancy:</b> gum changes are common. Routine cleaning is safe and important — tell your dentist you are pregnant.</p>
  `,
};

let careTab = 'brush';

const timer = { remaining: 120, running: false, raf: null, last: 0, activeQ: 0 };

function paintTimer() {
  const timeEl = $('#timerTime');
  if (!timeEl) return;
  const m = Math.floor(timer.remaining / 60);
  const s = Math.floor(timer.remaining % 60);
  timeEl.textContent = `${m}:${String(s).padStart(2, '0')}`;
  const ring = $('#ringCircle');
  if (ring) ring.style.strokeDashoffset = String(CIRC * (1 - timer.remaining / 120));
  const started = timer.remaining < 119.9;
  const idx = Math.min(3, Math.floor((120 - timer.remaining) / 30));
  timer.activeQ = idx;
  const quadEl = $('#timerQuad');
  if (quadEl) {
    if (timer.remaining <= 0) quadEl.textContent = 'Done';
    else if (!started) quadEl.textContent = 'Ready when you are';
    else quadEl.textContent = `${QUADS[idx].label} · ${Math.ceil(30 - ((120 - timer.remaining) % 30 || 30))}s`;
  }
  document.querySelectorAll('#quadGrid [data-q]').forEach((el) => {
    el.classList.toggle('active', started && timer.remaining > 0 && el.dataset.q === QUADS[idx].key);
  });
  const start = $('#timerStart');
  if (start) start.textContent = timer.running ? 'Pause' : timer.remaining <= 0 ? 'Again' : started ? 'Resume' : 'Start';
}

function timerTick(now) {
  if (!timer.running) return;
  const dt = Math.min(0.25, (now - timer.last) / 1000);
  timer.last = now;
  timer.remaining = Math.max(0, timer.remaining - dt);
  const idx = Math.min(3, Math.floor((120 - timer.remaining) / 30));
  if (idx !== timer.activeQ && timer.remaining > 0) {
    timer.activeQ = idx;
    scene.setQuadrant(QUADS[idx].key);
  }
  paintTimer();
  if (timer.remaining <= 0) {
    timer.running = false;
    timer.raf = null;
    scene.setQuadrant(null);
    toast('Two minutes. Spit, don’t rinse.');
    paintTimer();
    return;
  }
  timer.raf = requestAnimationFrame(timerTick);
}

function startTimer() {
  if (timer.running) {
    timer.running = false;
    if (timer.raf) cancelAnimationFrame(timer.raf);
    timer.raf = null;
    scene.setQuadrant(null);
    paintTimer();
    return;
  }
  if (timer.remaining <= 0) timer.remaining = 120;
  timer.running = true;
  timer.last = performance.now();
  timer.activeQ = Math.min(3, Math.floor((120 - timer.remaining) / 30));
  scene.setQuadrant(QUADS[timer.activeQ].key);
  timer.raf = requestAnimationFrame(timerTick);
  paintTimer();
}

function resetTimer() {
  timer.running = false;
  if (timer.raf) cancelAnimationFrame(timer.raf);
  timer.raf = null;
  timer.remaining = 120;
  timer.activeQ = 0;
  scene.setQuadrant(null);
  paintTimer();
}

function renderCare() {
  carePanel.hidden = false;
  panel.hidden = true;
  decayCard.hidden = true;
  careBody.innerHTML = typeof CARE[careTab] === 'function' ? CARE[careTab]() : CARE[careTab];
  document.querySelectorAll('.care-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === careTab));
  if (careTab === 'brush') {
    $('#timerStart').addEventListener('click', startTimer);
    $('#timerReset').addEventListener('click', resetTimer);
    paintTimer();
  }
}

function closeCare() {
  timer.running = false;
  if (timer.raf) cancelAnimationFrame(timer.raf);
  timer.raf = null;
  scene.setQuadrant(null);
  setMode('explore');
}
$('#closeCare').addEventListener('click', closeCare);

document.querySelectorAll('.care-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    timer.running = false;
    if (timer.raf) cancelAnimationFrame(timer.raf);
    timer.raf = null;
    scene.setQuadrant(null);
    careTab = btn.dataset.tab;
    renderCare();
  });
});

// Local QA / deep-link states.
const qa = new URLSearchParams(location.search);
if (qa.get('demo') === 'care') {
  careTab = qa.get('tab') || 'brush';
  setMode('care');
} else if (qa.get('demo') === 'anatomy') {
  setMode('anatomy');
} else if (qa.get('demo') === 'decay') {
  const stage = Math.max(0, Math.min(3, parseInt(qa.get('stage') || '1', 10)));
  decayStage = stage;
  document.querySelectorAll('.stage-dot').forEach((x) => {
    x.classList.toggle('active', parseInt(x.dataset.stage, 10) === stage);
  });
  $('#decayDesc').textContent = DECAY_TEXT[stage];
  setMode('decay');
  if (!qa.get('fdi')) {
    const demoTooth = PERMANENT_TEETH.find((t) => t.fdi === '36');
    if (demoTooth) scene.select(demoTooth, true);
  }
} else if (qa.get('demo') === 'gums') {
  const cond = qa.get('condition');
  if (cond && ['gingivitis', 'periodontitis', 'canker', 'healthy'].includes(cond)) gumCondition = cond;
  setMode('gums');
} else if (qa.get('demo') === 'wisdom') {
  setMode('wisdom');
}
const fdi = qa.get('fdi');
if (fdi) {
  const def = PERMANENT_TEETH.find((t) => t.fdi === fdi);
  if (def) scene.select(def, false);
}

if (qa.get('debug') === '1') window.__oa = { scene, anatomy };
