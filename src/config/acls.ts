/**
 * CodeRunner clinical configuration. Design choices answered by the physician on 2026-12-01, who also
 * attested that the sources are verified (see GUIDELINE.reviewedBy). `status` records how each value was first read.
 *
 * Every clinical rule the app uses lives in this file. UI code must not contain doses,
 * intervals, energies or branching logic. See docs/research.md for how each source was read.
 *
 * `status` on each rule:
 *   official   – read in a file served by an AHA domain (heart.org)
 *   mirror     – read in a third-party copy of an AHA guideline PDF; check against the DOI
 *   snippet    – seen only as a web-search excerpt of an AHA page; check against the DOI
 *   derived    – our reading of the algorithm drawing, not a printed sentence
 *   unverified – no source found, or an app design default. The UI must show it as UNVERIFIED.
 *   institutional – local protocol chosen by the physician, not an AHA statement. The UI must label it.
 */

export const GUIDELINE = {
  version: '2025 AHA Guidelines for CPR and ECC (adult)',
  sourcesRetrieved: '2026-12-01',
  /** Set both after physician review. While null, the UI shows "Not clinically reviewed". */
  reviewedBy: 'the app’s physician owner' as string | null,
  reviewedOn: '2026-12-01' as string | null,
}

export const SOURCES = {
  algorithm: {
    title: 'AHA Adult Cardiac Arrest Algorithm (VF/pVT/Asystole/PEA), © 2025',
    url: 'https://professional.heart.org/-/media/CPR-Files/CPR-Guidelines-Files/2025-Algorithms/Algorithm-ACLS-CA-250527.pdf',
  },
  postArrestAlgorithm: {
    title: 'AHA Adult Post–Cardiac Arrest Care Algorithm, © 2025',
    url: 'https://professional.heart.org/-/media/CPR-Files/CPR-Guidelines-Files/2025-Algorithms/PCAC-Algorithm-ACLS-PCAC-250527.pdf',
  },
  highlights: {
    title: 'AHA Highlights of the 2025 Guidelines for CPR and ECC',
    url: 'https://www.heart.org/en/-/media/CPR-Files/2025-documents-for-cpr-heart-edits-posting/Resuscitation-Science/252500_Hghlghts_2025ECCGuidelines.pdf',
  },
  part9: {
    title: 'Part 9: Adult Advanced Life Support. Circulation 2025;152(16 suppl 2):S538–S577',
    url: 'https://doi.org/10.1161/CIR.0000000000001376',
    readFrom: 'https://sae-emergencias.org.ar/wp-content/uploads/2026/04/Part-9-Adult-Advanced-Life-Support-AHA-2025.pdf',
  },
  part7: {
    title: 'Part 7: Adult Basic Life Support. Circulation 2025;152(16 suppl 2):S448–S478',
    url: 'https://doi.org/10.1161/CIR.0000000000001369',
  },
  institution: { title: 'Local protocol / physician choice (not a guideline statement)', url: '' },
  appDefault: { title: 'CodeRunner design default (not a guideline statement)', url: '' },
} as const

export type SourceId = keyof typeof SOURCES
export type Status = 'official' | 'mirror' | 'snippet' | 'derived' | 'unverified' | 'institutional'

export interface Rule<T> {
  value: T
  source: SourceId
  status: Status
  /** Where to look in the source. */
  at: string
  /** Short verbatim fragment from the source, for find-in-page auditing. */
  quote?: string
  /** AHA Class of Recommendation / Level of Evidence, where printed. */
  cor?: string
  note?: string
}

const rule = <T>(value: T, source: SourceId, status: Status, at: string, extra: Partial<Rule<T>> = {}): Rule<T> => ({
  value, source, status, at, ...extra,
})

const ALG = (at: string, quote: string) => ({ source: 'algorithm' as const, status: 'official' as const, at, quote })
const appDefault = <T>(value: T, note: string) => rule(value, 'appDefault', 'unverified', '—', { note })
const institutional = <T>(value: T, note: string) => rule(value, 'institution', 'institutional', 'Physician decision 2026-12-01', { note })

// ───────────────────────────── CPR ─────────────────────────────

export const CPR = {
  cycleSec: rule(120, 'algorithm', 'official', 'Boxes 4, 6, 8, 10, 11', { quote: 'CPR 2 min' }),
  rateMin: rule(100, 'algorithm', 'official', 'High-Quality CPR', { quote: '100-120/min' }),
  rateMax: rule(120, 'algorithm', 'official', 'High-Quality CPR', { quote: '100-120/min' }),
  depth: rule('At least 2 in (5 cm); allow complete recoil', 'algorithm', 'official', 'High-Quality CPR', { quote: 'at least 2 inches' }),
  ratioNoAirway: rule('30:2', 'algorithm', 'official', 'High-Quality CPR', { quote: '30:2' }),
  breathEverySecWithAirway: rule(6, 'algorithm', 'official', 'High-Quality CPR / Advanced Airway', { quote: '1 breath every 6 seconds' }),
  compressorChangeSec: rule(120, 'algorithm', 'official', 'High-Quality CPR', { note: 'Or sooner if fatigued.' }),
  ccfTargetPct: rule(60, 'part7', 'snippet', 'Chest compression fraction recommendation', {
    cor: '2b, C-LD', quote: 'chest compression fraction of at least 60%',
  }),
  pulseCheckMaxSec: rule(10, 'part7', 'snippet', 'Pulse check recommendation', { cor: '1, C-LD' }),
  etco2: rule('Low or falling ETCO2: reassess CPR quality', 'algorithm', 'official', 'High-Quality CPR', { quote: 'reassess CPR quality' }),
}

// ───────────────────────────── Defibrillation ─────────────────────────────

export const SHOCK = {
  biphasicInitialJ: rule({ low: 120, high: 200 }, 'algorithm', 'official', 'Shock Energy for Defibrillation', {
    quote: '120-200 J', note: 'Manufacturer recommendation; if unknown, use maximum available.',
  }),
  biphasicSubsequent: rule('Equivalent or higher; follow manufacturer', 'algorithm', 'official', 'Shock Energy for Defibrillation', {
    quote: 'and higher doses may',
  }),
  monophasicJ: rule(360, 'algorithm', 'official', 'Shock Energy for Defibrillation', { quote: '360 J' }),
  singleShock: rule('Single shock preferred to stacked shocks', 'part9', 'mirror', 'Defibrillation rec. 3', {
    cor: '2a, B-NR', quote: 'single shock strategy is preferred',
  }),
  vectorChangeAndDsd: rule('Usefulness not established after ≥3 consecutive shocks (no app prompt)', 'part9', 'mirror',
    'Vector change / double sequential, recs 1–2', { cor: '2b, B-R', quote: 'has not been established' }),
  protocolJ: institutional([200, 200, 200] as const, 'Prefilled for shock 1, 2, and 3 onward (biphasic). Editable per shock.'),
  joulesQuickPick: appDefault([120, 150, 200, 360], 'Buttons to override the prefilled protocol energy.'),
}

// ───────────────────────────── Drugs ─────────────────────────────

export const EPINEPHRINE = {
  doseMg: rule(1, 'algorithm', 'official', 'Drug Therapy', { quote: '1 mg every 3-5 minutes' }),
  intervalMinSec: rule(180, 'algorithm', 'official', 'Drug Therapy', { quote: '3-5 minutes' }),
  intervalMaxSec: rule(300, 'algorithm', 'official', 'Drug Therapy', { quote: '3-5 minutes' }),
  nonShockableTiming: rule('As soon as feasible', 'part9', 'mirror', 'Vasopressor rec. 3', {
    cor: '2a, B-NR', quote: 'as soon as feasible',
  }),
  shockableTiming: rule('After initial defibrillation attempts fail (algorithm: box 6, after 2nd shock)', 'part9', 'mirror',
    'Vasopressor rec. 4', { cor: '2a, B-NR', quote: 'after initial defibrillation' }),
  highDose: rule('Not recommended routinely', 'part9', 'mirror', 'Vasopressor rec. 6', { cor: '3: No Benefit, B-R' }),
}

export const AMIODARONE = {
  doseMg: rule([300, 150] as const, 'algorithm', 'official', 'Drug Therapy', { quote: 'First dose: 300 mg bolus' }),
}

export const LIDOCAINE = {
  doseMgPerKg: rule([{ low: 1, high: 1.5 }, { low: 0.5, high: 0.75 }] as const, 'algorithm', 'official', 'Drug Therapy', {
    quote: '0.5-0.75 mg/kg',
  }),
}

export const ANTIARRHYTHMIC = {
  indication: rule('VF/pVT unresponsive to defibrillation; amiodarone or lidocaine', 'part9', 'mirror',
    'Nonvasopressor rec. 1', { cor: '2b, B-R', quote: 'unresponsive to defibrillation' }),
  firstDoseBox: rule(8, 'algorithm', 'official', 'Box 8 (after 3rd shock on the straight VF path)', {
    quote: 'Amiodarone',
    note: 'Follow the drawing: after PEA/asystole turns to VF/pVT this is reached after the 2nd shock. Accepted by physician 2026-12-01.',
  }),
  secondDoseTiming: rule('Next visit to box 8 (5th shock on the straight VF path)', 'algorithm', 'derived', 'Loop 8 → 5 → 6 → 7 → 8', {
    note: 'The algorithm gives the second dose but does not print when to give it. Accepted by physician 2026-12-01.',
  }),
  maxDoses: rule(2, 'algorithm', 'derived', 'Drug Therapy lists first and second dose only', {
    note: 'A third dose triggers a warning, not a block.',
  }),
  mixingAgents: appDefault('Warn if amiodarone and lidocaine are both logged', 'No guidance found on switching or combining.'),
}

/** No cardiac-arrest dose in the sources read: the dose field starts blank and is typed during the code.
 *  The UI also offers a free-text "other drug" entry (name + dose). */
export const OTHER_MEDS = [
  { id: 'bicarbonate', label: 'Sodium bicarbonate', advice: rule('Not recommended routinely', 'part9', 'mirror', 'Nonvasopressor rec. 5', { cor: '3: No Benefit, B-R', quote: 'routine administration of sodium bicarbonate' }) },
  { id: 'calcium', label: 'Calcium', advice: rule('Not recommended routinely', 'part9', 'mirror', 'Nonvasopressor rec. 4', { cor: '3: No Benefit, B-R', quote: 'routine administration of calcium' }) },
  { id: 'magnesium', label: 'Magnesium', advice: rule('Not recommended routinely', 'part9', 'mirror', 'Nonvasopressor rec. 6', { cor: '3: No Benefit, B-R', quote: 'routine administration of magnesium' }) },
  { id: 'vasopressin', label: 'Vasopressin', advice: rule('No advantage over epinephrine', 'part9', 'mirror', 'Vasopressor rec. 5', { cor: '3: No Benefit, B-R', quote: 'offers no advantage' }) },
]

export const ACCESS = {
  ivFirst: rule('Attempt IV access first', 'part9', 'mirror', 'Vascular access rec. 1', { cor: '1, A', quote: 'first attempt' }),
  ioNext: rule('IO if IV unsuccessful or not feasible', 'part9', 'mirror', 'Vascular access rec. 2', { cor: '2a, A' }),
}

export const AIRWAY = {
  defer: rule('Defer if insertion would interrupt compressions, until initial CPR and defibrillation fail or ROSC', 'part9', 'mirror',
    'Advanced airway rec. 2', { cor: '1, C-LD', quote: 'defer insertion of the airway' }),
  capnography: rule('Continuous waveform capnography to confirm and monitor ET tube', 'part9', 'mirror', 'Advanced airway rec. 3', { cor: '1, C-LD' }),
}

// ───────────────────────────── App timing behaviour (all design defaults) ─────────────────────────────

export const TIMING = {
  cycleAmberRemainingSec: appDefault(15, 'CPR countdown turns amber this long before the rhythm check; red at 0.'),
  epiAmberSec: institutional(180, 'Amber at the start of the AHA 3–5 min window ("due").'),
  epiRedSec: institutional(300, 'Red at the end of the window ("overdue").'),
  epiTooSoonSec: appDefault(180, 'Warn (never block) if logged sooner than this after the previous dose.'),
  metronomeDefaultBpm: appDefault(110, 'Adjustable within the cited 100–120/min.'),
}

// ───────────────────────────── Algorithm state machine ─────────────────────────────

export type Rhythm = 'VF_PVT' | 'PEA' | 'ASYSTOLE' | 'ROSC'
export type BoxId = 1 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 'POST_ROSC'

export interface Box {
  prompt: string
  /** Short lines for the on-screen chart. */
  chart: string[]
  /** 'shock' and 'epiAsap' advance when logged (or skipped); 'cpr' ends at a rhythm check. */
  kind: 'start' | 'shock' | 'epiAsap' | 'cpr' | 'decide' | 'post'
  next?: BoxId
  /** Next box for the rhythm found at the check that ends this box. */
  onRhythm?: { shockable: BoxId; nonShockable: BoxId }
}

export const SHOCKABLE: readonly Rhythm[] = ['VF_PVT']

/** Boxes that print an epinephrine step: once one is reached, a missing first dose is shown as due. */
export const EPI_BOXES: readonly BoxId[] = [6, 9, 10]
/** A shockable rhythm found from a step with no printed branch goes here ("Go to 5"). */
export const LATE_SHOCKABLE_BOX: BoxId = 5

/**
 * Transcribed from SOURCES.algorithm. Box numbers match the AHA drawing (label box 2 is merged into 3).
 * ROSC chosen at any check goes to POST_ROSC; re-arrest restarts at box 1.
 */
export const ALGORITHM: Record<BoxId, Box> = {
  1: { kind: 'start', chart: ['Start CPR, O2','attach defibrillator'], prompt: 'Start CPR · oxygen · attach monitor/defibrillator', onRhythm: { shockable: 3, nonShockable: 9 } },
  3: { kind: 'shock', chart: ['VF / pVT','SHOCK'], prompt: 'VF / pVT · shock now', next: 4 },
  4: { kind: 'cpr', chart: ['CPR 2 min','IV/IO access'], prompt: 'CPR 2 min · IV/IO access', onRhythm: { shockable: 5, nonShockable: 12 } },
  5: { kind: 'shock', chart: ['SHOCK'], prompt: 'Shock now', next: 6 },
  6: { kind: 'cpr', chart: ['CPR 2 min','Epi q3–5 min','airway, capnography'], prompt: 'CPR 2 min · epinephrine every 3–5 min · consider airway, capnography', onRhythm: { shockable: 7, nonShockable: 12 } },
  7: { kind: 'shock', chart: ['SHOCK'], prompt: 'Shock now', next: 8 },
  8: { kind: 'cpr', chart: ['CPR 2 min','Amio or lidocaine','treat causes'], prompt: 'CPR 2 min · amiodarone or lidocaine · treat reversible causes', onRhythm: { shockable: 5, nonShockable: 12 } },
  9: { kind: 'epiAsap', chart: ['Asystole / PEA','Epi ASAP'], prompt: 'Asystole / PEA · epinephrine ASAP', next: 10 },
  10: { kind: 'cpr', chart: ['CPR 2 min','IV/IO, epi q3–5 min','consider airway'], prompt: 'CPR 2 min · IV/IO · epinephrine every 3–5 min · consider airway', onRhythm: { shockable: 5, nonShockable: 11 } },
  11: { kind: 'cpr', chart: ['CPR 2 min','treat causes'], prompt: 'CPR 2 min · treat reversible causes', onRhythm: { shockable: 5, nonShockable: 12 } },
  12: { kind: 'decide', chart: ['No ROSC: continue','or consider stopping'], prompt: 'No ROSC: continue (box 10) · consider appropriateness of continued resuscitation', next: 10 },
  POST_ROSC: { kind: 'post', chart: ['ROSC','post-arrest care'], prompt: 'ROSC · post–cardiac arrest care' },
}

// ───────────────────────────── ROSC, termination ─────────────────────────────

export const ROSC_SIGNS = [
  institutional('Pulse / blood pressure on clinical check', 'No ROSC-criteria panel in the 2025 algorithm text.'),
  rule('Abrupt rise in end-tidal CO2 (no absolute cutoff)', 'part9', 'mirror', 'Adjuncts rec. 1', { cor: '2b, B-NR', quote: 'abrupt increase in end-tidal CO' }),
  rule('Arterial line waveform', 'part9', 'mirror', 'Adjuncts rec. 7', { cor: '2b, C-EO' }),
]

export const TERMINATION = {
  etco2: rule('Intubated: ETCO2 not >10 mm Hg after 20 min of ALS may be one part of a multimodal decision', 'part9', 'mirror',
    'Termination rec. 4', { cor: '2b, C-LD', quote: '10 mm Hg' }),
  etco2Nonintubated: rule('Non-intubated: do not use an ETCO2 cutoff to end resuscitation', 'part9', 'mirror', 'Termination rec. 5', { cor: '3: Harm, C-EO' }),
}

// ───────────────────────────── Reversible causes ─────────────────────────────

export const REVERSIBLE_CAUSES = {
  ...ALG('Reversible Causes', 'Tamponade, cardiac'),
  value: {
    H: ['Hypovolemia', 'Hypoxia', 'Hydrogen ion (acidosis)', 'Hypo-/hyperkalemia', 'Hypothermia'],
    T: ['Tension pneumothorax', 'Tamponade, cardiac', 'Toxins', 'Thrombosis, pulmonary', 'Thrombosis, coronary'],
  },
}

// ───────────────────────────── Post-ROSC checklist ─────────────────────────────

const PCAC = (value: string, quote: string) => rule(value, 'postArrestAlgorithm', 'official', 'Post–Cardiac Arrest Care Algorithm', { quote })

export const POST_ROSC = [
  PCAC('Assess airway; place or exchange advanced airway; confirm placement', 'Confirm correct airway placement'),
  PCAC('FiO2 100% until SpO2/PaO2 reliable, then SpO2 90–98% (PaO2 60–105 mm Hg)', '90%-98%'),
  PCAC('PaCO2 35–45 mm Hg (unless severe acidemia)', '35-45 mm Hg'),
  PCAC('MAP ≥65 mm Hg (vasopressors and/or fluids)', 'MAP ≥65 mm Hg'),
  PCAC('12-lead ECG', '12-lead'),
  PCAC('Consider CT (head, chest, abdomen, pelvis) and/or ultrasound', 'Consider diagnostic imaging'),
  PCAC('Consider emergency angiography / mechanical support: persistent ST elevation, cardiogenic shock, recurrent or refractory ventricular arrhythmia, severe ischemia', 'Persistent ST-segment elevation'),
  PCAC('Not following commands (or unable to assess): temperature control 32–37.5 °C as soon as possible', '32 °C-37.5 °C'),
  rule('Maintain temperature control ≥36 h while unresponsive to commands', 'highlights', 'official', 'Temperature Control for Adults', { quote: 'at least 36 hours' }),
  rule('Coronary angiography before discharge if suspected cardiac cause', 'highlights', 'official', 'Percutaneous Coronary Intervention', { quote: 'before hospital discharge' }),
  PCAC('EEG for seizures if not following commands', 'obtain EEG'),
  PCAC('Glucose: avoid <70 and >180 mg/dL', '<70 mg/dL'),
  PCAC('Consider antibiotics', 'Consider antibiotics'),
  PCAC('Multimodal prognostication, delayed (≥72 h from ROSC or normothermia)', '72 hours'),
]

export const DISCLAIMER_SHORT = 'Timing/documentation aid only — not a substitute for clinical judgment, protocols or AHA guidelines.'

export const DISCLAIMER =
  'Timing and documentation aid only. It does not replace clinical judgment, institutional protocols, or current AHA guidelines. Not affiliated with or endorsed by the American Heart Association.'
