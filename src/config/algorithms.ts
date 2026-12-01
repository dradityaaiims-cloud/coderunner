/**
 * The charts listed on the Algorithms tab. The app shows only the user's own picture of each one, stored on
 * their device. AHA artwork is not included in this repository.
 */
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
  /** Prehospital rule: must never be read as in-hospital guidance. */
  outOfHospital?: boolean
}

export const REFERENCE_ALGORITHMS: ReferenceAlgorithm[] = [
  { id: 'arrest', group: 'arrest', title: 'Adult cardiac arrest', chart: 'Adult Cardiac Arrest Algorithm (VF/pVT/Asystole/PEA)' },
  { id: 'arrest-cycle', group: 'arrest', title: 'Arrest cycle and CPR quality', chart: 'Adult Cardiac Arrest Circular Algorithm' },
  { id: 'bls', group: 'arrest', title: 'Basic life support (professionals)', chart: 'Adult Basic Life Support Algorithm for Health Care Professionals' },
  { id: 'pregnancy', group: 'special', title: 'Arrest in pregnancy', chart: 'Cardiac Arrest in Pregnancy Algorithm' },
  { id: 'lvad', group: 'special', title: 'Durable LVAD, unresponsive', chart: 'Adult and Pediatric Durable Left Ventricular Assist Device Algorithm' },
  { id: 'fbao', group: 'special', title: 'Choking (foreign-body obstruction)', chart: 'Adult Foreign-Body Airway Obstruction' },
  { id: 'bradycardia', group: 'pulse', title: 'Bradycardia with a pulse', chart: 'Adult Bradycardia With a Pulse Algorithm' },
  { id: 'tachycardia', group: 'pulse', title: 'Tachyarrhythmia with a pulse', chart: 'Adult Tachyarrhythmia With a Pulse Algorithm' },
  { id: 'cardioversion', group: 'pulse', title: 'Electrical cardioversion', chart: 'Electrical Cardioversion Algorithm' },
  { id: 'post-arrest', group: 'after', title: 'Post–cardiac arrest care', chart: 'Adult Post–Cardiac Arrest Care Algorithm' },
  { id: 'tor-als', group: 'after', title: 'Termination rule: ALS', chart: 'ALS Termination of Resuscitation', outOfHospital: true },
  { id: 'tor-bls', group: 'after', title: 'Termination rule: BLS / universal', chart: 'BLS/Universal Termination of Resuscitation Rules', outOfHospital: true },
]

const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Which chart a picture belongs to, judged by its file name being the chart's title. */
export function matchChart(fileName: string): ReferenceAlgorithm | undefined {
  const name = plain(fileName.replace(/\.[^.]+$/, '').replace(/^\d+[ ._-]+/, '').replace(/\s*(\(\d+\)|\d+)$/, ''))
  return REFERENCE_ALGORITHMS.find(a => plain(a.title) === name)
}
