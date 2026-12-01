/** The final code report: plain data from the event log, and its PDF rendering. */
import { jsPDF } from 'jspdf'
import { DISCLAIMER, GUIDELINE, OTHER_MEDS, type Rhythm } from '../config/acls'
import { ccf, derive, mmss, type Ev } from './code'

export const RHYTHM_LABEL: Record<Rhythm, string> = { VF_PVT: 'VF / pVT', PEA: 'PEA', ASYSTOLE: 'Asystole', ROSC: 'ROSC achieved' }

/** Free-text fields for what could not be entered during the code. No patient identifiers. */
export const DETAIL_FIELDS = [
  'Location / unit', 'Team leader', 'Recorder', 'Witnessed arrest', 'CPR before team arrival',
  'Airway details', 'ETCO2 values', 'Access details', 'Outcome / disposition', 'Notes',
]
export type Details = Record<string, string>

export const drugName = (drug: string) => OTHER_MEDS.find(m => m.id === drug)?.label ?? drug.charAt(0).toUpperCase() + drug.slice(1)

/** A typed "Epinephrine" must still count as epinephrine. */
export function canonicalDrug(typed: string) {
  const name = typed.trim(), lower = name.toLowerCase()
  return ['epinephrine', 'amiodarone', 'lidocaine'].find(id => id === lower)
    ?? OTHER_MEDS.find(m => m.id === lower || m.label.toLowerCase() === lower)?.id ?? name
}

export function describe(e: Ev): string {
  switch (e.type) {
    case 'start': return 'Code started'
    case 'pause': return 'CPR paused (check)'
    case 'resume': return 'CPR resumed'
    case 'rearrest': return 'Re-arrest'
    case 'terminate': return 'Resuscitation terminated / time of death'
    case 'rhythm': return `Rhythm: ${RHYTHM_LABEL[e.rhythm]}`
    case 'shock': return `Shock ${e.joules} J`
    case 'drug': return `${drugName(e.drug)} ${e.dose || '(dose not entered)'}`
    case 'access': return `${e.route} access`
    case 'airway': return `Advanced airway: ${e.kind}`
    case 'pulse': return `Pulse check: ${e.present ? 'pulse felt' : 'no pulse'}`
    case 'check': return `${e.on ? '[x]' : '[ ]'} ${e.key}`
  }
}

export const clock = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hourCycle: 'h23' })

/** "HH:MM[:SS]" on the day of the code; more than 12 h before the start means after midnight. */
export function clockToMs(startT: number, value: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(value)
  if (!m) return null
  const d = new Date(startT)
  d.setHours(Number(m[1]), Number(m[2]), Number(m[3] ?? 0), 0)
  if (startT - d.getTime() > 12 * 3600_000) d.setDate(d.getDate() + 1)
  return d.getTime()
}

export function buildReport(log: Ev[], details: Details, now: number) {
  const s = derive(log)
  const stamp = (t: number) => `${clock(t)} (+${mmss(t - s.startT)})`
  const all = <T extends Ev['type']>(type: T) => log.filter((e): e is Extract<Ev, { type: T }> => e.type === type)
  const rhythms = all('rhythm')
  const times = (list: Ev[]) => list.map(e => stamp(e.t)).join(', ') || 'none'
  const drugs = all('drug')
  const firstEpi = drugs.find(e => e.drug === 'epinephrine')
  const firstShock = all('shock')[0]
  const fraction = ccf(log, s.endT ?? now)
  const stop = s.endT ?? s.roscT ?? now

  const summary: [string, string][] = [
    ['Code date', new Date(s.startT).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })],
    ['Code start', clock(s.startT)],
    ['Status', { idle: '-', arrest: 'In progress', rosc: 'ROSC', ended: 'Terminated' }[s.status]],
    ['Total duration', mmss(stop - s.startT)],
    ['Initial rhythm', rhythms[0] ? RHYTHM_LABEL[rhythms[0].rhythm] : 'not recorded'],
    ['ROSC', times(rhythms.filter(e => e.rhythm === 'ROSC'))],
    ['Re-arrest', times(all('rearrest'))],
    ['Terminated / time of death', times(all('terminate'))],
    ['Shocks', String(s.shocks)],
    ['Epinephrine doses', String(s.epiCount)],
    ['Amiodarone doses', String(s.amio)],
    ['Lidocaine doses', String(s.lido)],
    ['Time to first shock', firstShock ? mmss(firstShock.t - s.startT) : 'none'],
    ['Time to first epinephrine', firstEpi ? mmss(firstEpi.t - s.startT) : 'none'],
    ['Compression fraction', fraction === null ? '-' : `${Math.round(fraction * 100)}%`],
  ]

  const latest = new Map(all('check').map(e => [e.key, e.on]))
  return {
    startT: s.startT,
    generated: new Date(now).toLocaleString('en-GB'),
    summary,
    details: DETAIL_FIELDS.filter(k => details[k]?.trim()).map((k): [string, string] => [k, details[k].trim()]),
    checked: [...latest].filter(([, on]) => on).map(([key]) => key),
    timeline: log.filter(e => e.type !== 'check').map(e => ({
      id: e.id, clock: clock(e.t), elapsed: mmss(e.t - s.startT), text: describe(e),
      mark: [e.added && 'added later', e.edited && 'edited'].filter(Boolean).join(', '),
    })),
  }
}

export type Report = ReturnType<typeof buildReport>

const ASCII: Record<string, string> = { '–': '-', '—': '-', '−': '-', '≥': '>=', '≤': '<=', '→': '->', '’': "'", '‘': "'", '“': '"', '”': '"', '☑': '[x]', '☐': '[ ]', '•': '*', '…': '...' }

/** The built-in PDF fonts only draw Latin-1. */
export const pdfSafe = (text: string) => [...text].map(c => ASCII[c] ?? (c === '\n' || (c >= ' ' && c <= '~') || (c >= ' ' && c <= 'ÿ') ? c : '?')).join('')

export const pdfName = (startT: number) => {
  const d = new Date(startT)
  const p = (n: number) => String(n).padStart(2, '0')
  return `coderunner-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.pdf`
}

export function buildPdf(r: Report): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const left = 15, width = 180, bottom = 282
  let y = 18
  const text = (value: string, size = 10, bold = false, indent = 0) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size)
    for (const line of doc.splitTextToSize(pdfSafe(value), width - indent) as string[]) {
      if (y > bottom) { doc.addPage(); y = 18; doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size) }
      doc.text(line, left + indent, y)
      y += size * 0.5
    }
  }
  const heading = (value: string) => { y += 4; if (y > bottom - 15) { doc.addPage(); y = 18 } text(value, 12, true); y += 1 }

  text('Cardiac arrest code record', 16, true)
  text(`${GUIDELINE.version}${GUIDELINE.reviewedOn ? '' : ' - app configuration not clinically reviewed'}. Generated ${r.generated}.`, 8)
  text('Patient identification (complete on paper / in EMR): ______________________________', 9)
  heading('Summary')
  for (const [k, v] of r.summary) text(`${k}: ${v}`)
  if (r.details.length) { heading('Details'); for (const [k, v] of r.details) text(`${k}: ${v}`) }
  if (r.checked.length) { heading('Checklist items marked'); for (const c of r.checked) text(`- ${c}`) }
  heading('Timeline (clock, elapsed, event)')
  for (const row of r.timeline) text(`${row.clock}   ${row.elapsed.padStart(6)}   ${row.text}${row.mark ? `  (${row.mark})` : ''}`)
  y += 12
  text('Signature: ______________________     Date / time: ______________________')
  y += 4
  text(DISCLAIMER, 8)

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setFontSize(8).text(`Page ${i} of ${pages}`, left + width, 290, { align: 'right' }) }
  return doc
}

/** Phones get the share sheet (save to Files, mail, print); elsewhere the file downloads. */
export async function exportPdf(r: Report): Promise<void> {
  const file = new File([buildPdf(r).output('blob')], pdfName(r.startT), { type: 'application/pdf' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }) }
    catch (e) { if ((e as Error).name === 'AbortError') return } // closed the sheet
  }
  const url = URL.createObjectURL(file)
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
