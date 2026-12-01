import { describe, expect, it } from 'vitest'
import { add, derive, ccf, editEntry, editTime, parseSaved, type Draft, type Ev } from './code'
import { buildPdf, buildReport, canonicalDrug, clockToMs, pdfSafe, pdfName } from './report'

const T0 = new Date(2026, 11, 1, 14, 0, 0).getTime()
const at = (sec: number) => T0 + sec * 1000
const code = (...steps: [number, Draft][]) =>
  steps.reduce<Ev[]>((log, [s, d]) => add(log, d, at(s)), add([], { type: 'start' }, T0))

const shortCode = () => code(
  [30, { type: 'rhythm', rhythm: 'VF_PVT' }], [35, { type: 'shock', joules: 200 }], [40, { type: 'resume' }],
  [100, { type: 'drug', drug: 'epinephrine', dose: '1 mg' }],
  [150, { type: 'check', key: 'Hypoxia', on: true }],
  [200, { type: 'rhythm', rhythm: 'ROSC' }],
)
const value = (r: ReturnType<typeof buildReport>, label: string) => r.summary.find(([k]) => k === label)?.[1]

describe('late entries in the report', () => {
  it('marks an entry added afterwards and keeps it in time order', () => {
    const log = add(shortCode(), { type: 'drug', drug: 'calcium', dose: '1 g' }, at(120), true)
    const i = log.findIndex(e => e.type === 'drug' && e.drug === 'calcium')
    expect(log[i]).toMatchObject({ t: at(120), added: true })
    expect(log[i + 1].t).toBe(at(150))
  })

  it('a rhythm added afterwards documents it without stopping compressions', () => {
    const log = add(code([100, { type: 'drug', drug: 'epinephrine', dose: '1 mg' }]), { type: 'rhythm', rhythm: 'PEA' }, at(50), true)
    expect(derive(log)).toMatchObject({ compressing: true, box: 1 })
    expect(ccf(log, at(200))).toBe(1)
  })

  it('ROSC added afterwards still ends the arrest', () => {
    const log = add(code(), { type: 'rhythm', rhythm: 'ROSC' }, at(90), true)
    expect(derive(log)).toMatchObject({ status: 'rosc', roscT: at(90) })
  })

  it('edits details and marks the entry edited', () => {
    const log = editEntry(shortCode(), 3, { joules: 150 })
    expect(log.find(e => e.id === 3)).toMatchObject({ joules: 150, edited: true })
  })

  it('never lets an edit change the type, id or time', () => {
    const log = editEntry(shortCode(), 3, { type: 'pause', id: 99, t: 0 } as never)
    expect(log.find(e => e.id === 3)).toMatchObject({ type: 'shock', t: at(35) })
  })

  it('marks a corrected time as edited', () => {
    expect(editTime(shortCode(), 3, at(36), at(500)).find(e => e.id === 3)?.edited).toBe(true)
  })

  it('keeps the marks through save and reload', () => {
    const log = add(shortCode(), { type: 'shock', joules: 200 }, at(60), true)
    expect(parseSaved(JSON.stringify(log))).toEqual(log)
  })
})

describe('drug names', () => {
  it('maps a typed name or label back to the known id', () => {
    expect(canonicalDrug(' Epinephrine ')).toBe('epinephrine')
    expect(canonicalDrug('Sodium bicarbonate')).toBe('bicarbonate')
    expect(canonicalDrug('Naloxone')).toBe('Naloxone')
  })
})

describe('clock time entry', () => {
  it('reads a clock time on the day of the code', () => {
    expect(clockToMs(T0, '14:05:30')).toBe(at(330))
    expect(clockToMs(T0, '14:05')).toBe(at(300))
  })

  it('treats an earlier clock time as after midnight', () => {
    const late = new Date(2026, 11, 1, 23, 50).getTime()
    expect(clockToMs(late, '00:10')).toBe(new Date(2026, 11, 2, 0, 10).getTime())
  })

  it('treats a time just before the start as the same day, to be clamped', () => {
    expect(clockToMs(T0, '13:59')).toBe(at(-60))
  })

  it('rejects an empty or broken value', () => {
    expect(clockToMs(T0, '')).toBeNull()
    expect(clockToMs(T0, '99:00')).toBeNull()
  })
})

describe('code report', () => {
  const r = () => buildReport(shortCode(), { 'Team leader': 'Dr A', Notes: '  ' }, at(900))

  it('summarises counts, rhythm, outcome and compression fraction', () => {
    expect(value(r(), 'Initial rhythm')).toBe('VF / pVT')
    expect(value(r(), 'Shocks')).toBe('1')
    expect(value(r(), 'Epinephrine doses')).toBe('1')
    expect(value(r(), 'ROSC')).toBe('14:03:20 (+3:20)')
    expect(value(r(), 'Time to first shock')).toBe('0:35')
    expect(value(r(), 'Time to first epinephrine')).toBe('1:40')
    expect(value(r(), 'Compression fraction')).toMatch(/^9\d%$|^8\d%$/)
  })

  it('stops the duration at ROSC', () => {
    expect(value(r(), 'Total duration')).toBe('3:20') // not 15:00, the time of viewing
  })

  it('lists filled-in details only, plus checked items', () => {
    expect(r().details).toEqual([['Team leader', 'Dr A']])
    expect(r().checked).toEqual(['Hypoxia'])
  })

  it('has a timeline row for every non-checklist entry', () => {
    expect(r().timeline).toHaveLength(shortCode().length - 1)
    expect(r().timeline[2]).toMatchObject({ clock: '14:00:35', elapsed: '0:35', text: 'Shock 200 J', mark: '' })
  })
})

describe('PDF', () => {
  it('replaces characters the built-in PDF font cannot draw', () => {
    expect(pdfSafe('SpO2 90–98%, MAP ≥65 → ☑ patient’s')).toBe("SpO2 90-98%, MAP >=65 -> [x] patient's")
    expect(pdfSafe('naïve 37 °C 漢')).toBe('naïve 37 °C ?')
  })

  it('produces a PDF that spans pages for a long code', () => {
    let log = shortCode()
    for (let i = 0; i < 90; i++) log = add(log, { type: 'pulse', present: false }, at(210 + i))
    const doc = buildPdf(buildReport(log, { Notes: 'x '.repeat(600) }, at(900)))
    expect(doc.getNumberOfPages()).toBeGreaterThan(1)
    expect(new TextDecoder().decode(doc.output('arraybuffer').slice(0, 5))).toBe('%PDF-')
  })

  it('names the file by code start, with no patient information', () => {
    expect(pdfName(T0)).toBe('coderunner-20261201-1400.pdf')
  })
})
