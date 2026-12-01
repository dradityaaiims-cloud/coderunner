import { describe, expect, it } from 'vitest'
import { ALGORITHM_GROUPS, REFERENCE_ALGORITHMS } from './algorithms'

const text = (id: string) => {
  const a = REFERENCE_ALGORITHMS.find(x => x.id === id)!
  return [a.title, a.when, a.caution ?? '', ...a.sections.flatMap(s => [s.heading, ...s.items])].join(' | ')
}

describe('reference algorithms', () => {
  it('has all twelve, uniquely identified', () => {
    expect(new Set(REFERENCE_ALGORITHMS.map(a => a.id)).size).toBe(12)
  })

  it('puts every algorithm in a listed group and leaves no group empty', () => {
    const groups = ALGORITHM_GROUPS.map(g => g.id)
    expect(REFERENCE_ALGORITHMS.every(a => groups.includes(a.group))).toBe(true)
    for (const g of groups) expect(REFERENCE_ALGORITHMS.some(a => a.group === g)).toBe(true)
  })

  it('has no empty section', () => {
    for (const a of REFERENCE_ALGORITHMS) {
      expect(a.sections.length).toBeGreaterThan(0)
      for (const s of a.sections) expect(s.items.length, `${a.id}: ${s.heading}`).toBeGreaterThan(0)
    }
  })

  // Second entry of the numbers on the supplied AHA charts, to catch typing slips.
  it.each([
    ['arrest', ['1 mg every 3–5 min', '300 mg', '150 mg', '1–1.5 mg/kg', '0.5–0.75 mg/kg', '120–200 J', '360 J', '100–120/min', '30:2', 'every 6 s']],
    ['bradycardia', ['<50/min', 'Atropine 1 mg', '3–5 min', 'maximum total 3 mg', '5–20 mcg/kg/min', '2–10 mcg/min']],
    ['tachycardia', ['≥150/min', '≥0.12 s', '6 mg', '12 mg', '20–50 mg/min', '17 mg/kg', '1–4 mg/min', '150 mg over 10 min', '1 mg/min for the first 6 h', '>50%']],
    ['cardioversion', ['>150/min', 'Atrial fibrillation: 200 J', 'Atrial flutter: 200 J', 'Narrow-complex tachycardia: 100 J', 'Monomorphic VT: 100 J', 'unsynchronized']],
    ['lvad', ['MAP >50 mm Hg', '>20 mm Hg']],
    ['pregnancy', ['5 min', 'umbilicus', 'above the diaphragm', 'calcium']],
    ['post-arrest', ['90–98%', '35–45 mm Hg', '≥65 mm Hg', '32–37.5 °C', '72 h']],
    ['fbao', ['5 back blows', '5 abdominal thrusts', '5 chest thrusts']],
    ['bls', ['10 s', 'every 6 s', '30 compressions', '2 breaths', 'naloxone']],
  ])('%s carries the printed values', (id, values) => {
    for (const v of values) expect(text(id)).toContain(v)
  })

  it('labels both termination rules as out-of-hospital', () => {
    for (const id of ['tor-als', 'tor-bls']) expect(text(id)).toMatch(/out-of-hospital/i)
  })
})
