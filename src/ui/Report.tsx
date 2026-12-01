import { useState } from 'react'
import { EPINEPHRINE, SHOCK, type Rhythm } from '../config/acls'
import type { Draft, Ev } from '../engine/code'
import { buildReport, canonicalDrug, clock, clockToMs, describe, DETAIL_FIELDS, drugName, exportPdf, RHYTHM_LABEL, type Details } from '../engine/report'
import { PillButton } from './components'
import { Sheet } from './Sheets'

/** Form values are all strings; toDraft turns them into a log entry. */
type Form = Record<string, string>

const KINDS: [string, string][] = [
  ['drug', 'Drug'], ['shock', 'Shock'], ['rhythm', 'Rhythm'], ['pulse', 'Pulse check'], ['access', 'IV / IO access'], ['airway', 'Advanced airway'],
  ['pause', 'CPR paused'], ['resume', 'CPR resumed'], ['rearrest', 'Re-arrest'], ['terminate', 'Terminated / time of death'],
]
const BLANK: Form = {
  drug: 'epinephrine', dose: `${EPINEPHRINE.doseMg.value} mg`, joules: String(SHOCK.protocolJ.value[0]),
  rhythm: 'VF_PVT', present: 'no', route: 'IV', kind: 'Endotracheal tube',
}

function toDraft(type: string, f: Form): Draft | null {
  switch (type) {
    case 'drug': return f.drug.trim() ? { type, drug: canonicalDrug(f.drug), dose: f.dose.trim() } : null
    case 'shock': return Number(f.joules) > 0 ? { type, joules: Number(f.joules) } : null
    case 'rhythm': return { type, rhythm: f.rhythm as Rhythm }
    case 'pulse': return { type, present: f.present === 'yes' }
    case 'access': return { type, route: f.route as 'IV' | 'IO' }
    case 'airway': return f.kind.trim() ? { type, kind: f.kind.trim() } : null
    default: return { type } as Draft
  }
}

function Choose({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <label className="block space-y-1 text-sm text-on-surface-variant">{label}
      <select className="field" value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  )
}

function Text({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (v: string) => void; inputMode?: 'numeric'; type?: string; step?: number }) {
  return (
    <label className="block space-y-1 text-sm text-on-surface-variant">{label}
      <input className="field" value={value} onChange={e => onChange(e.target.value)} {...rest} />
    </label>
  )
}

function Fields({ type, form, set }: { type: string; form: Form; set: (k: string, v: string) => void }) {
  switch (type) {
    case 'drug': return (
      <>
        <Text label="Drug name" value={form.drug} onChange={v => set('drug', v)} />
        <Text label="Dose given" value={form.dose} onChange={v => set('dose', v)} />
      </>
    )
    case 'shock': return <Text label="Energy (J)" inputMode="numeric" value={form.joules} onChange={v => set('joules', v)} />
    case 'rhythm': return <Choose label="Rhythm" value={form.rhythm} options={Object.entries(RHYTHM_LABEL)} onChange={v => set('rhythm', v)} />
    case 'pulse': return <Choose label="Result" value={form.present} options={[['no', 'No pulse'], ['yes', 'Pulse felt']]} onChange={v => set('present', v)} />
    case 'access': return <Choose label="Route" value={form.route} options={[['IV', 'IV'], ['IO', 'IO']]} onChange={v => set('route', v)} />
    case 'airway': return <Text label="Airway" value={form.kind} onChange={v => set('kind', v)} />
    default: return null
  }
}

/** Add a missed entry (no `entry`) or correct an existing one. */
function EntryForm({ entry, startT, onSave, onDelete }: {
  entry?: Ev; startT: number; onSave: (draft: Draft, t: number) => void; onDelete?: () => void
}) {
  const [type, setType] = useState<string>(entry?.type ?? 'drug')
  const [form, setForm] = useState<Form>(() => ({
    ...BLANK,
    ...Object.fromEntries(Object.entries(entry ?? {}).map(([k, v]) => [k, typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v)])),
    ...(entry?.type === 'drug' && { drug: drugName(entry.drug) }),
  }))
  const [time, setTime] = useState(clock(entry?.t ?? startT))
  const [error, setError] = useState('')

  const save = () => {
    const draft = toDraft(type, form)
    // An unchanged time keeps its milliseconds, so saving a dose does not reorder anything.
    const t = entry && time === clock(entry.t) ? entry.t : clockToMs(startT, time)
    if (!draft) return setError('Fill in the missing detail.')
    if (t === null) return setError('Enter a clock time.')
    if (entry?.type !== 'start' && (t < startT - 999 || t > Date.now())) return setError(`Time must be between code start (${clock(startT)}) and now.`)
    setError('')
    onSave(draft, t)
  }

  return (
    <div className="animate-rise space-y-3 bg-surface-container p-3">
      {!entry && <Choose label="What happened" value={type} options={KINDS} onChange={setType} />}
      <Text label="Clock time" type="time" step={1} value={time} onChange={setTime} />
      <Fields type={type} form={form} set={(k, v) => setForm(f => ({ ...f, [k]: v }))} />
      {error && <p role="alert" className="font-bold text-error">‼ {error}</p>}
      <div className="flex gap-2">
        <PillButton tone="primary" className="flex-1" onClick={save}>{entry ? 'Save changes' : 'Add to record'}</PillButton>
        {onDelete && <PillButton tone="danger" onClick={onDelete}>Delete</PillButton>}
      </div>
    </div>
  )
}

export function ReportSheet({ log, details, now, onDetails, onAdd, onEdit, onDelete, onClose }: {
  log: Ev[]; details: Details; now: number
  onDetails: (key: string, value: string) => void
  onAdd: (draft: Draft, t: number) => void
  onEdit: (entry: Ev, draft: Draft, t: number) => void
  onDelete: (entry: Ev) => void
  onClose: () => void
}) {
  const [open, setOpen] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  const [message, setMessage] = useState('')
  const report = buildReport(log, details, now)

  const pdf = () => exportPdf(report).catch(() => setMessage('PDF export failed. Nothing was lost; try again.'))

  return (
    <Sheet title="Code report" onClose={onClose}
      action={<PillButton tone="primary" size="lg" icon="print" className="w-full" onClick={pdf}>Export PDF</PillButton>}>
      {message && <p role="alert" className="rounded-xl bg-error p-3 font-bold text-on-error">‼ {message}</p>}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-2xl bg-surface-container p-4">
        {report.summary.map(([k, v]) => <div key={k} className="contents"><dt className="text-on-surface-variant">{k}</dt><dd className="font-medium">{v}</dd></div>)}
      </dl>

      <h3 className="pt-3 text-xl font-medium">Timeline</h3>
      <p className="text-sm text-on-surface-variant">Tap an entry to correct it. Entries added or changed here are marked in the PDF.</p>
      <ol className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-lowest">
        {report.timeline.map(row => {
          const entry = log.find(e => e.id === row.id)!
          return (
            <li key={row.id} className="border-b border-outline-variant last:border-0">
              <button className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left" aria-expanded={open === row.id} onClick={() => setOpen(open === row.id ? null : row.id)}>
                <span className="w-14 shrink-0 tabular-nums">{row.elapsed}</span>
                <span className="flex-1">{describe(entry)}{row.mark && <span className="block text-xs font-medium text-on-surface-variant">✎ {row.mark}</span>}</span>
                <span className="shrink-0 text-sm text-on-surface-variant tabular-nums">{row.clock}</span>
              </button>
              {open === row.id && (
                <EntryForm entry={entry} startT={report.startT}
                  onSave={(draft, t) => { onEdit(entry, draft, t); setOpen(null) }}
                  onDelete={entry.type === 'start' ? undefined : () => onDelete(entry)} />
              )}
            </li>
          )
        })}
      </ol>
      <PillButton tone="tonal" icon={adding ? 'close' : 'add'} className="w-full" aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? 'Cancel adding' : 'Add a missed entry'}</PillButton>
      {adding && <EntryForm startT={report.startT} onSave={(draft, t) => { onAdd(draft, t); setAdding(false) }} />}

      <h3 className="pt-3 text-xl font-medium">Details missed during the code</h3>
      <p className="rounded-xl bg-warning-container p-3 text-sm font-medium text-on-warning-container">⚠ No patient identifiers (name, MRN, date of birth, bed-linked identity).</p>
      {DETAIL_FIELDS.map(k => (
        <label key={k} className="block space-y-1 text-sm text-on-surface-variant">{k}
          <textarea className="field py-3" rows={k === 'Notes' ? 4 : 1} value={details[k] ?? ''} onChange={e => onDetails(k, e.target.value)} />
        </label>
      ))}
    </Sheet>
  )
}
