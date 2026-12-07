// Dental reference data. Ages in years, sizes in cm.

export const TYPE_INFO = {
  incisor: {
    label: 'Incisor',
    role: 'Eight front teeth shaped like chisels. They slice food, help you make sounds like "th" and "f", and carry most of a smile.',
    care: 'Angle the brush 45° where the tooth meets the gum. Use the brush tip on the inside of the lower front teeth, where tartar builds fastest.',
  },
  canine: {
    label: 'Canine',
    role: 'The pointed corner teeth. They grip and tear food, and guide the jaw as it slides sideways.',
    care: 'Canines sit at the turn of the arch, a favourite hiding place for plaque. Brush outside and inside slowly, and floss on both sides.',
  },
  premolar: {
    label: 'Premolar',
    role: 'The transition teeth: part tearing, part crushing. They bridge the front and back of the mouth and share the load with the molars.',
    care: 'The pits on top trap food. Sealants are often placed here. Flossing matters because every premolar touches two neighbours.',
  },
  molar: {
    label: 'Molar',
    role: 'The grinders. Wide, bumpy biting surfaces crush food, and long roots anchor the bite so it stays even.',
    care: 'Molars are the hardest teeth to reach. Give the back corners extra time and clean between them daily with floss or an interdental brush.',
  },
  'p-incisor': {
    label: 'Primary incisor',
    role: 'Baby front teeth let a toddler bite, smile and speak clearly while the jaw grows to make room for adult teeth.',
    care: 'Wipe the gums before the first tooth appears, then brush gently with a rice-grain smear of fluoride toothpaste. Never put a baby to bed with a bottle.',
  },
  'p-canine': {
    label: 'Primary canine',
    role: 'Small, pointed teeth that help a young child tear food and hold the front of the bite steady.',
    care: 'Brush the outside and inside surfaces. Baby teeth are softer than adult teeth, so use a soft brush and light pressure.',
  },
  'p-molar': {
    label: 'Primary molar',
    role: 'The main chewing teeth of childhood. They also hold space in the jaw so adult premolars can come through in the right place.',
    care: 'Primary molars are the most common site of early decay. Check the tops and between the teeth, and start flossing once two teeth touch.',
  },
};

export const PERMANENT_UPPER = [
  {
    type: 'incisor', label: 'Central incisor',
    width: 0.86, depth: 0.72, crownH: 1.04, rootLen: 1.30, roots: 1,
    er: 7.0, erLabel: '7–8 years',
    note: 'Usually the first adult tooth you notice. It arrives right behind the baby central it replaces.',
  },
  {
    type: 'incisor', label: 'Lateral incisor',
    width: 0.66, depth: 0.62, crownH: 0.98, rootLen: 1.25, roots: 1,
    er: 8.0, erLabel: '8–9 years',
    note: 'Upper laterals are the adult teeth most often missing or unusually small — a quirk of genetics, not hygiene.',
  },
  {
    type: 'canine', label: 'Canine',
    width: 0.76, depth: 0.84, crownH: 1.12, rootLen: 1.65, roots: 1,
    er: 11.5, erLabel: '11–12 years',
    note: 'An upper canine root can reach almost to the eye socket, which is why it is sometimes called the eye tooth.',
  },
  {
    type: 'premolar', label: 'First premolar',
    width: 0.70, depth: 0.90, crownH: 0.88, rootLen: 1.35, roots: 2,
    er: 10.5, erLabel: '10–11 years',
    note: 'Upper first premolars often have two roots — one more than most single-rooted teeth.',
  },
  {
    type: 'premolar', label: 'Second premolar',
    width: 0.66, depth: 0.90, crownH: 0.86, rootLen: 1.35, roots: 1,
    er: 11.5, erLabel: '10–12 years',
    note: 'Upper second premolars can carry a small extra cusp on the tongue side.',
  },
  {
    type: 'molar', label: 'First molar',
    width: 0.98, depth: 1.12, crownH: 0.86, rootLen: 1.25, roots: 3,
    er: 6.2, erLabel: '6–7 years',
    note: 'This tooth arrives behind the baby teeth with no tooth falling out first, so it is easy to miss when brushing.',
  },
  {
    type: 'molar', label: 'Second molar',
    width: 0.88, depth: 1.10, crownH: 0.84, rootLen: 1.22, roots: 3,
    er: 12.5, erLabel: '12–13 years',
    note: 'Second molars close the adult chewing platform, just before the wisdom teeth appear.',
  },
  {
    type: 'molar', label: 'Third molar (wisdom)',
    width: 0.82, depth: 1.04, crownH: 0.80, rootLen: 1.15, roots: 3,
    er: 18.5, erLabel: '17–21 years',
    note: 'Wisdom teeth develop last and often have no room to erupt, so they stay impacted or are removed.',
  },
];

export const PERMANENT_LOWER = [
  {
    type: 'incisor', label: 'Central incisor',
    width: 0.53, depth: 0.62, crownH: 0.92, rootLen: 1.20, roots: 1,
    er: 6.0, erLabel: '6–7 years',
    note: 'Lower centrals are usually the very first adult teeth to arrive, around age 6.',
  },
  {
    type: 'incisor', label: 'Lateral incisor',
    width: 0.57, depth: 0.65, crownH: 0.94, rootLen: 1.22, roots: 1,
    er: 7.0, erLabel: '7–8 years',
    note: 'At about 5.7 mm wide, this is the smallest adult tooth in the mouth.',
  },
  {
    type: 'canine', label: 'Canine',
    width: 0.67, depth: 0.76, crownH: 1.08, rootLen: 1.60, roots: 1,
    er: 10.5, erLabel: '10–12 years',
    note: 'The lower canine has the longest root in the lower jaw and helps protect the bite from sideways forces.',
  },
  {
    type: 'premolar', label: 'First premolar',
    width: 0.70, depth: 0.79, crownH: 0.86, rootLen: 1.30, roots: 1,
    er: 10.5, erLabel: '10–12 years',
    note: 'Lower first premolars have a single root and a strongly pronounced cheek-side cusp.',
  },
  {
    type: 'premolar', label: 'Second premolar',
    width: 0.73, depth: 0.84, crownH: 0.85, rootLen: 1.30, roots: 1,
    er: 11.5, erLabel: '11–12 years',
    note: 'Lower second premolars often have three cusps on top instead of two.',
  },
  {
    type: 'molar', label: 'First molar',
    width: 1.06, depth: 1.04, crownH: 0.82, rootLen: 1.20, roots: 2,
    er: 6.0, erLabel: '6–7 years',
    note: 'The largest tooth in the mouth, and often the first adult tooth to erupt.',
  },
  {
    type: 'molar', label: 'Second molar',
    width: 1.00, depth: 1.00, crownH: 0.80, rootLen: 1.18, roots: 2,
    er: 11.5, erLabel: '11–13 years',
    note: 'Second molars complete the lower chewing platform before wisdom teeth arrive.',
  },
  {
    type: 'molar', label: 'Third molar (wisdom)',
    width: 0.94, depth: 0.92, crownH: 0.78, rootLen: 1.12, roots: 2,
    er: 18.0, erLabel: '17–21 years',
    note: 'Lower wisdom teeth are frequently trapped against the second molar as they try to come through.',
  },
];

export const PRIMARY_UPPER = [
  {
    type: 'p-incisor', label: 'Central incisor',
    width: 0.66, depth: 0.56, crownH: 0.70, rootLen: 0.95, roots: 1,
    er: 0.78, erLabel: '8–12 months', shed: 7.0, shedLabel: '6–7 years',
    note: 'One of the first baby teeth to appear. It spaces the jaw for the adult central incisor.',
  },
  {
    type: 'p-incisor', label: 'Lateral incisor',
    width: 0.52, depth: 0.50, crownH: 0.66, rootLen: 0.90, roots: 1,
    er: 1.05, erLabel: '9–13 months', shed: 8.0, shedLabel: '7–8 years',
    note: 'Baby laterals often come through slightly rotated, then straighten as the jaw grows.',
  },
  {
    type: 'p-canine', label: 'Canine',
    width: 0.60, depth: 0.64, crownH: 0.76, rootLen: 1.15, roots: 1,
    er: 1.55, erLabel: '16–22 months', shed: 11.5, shedLabel: '10–12 years',
    note: 'The pointed baby canine helps a toddler bite into new textures.',
  },
  {
    type: 'p-molar', label: 'First molar',
    width: 0.70, depth: 0.80, crownH: 0.60, rootLen: 1.05, roots: 3,
    er: 1.30, erLabel: '13–19 months', shed: 10.0, shedLabel: '9–11 years',
    note: 'Often the first molar a child gets. Its enamel is thinner than an adult tooth’s.',
  },
  {
    type: 'p-molar', label: 'Second molar',
    width: 0.78, depth: 0.86, crownH: 0.58, rootLen: 1.10, roots: 3,
    er: 2.20, erLabel: '23–33 months', shed: 11.0, shedLabel: '10–12 years',
    note: 'Once this tooth arrives, a child usually has a full set of 20 baby teeth.',
  },
];

export const PRIMARY_LOWER = [
  {
    type: 'p-incisor', label: 'Central incisor',
    width: 0.52, depth: 0.50, crownH: 0.64, rootLen: 0.85, roots: 1,
    er: 0.62, erLabel: '6–10 months', shed: 6.5, shedLabel: '6–7 years',
    note: 'The lower central incisor is usually the first tooth in the mouth, around 6 months.',
  },
  {
    type: 'p-incisor', label: 'Lateral incisor',
    width: 0.48, depth: 0.48, crownH: 0.62, rootLen: 0.85, roots: 1,
    er: 0.95, erLabel: '10–16 months', shed: 7.5, shedLabel: '7–8 years',
    note: 'Lower laterals tend to arrive after the central pair, a few months apart.',
  },
  {
    type: 'p-canine', label: 'Canine',
    width: 0.56, depth: 0.62, crownH: 0.74, rootLen: 1.10, roots: 1,
    er: 1.60, erLabel: '17–23 months', shed: 10.5, shedLabel: '9–12 years',
    note: 'Baby canines usually arrive after the first molars, leaving a small gap in the front meanwhile.',
  },
  {
    type: 'p-molar', label: 'First molar',
    width: 0.72, depth: 0.72, crownH: 0.58, rootLen: 1.00, roots: 2,
    er: 1.15, erLabel: '12–18 months', shed: 9.5, shedLabel: '9–11 years',
    note: 'This tooth does most of a toddler’s chewing, and it stays until about age 10.',
  },
  {
    type: 'p-molar', label: 'Second molar',
    width: 0.82, depth: 0.78, crownH: 0.56, rootLen: 1.05, roots: 2,
    er: 2.00, erLabel: '23–31 months', shed: 10.5, shedLabel: '10–12 years',
    note: 'The last baby tooth. The first adult molar often emerges just behind it at age 6.',
  },
];

export const QUADRANT_LABEL = {
  UR: 'Upper right', UL: 'Upper left', LL: 'Lower left', LR: 'Lower right',
};

const ARCH_INDEX = {
  permanent: { upper: { right: 10, left: 20 }, lower: { left: 30, right: 40 } },
  primary:   { upper: { right: 50, left: 60 }, lower: { left: 70, right: 80 } },
};

function buildSet(specs, dentition) {
  const teeth = [];
  for (const arch of ['upper', 'lower']) {
    for (const side of ['right', 'left']) {
      const list = specs[arch];
      list.forEach((spec, i) => {
        const quadrant = `${arch[0].toUpperCase()}${side === 'right' ? 'R' : 'L'}`;
        const base = ARCH_INDEX[dentition][arch][side];
        teeth.push({
          ...spec,
          dentition,
          arch,
          side,
          quadrant,
          index: i,
          fdi: String(base + i + 1),
          name: `${arch === 'upper' ? 'Upper' : 'Lower'} ${side} ${dentition === 'primary' ? 'primary ' : ''}${spec.label.toLowerCase()}`,
          shortName: spec.label,
          sign: side === 'right' ? -1 : 1,
          slot: i,
          isPrimary: dentition === 'primary',
        });
      });
    }
  }
  return teeth;
}

export const PRIMARY_TEETH = buildSet({ upper: PRIMARY_UPPER, lower: PRIMARY_LOWER }, 'primary');
export const PERMANENT_TEETH = buildSet({ upper: PERMANENT_UPPER, lower: PERMANENT_LOWER }, 'permanent');
export const ALL_TEETH = [...PRIMARY_TEETH, ...PERMANENT_TEETH];

/**
 * Familiar tooth number: universal 1-32 for adult teeth, A-T for baby teeth.
 * FDI remains the internal key used by the scene.
 */
export function toothNumber(def) {
  const fdi = Number(def.fdi);
  const q = Math.floor(fdi / 10);
  const n = fdi % 10;
  if (!def.isPrimary) {
    if (q === 1) return 9 - n;
    if (q === 2) return 8 + n;
    if (q === 3) return 25 - n;
    if (q === 4) return 24 + n;
    return '';
  }
  let idx = 0;
  if (q === 5) idx = 5 - n;
  else if (q === 6) idx = 5 + (n - 1);
  else if (q === 7) idx = 15 - n;
  else if (q === 8) idx = 15 + (n - 1);
  return String.fromCharCode(65 + idx);
}
