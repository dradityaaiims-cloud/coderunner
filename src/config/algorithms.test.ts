import { describe, expect, it } from 'vitest'
import { ALGORITHM_GROUPS, matchChart, REFERENCE_ALGORITHMS } from './algorithms'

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
