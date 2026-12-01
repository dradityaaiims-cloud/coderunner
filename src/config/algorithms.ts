/**
 * The charts on the Algorithms tab: CodeRunner's own flowcharts, in its own wording, drawn from the 2025 AHA
 * charts the physician supplied on 2026-12-01, with a link to each AHA original. To audit, compare each flow
 * with the chart named in `chart`. The adult arrest flow is generated from the state machine in acls.ts.
 * AHA artwork is not included in this repository.
 */
import { AMIODARONE, CPR, EPINEPHRINE, LIDOCAINE, POST_ROSC, REVERSIBLE_CAUSES } from './acls'

/** step: do this · treat: shock, drug, intervention · info: supporting note · ask: decision, or a split into parallel paths. */
export type FlowNode =
  | { type: 'step' | 'treat' | 'info'; title?: string; items?: string[] }
  | { type: 'ask'; title?: string; items?: string[]; paths: { label: string; flow: FlowNode[] }[] }

const node = (type: 'step' | 'treat' | 'info') => (title: string, ...items: string[]): FlowNode => ({ type, title, items })
const step = node('step'), treat = node('treat'), info = node('info')
const path = (label: string, ...flow: FlowNode[]) => ({ label, flow })
/** A decision; give an empty title for steps that run in parallel. */
const ask = (title: string, paths: { label: string; flow: FlowNode[] }[], ...items: string[]): FlowNode => ({ type: 'ask', title, items, paths })

const epiEvery = `${EPINEPHRINE.intervalMinSec.value / 60}–${EPINEPHRINE.intervalMaxSec.value / 60} min`
const [amio1, amio2] = AMIODARONE.doseMg.value
const [lido1, lido2] = LIDOCAINE.doseMgPerKg.value
const care = (i: number) => POST_ROSC[i].value
const termination = (...criteria: string[]): FlowNode[] => [
  step('Criteria', ...criteria),
  ask('All criteria present?', [
    path('Yes, all', treat('Consider ending resuscitation')),
    path('Any absent', step('Continue resuscitation', 'Consider transport')),
  ]),
]

const FLOWS: Record<string, FlowNode[]> = {
  'arrest-cycle': [
    step('Start CPR', 'Bag-mask ventilation with oxygen', 'Attach monitor/defibrillator'),
    ask('Check rhythm every 2 min', [
      path('VF / pVT', treat('Shock')),
      path('Non-shockable', step('No shock')),
    ]),
    step('CPR 2 min', 'IV/IO access', `Epinephrine every ${epiEvery}`, 'Amiodarone or lidocaine for refractory VF/pVT', 'Consider advanced airway, waveform capnography', 'Treat reversible causes'),
    info('Repeat the loop', 'Back to the rhythm check', 'ROSC: go to post–cardiac arrest care'),
    info('High-quality CPR', `Rate ${CPR.rateMin.value}–${CPR.rateMax.value}/min; depth at least 2 in (5 cm); full recoil`, 'Minimise interruptions; avoid over-ventilation', 'Change compressor every 2 min or sooner', `No advanced airway: ${CPR.ratioNoAirway.value}`, `Advanced airway: 1 breath every ${CPR.breathEverySecWithAirway.value} s`, 'ETCO2 low or falling: reassess CPR'),
    info('Drug doses', `Epinephrine ${EPINEPHRINE.doseMg.value} mg`, `Amiodarone ${amio1} mg, then ${amio2} mg`, `or lidocaine ${lido1.low}–${lido1.high} mg/kg, then ${lido2.low}–${lido2.high} mg/kg`),
    info('H’s', ...REVERSIBLE_CAUSES.value.H),
    info('T’s', ...REVERSIBLE_CAUSES.value.T),
  ],
  bls: [
    step('First', 'Scene safe; check response; shout for help', 'Activate emergency response; send for AED/defibrillator'),
    ask('Breathing and pulse? Decide within 10 s', [
      path('Normal breathing, pulse felt', step('Monitor until advanced care arrives')),
      path('Abnormal breathing, pulse felt', treat('Rescue breathing', '1 breath every 6 s (10/min)', 'Recheck pulse every 2 min; none: start CPR', 'Possible opioid overdose: naloxone if available')),
      path('No breathing or only gasping, no definite pulse',
        treat('Start CPR', 'Cycles of 30 compressions and 2 breaths', 'AED/defibrillator as soon as it arrives', 'Possible opioid overdose: consider naloxone'),
        ask('AED arrives: shockable?', [
          path('Yes', treat('1 shock', 'Resume CPR 2 min at once')),
          path('No', step('Resume CPR 2 min')),
        ]),
        info('Repeat until the advanced team takes over or the person moves')),
    ]),
  ],
  pregnancy: [
    treat('Start BLS/ALS', 'High-quality CPR; defibrillate when indicated', 'Continuous left lateral uterine displacement if fundus at or above the umbilicus'),
    step('Call the maternal arrest team', 'Obstetrics, anaesthesia, neonatology, nursing, pharmacy', 'Look for the cause'),
    ask('', [
      path('Adjust resuscitation', step('In pregnancy', 'Early airway, most experienced operator', 'IV access above the diaphragm', 'On IV magnesium: stop it, give calcium', 'Remove fetal monitors', 'Suspected amniotic fluid embolism: massive transfusion protocol')),
      path('Prepare delivery', step('Resuscitative delivery', 'If fundus at or above the umbilicus')),
    ]),
    treat('Aim to deliver by 5 min if no ROSC', 'Depends on local resources'),
    ask('', [
      path('Patient', step('Continue ALS')),
      path('Newborn', step('Neonatal resuscitation')),
    ]),
    info('Causes A–H', 'A: anaesthetic complications', 'B: bleeding', 'C: cardiovascular', 'D: drugs', 'E: embolism (amniotic fluid or pulmonary)', 'F: fever', 'G: general (H’s and T’s)', 'H: hypertension, e.g. pre-eclampsia'),
  ],
  lvad: [
    step('Unresponsive, durable LVAD', 'Support ventilation if needed', 'Assess perfusion (a pulse may be absent)'),
    ask('Perfusion adequate? Any one of', [
      path('Yes', treat('NO chest compressions', 'Treat non-LVAD causes'), step('Keep reassessing perfusion')),
      path('No', treat('DO chest compressions', 'Second rescuer checks LVAD', 'Treat non-LVAD causes'), step('Continue BLS/ALS')),
    ], 'Normal skin colour and temperature', 'Normal capillary refill', 'MAP >50 mm Hg (cuff fails: Doppler or arterial line)', 'ETCO2 >20 mm Hg'),
    step('Contact VAD centre and transfer', 'Keep monitoring perfusion'),
    info('LVAD check / restart', 'Alarms? Pump hum?', 'Driveline and power connected?', 'Replace system controller?'),
    info('Non-LVAD causes', 'Arrhythmia', 'Bleeding / hypovolaemia', 'Hypoglycaemia', 'Hypoxia', 'Overdose', 'Right ventricular failure', 'Sepsis', 'Stroke'),
  ],
  fbao: [
    step('Scene safe; check for severe obstruction', 'Weak or no cough', 'Cannot speak', 'Cyanosis', 'Altered mental status', 'Apnoea'),
    ask('Severe signs?', [
      path('Absent', step('Encourage coughing', 'Keep checking for severe signs')),
      path('Present',
        step('Activate emergency response'),
        ask('Responsive?', [
          path('Yes', treat('Repeat cycles', '5 back blows, then 5 abdominal thrusts', 'Until expelled or unresponsive', 'Late pregnancy or cannot encircle: 5 chest thrusts instead'), info('Object out: monitor until advanced care arrives')),
          path('No', treat('Start CPR, compressions first', 'Look for a visible object before breaths', 'Follow BLS')),
        ])),
    ]),
  ],
  bradycardia: [
    step('Bradycardia with a pulse', 'Typically <50/min'),
    ask('Cardiopulmonary compromise?', [
      path('No', step('Find and treat cause', 'ABCs; consider oxygen', '12-lead ECG', 'Observe')),
      path('Yes',
        step('Support', 'Airway, oxygen; assist breathing if needed', 'Cardiorespiratory monitor; pulse'),
        ask('Still compromised?', [
          path('No', step('Find and treat cause; observe')),
          path('Yes',
            treat('Atropine 1 mg IV bolus', 'Repeat every 3–5 min', 'maximum total 3 mg'),
            treat('If atropine fails', 'Transcutaneous pacing and/or', 'Dopamine 5–20 mcg/kg/min, titrate, taper slowly', 'or epinephrine 2–10 mcg/min, titrate'),
            step('Consider', 'Expert consultation', 'Transvenous pacing')),
        ])),
    ], 'Hypotension', 'Acute altered mental status', 'Shock', 'Ischaemic chest discomfort', 'Acute heart failure'),
    info('Possible causes', 'Ischaemia / infarction', 'Drugs or toxins (calcium-channel blockers, β-blockers, digoxin)', 'Hypoxia', 'Electrolytes, e.g. hyperkalaemia'),
  ],
  tachycardia: [
    step('Tachyarrhythmia with a pulse', 'Typically ≥150/min'),
    step('Assess and support', 'Airway; assist breathing; oxygen if hypoxaemic', 'Monitor rhythm, BP, oximetry', 'IV access; 12-lead ECG if available'),
    ask('Unstable because of the rhythm?', [
      path('Yes', treat('Synchronized cardioversion', 'Sedate if feasible', 'Regular narrow complex: consider adenosine')),
      path('No',
        ask('Wide QRS, ≥0.12 s?', [
          path('Yes', treat('Consider', 'Adenosine only if regular and monomorphic', 'Antiarrhythmic infusion', 'Expert consultation')),
          path('No', treat('Narrow QRS', 'Vagal manoeuvres (if regular)', 'Adenosine (if regular)', 'β-blocker or calcium-channel blocker', 'Consider expert')),
        ])),
    ], 'Hypotension', 'Acute altered mental status', 'Shock', 'Ischaemic chest discomfort', 'Acute heart failure'),
    step('If refractory', 'Underlying cause', 'More energy next cardioversion', 'Add an antiarrhythmic', 'Expert consultation'),
    info('Doses', 'Cardioversion energy: device recommendation; unknown: maximum', 'Adenosine 6 mg rapid IV push, flush; then 12 mg if required', 'Procainamide 20–50 mg/min until suppressed, hypotension, QRS widens >50% or 17 mg/kg; then 1–4 mg/min. Avoid in long QT or heart failure', 'Amiodarone 150 mg over 10 min, repeat if VT recurs; then 1 mg/min for the first 6 h'),
  ],
  cardioversion: [
    step('Tachycardia causing serious signs'),
    step('Check rate', '>150/min: prepare immediate cardioversion; brief drug trial may be tried', '≤150/min: immediate cardioversion usually not needed'),
    step('At the bedside', 'Pulse oximeter', 'Suction', 'IV line', 'Intubation equipment'),
    step('Sedate whenever feasible', 'e.g. diazepam ± fentanyl', 'Anaesthesia if readily available'),
    treat('Synchronized energy', 'Atrial fibrillation: 200 J', 'Atrial flutter: 200 J', 'Narrow-complex tachycardia: 100 J', 'Monomorphic VT: 100 J', 'Polymorphic VT: unsynchronized high-energy shock'),
    info('Watch for', 'Resynchronize after each shock if needed', 'Sync delayed and patient critical: unsynchronized shock', 'The tachyarrhythmia chart says to use the device-recommended energy'),
  ],
  'post-arrest': [
    treat('ROSC'),
    step('Airway', care(0)),
    step('Oxygen and ventilation', care(1), care(2)),
    step('Haemodynamics', care(3)),
    step('Early tests', care(4), care(5)),
    treat('Treat cause and complications', care(6)),
    step('Assess off sedation and blockade, if able'),
    ask('Follows commands?', [
      path('No or unsure', step('Critical care'), treat('Temperature control', care(7), care(8)), step('EEG', care(10)), step('Angiography', care(9)), step('Prognosis', care(13))),
      path('Yes', step('Critical care'), step('Angiography', care(9))),
    ]),
    info('Ongoing care', care(11), care(12)),
  ],
  'tor-als': termination('Arrest not witnessed', 'No bystander CPR', 'No ROSC before transport', 'No shock delivered before transport'),
  'tor-bls': termination('Arrest not witnessed by EMS personnel', 'No ROSC before transport', 'No AED shock delivered before transport'),
}

/** The AHA's own index of these charts. The app links to AHA files and does not host them. Needs internet. */
export const ALGORITHMS_URL = 'https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/algorithms'

// File names as listed in web search results for cpr.heart.org on 2026-12-01.
const pdf = (file: string) => `https://cpr.heart.org/-/media/CPR-Files/CPR-Guidelines-Files/2025-Algorithms/${file}.pdf?sc_lang=en`

export const ALGORITHM_GROUPS = [
  { id: 'arrest', label: 'Arrest' },
  { id: 'special', label: 'Special' },
  { id: 'pulse', label: 'With pulse' },
  { id: 'after', label: 'ROSC / stop' },
] as const

export interface ReferenceAlgorithm {
  id: string
  group: (typeof ALGORITHM_GROUPS)[number]['id']
  title: string
  /** Title of the AHA chart whose picture belongs here. */
  chart: string
  /** CodeRunner's flowchart; absent for the live arrest chart. */
  flow?: FlowNode[]
  /** The chart on the AHA website. */
  url: string
  /** Prehospital rule: must never be read as in-hospital guidance. */
  outOfHospital?: boolean
}

const CHARTS: ReferenceAlgorithm[] = [
  { id: 'arrest', group: 'arrest', title: 'Adult cardiac arrest', chart: 'Adult Cardiac Arrest Algorithm (VF/pVT/Asystole/PEA)', url: pdf('Algorithm-ACLS-CA-250527') },
  { id: 'arrest-cycle', group: 'arrest', title: 'Arrest cycle and CPR quality', chart: 'Adult Cardiac Arrest Circular Algorithm', url: pdf('Algorithm-ACLS-CA-Circular-250620') },
  { id: 'bls', group: 'arrest', title: 'Basic life support (professionals)', chart: 'Adult Basic Life Support Algorithm for Health Care Professionals', url: pdf('Algorithm-BLS-Adult-Healthcare-250701') },
  { id: 'pregnancy', group: 'special', title: 'Arrest in pregnancy', chart: 'Cardiac Arrest in Pregnancy Algorithm', url: pdf('Algorithm-SC-ACLS-CA-in-Pregnancy-250620') },
  { id: 'lvad', group: 'special', title: 'Durable LVAD, unresponsive', chart: 'Adult and Pediatric Durable Left Ventricular Assist Device Algorithm', url: pdf('Algorithm-SC-ACLS-LVAD-250515') },
  { id: 'fbao', group: 'special', title: 'Choking (foreign-body obstruction)', chart: 'Adult Foreign-Body Airway Obstruction', url: pdf('Algorithm-BLS-Adult-FBAO-250630') },
  { id: 'bradycardia', group: 'pulse', title: 'Bradycardia with a pulse', chart: 'Adult Bradycardia With a Pulse Algorithm', url: pdf('Algorithm-ACLS-Bradycardia-250514') },
  { id: 'tachycardia', group: 'pulse', title: 'Tachyarrhythmia with a pulse', chart: 'Adult Tachyarrhythmia With a Pulse Algorithm', url: pdf('Algorithm-ACLS-Tachycardia-250514') },
  { id: 'cardioversion', group: 'pulse', title: 'Electrical cardioversion', chart: 'Electrical Cardioversion Algorithm', url: pdf('Algorithm-ACLS-Electrical-Cardioversion-250514') },
  { id: 'post-arrest', group: 'after', title: 'Post–cardiac arrest care', chart: 'Adult Post–Cardiac Arrest Care Algorithm', url: pdf('PCAC-Algorithm-ACLS-PCAC-250527') },
  { id: 'tor-als', group: 'after', title: 'Termination rule: ALS', chart: 'ALS Termination of Resuscitation', outOfHospital: true, url: pdf('Algorithm-ALS-Termination-of-Resusc-250514') },
  { id: 'tor-bls', group: 'after', title: 'Termination rule: BLS / universal', chart: 'BLS/Universal Termination of Resuscitation Rules', outOfHospital: true, url: pdf('Algorithm-BLS-Termination-of-Resusc-250514') },
]

export const REFERENCE_ALGORITHMS: ReferenceAlgorithm[] = CHARTS.map(c => ({ ...c, flow: FLOWS[c.id] }))

const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Which chart a picture belongs to, judged by its file name being the chart's title. */
export function matchChart(fileName: string): ReferenceAlgorithm | undefined {
  const name = plain(fileName.replace(/\.[^.]+$/, '').replace(/^\d+[ ._-]+/, '').replace(/\s*(\(\d+\)|\d+)$/, ''))
  return REFERENCE_ALGORITHMS.find(a => plain(a.title) === name)
}
