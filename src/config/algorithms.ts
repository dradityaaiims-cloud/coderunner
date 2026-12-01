/**
 * Reference algorithm summaries for the Algorithms tab.
 *
 * Written for CodeRunner, in its own wording, from the 2025 AHA algorithm charts the physician supplied
 * on 2026-12-01. They are NOT AHA material and are NOT yet clinically reviewed. The AHA artwork is not
 * included in this repository. To audit: compare each entry with the chart named in `chart`.
 * Values shared with the code runner come from acls.ts, so there is one place to change them.
 */
import { AMIODARONE, CPR, EPINEPHRINE, LIDOCAINE, POST_ROSC, REVERSIBLE_CAUSES, SHOCK } from './acls'

export const ALGORITHMS_URL = 'https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/algorithms'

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
  /** One line: when to open this one. */
  when: string
  /** Shown prominently above the steps. */
  caution?: string
  /** Title of the AHA chart this summarises. */
  chart: string
  sections: { heading: string; items: string[] }[]
}

const range = (r: { low: number; high: number }) => `${r.low}–${r.high}`
const [lido1, lido2] = LIDOCAINE.doseMgPerKg.value
const [amio1, amio2] = AMIODARONE.doseMg.value
const epiEvery = `${EPINEPHRINE.intervalMinSec.value / 60}–${EPINEPHRINE.intervalMaxSec.value / 60} min`
const rate = `${CPR.rateMin.value}–${CPR.rateMax.value}/min`

export const REFERENCE_ALGORITHMS: ReferenceAlgorithm[] = [
  // ─── Arrest ───
  {
    id: 'arrest', group: 'arrest', title: 'Adult cardiac arrest', chart: 'Adult Cardiac Arrest Algorithm (VF/pVT/Asystole/PEA)',
    when: 'No pulse: shockable and non-shockable paths',
    sections: [
      { heading: 'Start', items: ['CPR, bag-mask ventilation with oxygen, attach monitor/defibrillator', 'Is the rhythm shockable?'] },
      { heading: 'VF / pVT', items: ['Shock → CPR 2 min, get IV/IO access', 'Still shockable: shock → CPR 2 min, epinephrine, consider advanced airway and capnography', 'Still shockable: shock → CPR 2 min, amiodarone or lidocaine, treat reversible causes', 'Repeat from the second shock while shockable'] },
      { heading: 'Asystole / PEA', items: ['Epinephrine as soon as possible', 'CPR 2 min: IV/IO access, epinephrine, consider advanced airway and capnography', 'Still not shockable: CPR 2 min, treat reversible causes', 'Becomes shockable: go to the shock step (box 5)'] },
      { heading: 'No longer shockable / no ROSC', items: ['No ROSC: continue non-shockable CPR', 'ROSC: post–cardiac arrest care', 'Consider whether to continue resuscitation'] },
      { heading: 'CPR', items: [`${rate}; ${CPR.ratioNoAirway.value} without advanced airway, else 1 breath every ${CPR.breathEverySecWithAirway.value} s`] },
      { heading: 'Drugs (IV/IO)', items: [`Epinephrine ${EPINEPHRINE.doseMg.value} mg every ${epiEvery}`, `Amiodarone ${amio1} mg bolus, then ${amio2} mg`, `or lidocaine ${range(lido1)} mg/kg, then ${range(lido2)} mg/kg`] },
      { heading: 'Shock energy', items: [`Biphasic: per manufacturer (e.g. first ${range(SHOCK.biphasicInitialJ.value)} J); unknown: maximum. Later shocks equal or higher`, `Monophasic: ${SHOCK.monophasicJ.value} J`] },
    ],
  },
  {
    id: 'arrest-cycle', group: 'arrest', title: 'Arrest cycle and CPR quality', chart: 'Adult Cardiac Arrest Circular Algorithm',
    when: 'The repeating 2-minute loop, airway and causes',
    sections: [
      { heading: 'Each 2-minute loop', items: ['Check rhythm; shock if VF/pVT; resume CPR at once', `IV/IO access; epinephrine every ${epiEvery}; amiodarone or lidocaine for refractory VF/pVT`, 'Consider advanced airway with waveform capnography', 'Treat reversible causes; watch CPR quality', 'ROSC: leave the loop for post-arrest care'] },
      { heading: 'High-quality CPR', items: [`Rate ${rate}; depth at least 2 in (5 cm); full recoil`, 'Minimise interruptions; avoid over-ventilation', 'Change compressor every 2 min or sooner if tired', `No advanced airway: ${CPR.ratioNoAirway.value}`, `Advanced airway: 1 breath every ${CPR.breathEverySecWithAirway.value} s, continuous compressions`, 'ETCO2 low or falling: reassess CPR quality'] },
      { heading: 'Advanced airway', items: ['Endotracheal tube or supraglottic device', 'Confirm and monitor placement with waveform capnography or capnometry'] },
      { heading: 'H’s', items: REVERSIBLE_CAUSES.value.H },
      { heading: 'T’s', items: REVERSIBLE_CAUSES.value.T },
    ],
  },
  {
    id: 'bls', group: 'arrest', title: 'Basic life support (professionals)', chart: 'Adult Basic Life Support Algorithm for Health Care Professionals',
    when: 'First responder, before the code team (adults; signs of puberty = adult)',
    sections: [
      { heading: 'First steps', items: ['Scene safe; check responsiveness; shout for help', 'Activate emergency response; send for AED/defibrillator', 'Check breathing and pulse together; decide within 10 s'] },
      { heading: 'Breathing normally, pulse felt', items: ['Monitor until advanced care arrives'] },
      { heading: 'Abnormal breathing, pulse felt', items: ['1 breath every 6 s (10/min)', 'Recheck pulse every 2 min; no pulse: start CPR', 'Possible opioid overdose: give naloxone if available'] },
      { heading: 'No breathing or only gasping, no definite pulse', items: ['Cycles of 30 compressions and 2 breaths', 'Use the AED/defibrillator as soon as it arrives', 'Possible opioid overdose: consider naloxone'] },
      { heading: 'When the AED arrives', items: ['Shockable: 1 shock, then CPR 2 min straight away', 'Not shockable: CPR 2 min straight away', 'Repeat until advanced team takes over or the person moves'] },
    ],
  },

  // ─── Special situations ───
  {
    id: 'pregnancy', group: 'special', title: 'Arrest in pregnancy', chart: 'Cardiac Arrest in Pregnancy Algorithm',
    when: 'Pregnant patient in cardiac arrest',
    caution: 'Goal: delivery by 5 min if no ROSC (uterus at or above the umbilicus). Depends on local resources.',
    sections: [
      { heading: 'Immediately', items: ['High-quality CPR; defibrillate when indicated', 'Continuous left lateral uterine displacement if fundus at or above the umbilicus', 'Call the maternal arrest team (obstetrics, anaesthesia, neonatology, nursing, pharmacy)', 'Look for the cause'] },
      { heading: 'Adjust resuscitation', items: ['Early airway by the most experienced operator (often difficult)', 'IV access above the diaphragm', 'On IV magnesium: stop it and give calcium', 'Remove fetal monitors', 'Suspected amniotic fluid embolism: massive transfusion protocol'] },
      { heading: 'Delivery', items: ['Prepare resuscitative delivery early if fundus at or above the umbilicus', 'Aim to deliver by 5 min without ROSC', 'Continue ALS for the patient; neonatal resuscitation for the newborn'] },
      { heading: 'Causes A–H', items: ['A: anaesthetic complications', 'B: bleeding', 'C: cardiovascular', 'D: drugs', 'E: embolism (amniotic fluid or pulmonary)', 'F: fever', 'G: general causes (H’s and T’s)', 'H: hypertension, e.g. pre-eclampsia'] },
    ],
  },
  {
    id: 'lvad', group: 'special', title: 'Durable LVAD, unresponsive', chart: 'Adult and Pediatric Durable Left Ventricular Assist Device Algorithm',
    when: 'Adult or child with an LVAD who is unresponsive',
    caution: 'A pulse may be absent. Decide on compressions from PERFUSION, not pulse.',
    sections: [
      { heading: 'First', items: ['Support ventilation if needed', 'Assess perfusion'] },
      { heading: 'Perfusion adequate if ANY of', items: ['Normal skin colour and temperature', 'Normal capillary refill', 'MAP >50 mm Hg (cuff fails: Doppler or arterial line)', 'ETCO2 >20 mm Hg'] },
      { heading: 'Adequate: NO chest compressions', items: ['Assess and treat non-LVAD causes', 'Keep reassessing perfusion'] },
      { heading: 'Inadequate: DO chest compressions', items: ['Continue BLS/ALS', 'Second rescuer checks LVAD function', 'Assess and treat non-LVAD causes'] },
      { heading: 'LVAD check / restart', items: ['Alarms? Pump hum?', 'Driveline connected? Power connected?', 'Does the system controller need replacing?'] },
      { heading: 'Non-LVAD causes', items: ['Arrhythmia', 'Bleeding / hypovolaemia', 'Hypoglycaemia', 'Hypoxia', 'Overdose', 'Right ventricular failure', 'Sepsis', 'Stroke'] },
      { heading: 'Then', items: ['Contact the VAD centre and transfer; keep monitoring perfusion'] },
    ],
  },
  {
    id: 'fbao', group: 'special', title: 'Choking (foreign-body obstruction)', chart: 'Adult Foreign-Body Airway Obstruction',
    when: 'Adult with a suspected foreign body in the airway',
    sections: [
      { heading: 'Signs of severe obstruction', items: ['Weak or no cough', 'Cannot speak', 'Cyanosis', 'Altered mental status', 'Apnoea'] },
      { heading: 'No severe signs', items: ['Encourage coughing; keep watching for severe signs'] },
      { heading: 'Severe, responsive', items: ['Activate emergency response', 'Repeat: 5 back blows, then 5 abdominal thrusts, until expelled or unresponsive', 'Late pregnancy or cannot encircle abdomen: 5 chest thrusts instead', 'Object out: monitor until advanced care arrives'] },
      { heading: 'Unresponsive', items: ['Start CPR, compressions first (BLS algorithm)', 'Look for a visible object before giving breaths'] },
    ],
  },

  // ─── With a pulse ───
  {
    id: 'bradycardia', group: 'pulse', title: 'Bradycardia with a pulse', chart: 'Adult Bradycardia With a Pulse Algorithm',
    when: 'Typically heart rate <50/min',
    sections: [
      { heading: 'Compromise? (any)', items: ['Hypotension', 'Acutely altered mental status', 'Shock', 'Ischaemic chest discomfort', 'Acute heart failure'] },
      { heading: 'No compromise', items: ['Find and treat the cause: ABCs, consider oxygen, 12-lead ECG', 'Observe'] },
      { heading: 'Compromise: support', items: ['Airway and oxygen; positive-pressure ventilation if needed', 'Cardiorespiratory monitor; monitor pulse'] },
      { heading: 'Persisting with compromise', items: ['Atropine 1 mg IV bolus, repeat every 3–5 min, maximum total 3 mg', 'Atropine fails: transcutaneous pacing and/or dopamine or epinephrine infusion', 'Dopamine 5–20 mcg/kg/min, titrate, taper slowly', 'Epinephrine 2–10 mcg/min, titrate', 'Consider expert consultation and transvenous pacing'] },
      { heading: 'Possible causes', items: ['Ischaemia / infarction', 'Drugs or toxins (calcium-channel blockers, β-blockers, digoxin)', 'Hypoxia', 'Electrolytes, e.g. hyperkalaemia'] },
    ],
  },
  {
    id: 'tachycardia', group: 'pulse', title: 'Tachyarrhythmia with a pulse', chart: 'Adult Tachyarrhythmia With a Pulse Algorithm',
    when: 'Typically heart rate ≥150/min',
    sections: [
      { heading: 'Support', items: ['Airway; assist breathing; oxygen if hypoxaemic', 'Monitor rhythm, blood pressure, oximetry; IV access; 12-lead ECG if available'] },
      { heading: 'Unstable (hypotension, altered mentation, shock, ischaemic pain, acute heart failure)', items: ['Synchronized cardioversion; sedate if feasible', 'Regular narrow complex: consider adenosine', 'Energy: device recommendation; unknown: maximum'] },
      { heading: 'Stable, wide QRS (≥0.12 s)', items: ['Adenosine only if regular and monomorphic', 'Antiarrhythmic infusion; expert consultation'] },
      { heading: 'Stable, narrow QRS', items: ['Vagal manoeuvres (if regular)', 'Adenosine (if regular)', 'β-blocker or calcium-channel blocker; consider expert'] },
      { heading: 'Adenosine IV', items: ['6 mg rapid push with saline flush; then 12 mg if required'] },
      { heading: 'Procainamide IV (stable wide QRS)', items: ['20–50 mg/min until suppressed, hypotension, QRS widens >50%, or 17 mg/kg given', 'Maintenance 1–4 mg/min', 'Avoid with long QT or heart failure'] },
      { heading: 'Amiodarone IV (stable wide QRS)', items: ['150 mg over 10 min; repeat if VT recurs', 'Then 1 mg/min for the first 6 h'] },
      { heading: 'Refractory', items: ['Underlying cause', 'More energy for next cardioversion', 'Add an antiarrhythmic', 'Expert consultation'] },
    ],
  },
  {
    id: 'cardioversion', group: 'pulse', title: 'Electrical cardioversion', chart: 'Electrical Cardioversion Algorithm',
    when: 'Tachycardia causing serious signs or symptoms',
    caution: 'This chart prints fixed energies; the tachyarrhythmia chart defers to the device recommendation.',
    sections: [
      { heading: 'Timing', items: ['Rate >150/min: prepare immediate cardioversion; brief drug trial may be tried', 'Rate ≤150/min: immediate cardioversion usually unnecessary'] },
      { heading: 'At the bedside', items: ['Pulse oximeter', 'Suction', 'IV line', 'Intubation equipment'] },
      { heading: 'Sedation', items: ['Sedate whenever feasible, e.g. diazepam with or without fentanyl', 'Anaesthesia if readily available'] },
      { heading: 'Synchronized energy', items: ['Atrial fibrillation: 200 J', 'Atrial flutter: 200 J', 'Narrow-complex tachycardia: 100 J', 'Monomorphic VT: 100 J', 'Polymorphic VT: unsynchronized high-energy shock (defibrillate)'] },
      { heading: 'Watch for', items: ['Resynchronize after each shock if needed', 'Synchronization delayed and patient critical: unsynchronized shock'] },
    ],
  },

  // ─── After ROSC / stopping ───
  {
    id: 'post-arrest', group: 'after', title: 'Post–cardiac arrest care', chart: 'Adult Post–Cardiac Arrest Care Algorithm',
    when: 'As soon as ROSC is obtained',
    sections: [
      { heading: 'Care steps', items: POST_ROSC.map(r => r.value) },
      { heading: 'Follows commands off sedation and blockade?', items: ['No or unsure: critical care, temperature control, EEG, angiography when appropriate, timed multimodal prognostication', 'Yes: critical care, angiography when appropriate'] },
    ],
  },
  {
    id: 'tor-als', group: 'after', title: 'Termination rule: ALS', chart: 'ALS Termination of Resuscitation',
    when: 'Out-of-hospital arrest, ALS ambulance crews',
    caution: 'Out-of-hospital (EMS) rule. NOT for in-hospital arrest.',
    sections: [
      { heading: 'Criteria', items: ['Arrest not witnessed', 'No bystander CPR', 'No ROSC before transport', 'No shock delivered before transport'] },
      { heading: 'Decision', items: ['All present: consider ending resuscitation', 'Any absent: continue and consider transport'] },
    ],
  },
  {
    id: 'tor-bls', group: 'after', title: 'Termination rule: BLS / universal', chart: 'BLS/Universal Termination of Resuscitation Rules',
    when: 'Out-of-hospital arrest, BLS or tiered EMS',
    caution: 'Out-of-hospital (EMS) rule. NOT for in-hospital arrest.',
    sections: [
      { heading: 'Criteria', items: ['Arrest not witnessed by EMS personnel', 'No ROSC before transport', 'No AED shock delivered before transport'] },
      { heading: 'Decision', items: ['All present: consider ending resuscitation', 'Any absent: continue and consider transport'] },
    ],
  },
]
