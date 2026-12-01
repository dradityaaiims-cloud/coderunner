import { describe, expect, it } from 'vitest'
import { ALGORITHM_GROUPS, matchChart, REFERENCE_ALGORITHMS, type FlowNode } from './algorithms'

describe('reference algorithms', () => {
  it('has all twelve, uniquely identified', () => {
    expect(new Set(REFERENCE_ALGORITHMS.map(a => a.id)).size).toBe(12)
  })

  it('puts every algorithm in a listed group and leaves no group empty', () => {
    const groups = ALGORITHM_GROUPS.map(g => g.id)
    expect(REFERENCE_ALGORITHMS.every(a => groups.includes(a.group))).toBe(true)
    for (const g of groups) expect(REFERENCE_ALGORITHMS.some(a => a.group === g)).toBe(true)
  })

  it('labels both termination rules as out-of-hospital', () => {
    for (const id of ['tor-als', 'tor-bls']) expect(REFERENCE_ALGORITHMS.find(a => a.id === id)?.outOfHospital).toBe(true)
  })
})

const flat = (flow: FlowNode[]): string[] => flow.flatMap(n => n.type === 'ask'
  ? [n.title ?? '', ...(n.items ?? []), ...n.paths.flatMap(p => [p.label, ...flat(p.flow)])]
  : [n.title ?? '', ...(n.items ?? [])])
const text = (id: string) => flat(REFERENCE_ALGORITHMS.find(a => a.id === id)!.flow!).join(' | ')

describe('flowcharts', () => {
  it('draws every chart except the live arrest chart, which comes from the state machine', () => {
    expect(REFERENCE_ALGORITHMS.filter(a => !a.flow).map(a => a.id)).toEqual(['arrest'])
  })

  it('has no empty box or empty path', () => {
    const check = (flow: FlowNode[], where: string) => {
      expect(flow.length, where).toBeGreaterThan(0)
      for (const n of flow) {
        expect(n.title || n.items?.length || n.type === 'ask', where).toBeTruthy()
        if (n.type === 'ask') for (const p of n.paths) check(p.flow, `${where} > ${p.label}`)
      }
    }
    for (const a of REFERENCE_ALGORITHMS) if (a.flow) check(a.flow, a.id)
  })

  // Second entry of the numbers on the supplied AHA charts, to catch typing slips.
  it.each([
    ['arrest-cycle', ['100–120/min', '30:2', 'every 6 s', '3–5 min', 'Hypovolemia', 'Tamponade']],
    ['bradycardia', ['<50/min', 'Atropine 1 mg', '3–5 min', 'maximum total 3 mg', '5–20 mcg/kg/min', '2–10 mcg/min']],
    ['tachycardia', ['≥150/min', '≥0.12 s', '6 mg', '12 mg', '20–50 mg/min', '17 mg/kg', '1–4 mg/min', '150 mg over 10 min', '1 mg/min for the first 6 h', '>50%']],
    ['cardioversion', ['>150/min', 'Atrial fibrillation: 200 J', 'Atrial flutter: 200 J', 'Narrow-complex tachycardia: 100 J', 'Monomorphic VT: 100 J', 'unsynchronized']],
    ['lvad', ['MAP >50 mm Hg', '>20 mm Hg', 'NO chest compressions']],
    ['pregnancy', ['5 min', 'umbilicus', 'above the diaphragm', 'calcium']],
    ['post-arrest', ['90–98%', '35–45 mm Hg', '≥65 mm Hg', '32–37.5 °C', '72 h']],
    ['fbao', ['5 back blows', '5 abdominal thrusts', '5 chest thrusts']],
    ['bls', ['10 s', 'every 6 s', '30 compressions', '2 breaths', 'naloxone']],
  ])('%s carries the printed values', (id, values) => {
    for (const v of values) expect(text(id)).toContain(v)
  })
})

describe('official chart links', () => {
  it('gives every chart its own PDF on the AHA site', () => {
    for (const a of REFERENCE_ALGORITHMS) {
      expect(a.url).toMatch(/^https:\/\/cpr\.heart\.org\/-\/media\/CPR-Files\/CPR-Guidelines-Files\/2025-Algorithms\/[\w-]+\.pdf\?sc_lang=en$/)
    }
    expect(new Set(REFERENCE_ALGORITHMS.map(a => a.url)).size).toBe(12)
  })
})

describe('matching a picture file to its chart', () => {
  it('matches every title used as a file name, whatever the punctuation', () => {
    for (const a of REFERENCE_ALGORITHMS) {
      expect(matchChart(`${a.title.replace(/[/:]/g, '')}.JPG`)?.id).toBe(a.id)
    }
  })

  it('ignores a leading number and a copy suffix', () => {
    expect(matchChart('01 Adult cardiac arrest 2.jpeg')?.id).toBe('arrest')
    expect(matchChart('Bradycardia with a pulse (1).png')?.id).toBe('bradycardia')
  })

  it('does not guess for an unknown name', () => {
    expect(matchChart('IMG_4021.jpg')).toBeUndefined()
    expect(matchChart('Adult.jpg')).toBeUndefined()
  })
})
