/**
 * The charts listed on the Algorithms tab. The app shows only the user's own picture of each one, stored on
 * their device. AHA artwork is not included in this repository.
 */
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
  /** The chart on the AHA website. */
  url: string
  /** Prehospital rule: must never be read as in-hospital guidance. */
  outOfHospital?: boolean
}

export const REFERENCE_ALGORITHMS: ReferenceAlgorithm[] = [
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

const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Which chart a picture belongs to, judged by its file name being the chart's title. */
export function matchChart(fileName: string): ReferenceAlgorithm | undefined {
  const name = plain(fileName.replace(/\.[^.]+$/, '').replace(/^\d+[ ._-]+/, '').replace(/\s*(\(\d+\)|\d+)$/, ''))
  return REFERENCE_ALGORITHMS.find(a => plain(a.title) === name)
}
