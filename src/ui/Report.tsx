import { useState } from 'react'
import { EPINEPHRINE, SHOCK, type Rhythm } from '../config/acls'
import type { Draft, Ev } from '../engine/code'
import { buildReport, canonicalDrug, clock, clockToMs, describe, DETAIL_FIELDS, drugName, exportPdf, RHYTHM_LABEL, type Details } from '../engine/report'
import { Sheet } from './Sheets'

const input = 'min-h-12 w-full min-w-0 rounded-xl border border-zinc-600 bg-zinc-900 px-3 text-base'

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
    <label className="block text-sm text-zinc-300">{label}
      <select className={input} value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  )
}

function Text({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (v: string) => void; inputMode?: 'numeric'; type?: string; step?: number }) {
  return (
    <label className="block text-sm text-zinc-300">{label}
      <input className={input} value={value} onChange={e => onChange(e.target.value)} {...rest} />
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
    <div className="space-y-2 rounded-xl bg-zinc-900 p-2">
      {!entry && <Choose label="What happened" value={type} options={KINDS} onChange={setType} />}
      <Text label="Clock time" type="time" step={1} value={time} onChange={setTime} />
      <Fields type={type} form={form} set={(k, v) => setForm(f => ({ ...f, [k]: v }))} />
      {error && <p role="alert" className="font-bold text-red-300">‼ {error}</p>}
      <div className="flex gap-2">
        <button className="btn flex-1 bg-sky-700" onClick={save}>{entry ? 'Save changes' : 'Add to record'}</button>
        {onDelete && <button className="btn text-red-300" onClick={onDelete}>Delete</button>}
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
      action={<button className="btn-main w-full bg-sky-700" onClick={pdf}>📄 Export PDF</button>}>
      {message && <p role="alert" className="rounded-xl bg-red-700 p-2 font-bold">‼ {message}</p>}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
        {report.summary.map(([k, v]) => <div key={k} className="contents"><dt className="text-zinc-400">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
      </dl>

      <h3 className="pt-3 text-lg font-bold">Timeline</h3>
      <p className="text-sm text-zinc-400">Tap an entry to correct it. Entries added or changed here are marked in the PDF.</p>
      <ol className="space-y-1">
        {report.timeline.map(row => {
          const entry = log.find(e => e.id === row.id)!
          return (
            <li key={row.id}>
              <button className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-zinc-900 px-3 py-1 text-left" aria-expanded={open === row.id} onClick={() => setOpen(open === row.id ? null : row.id)}>
                <span className="w-14 shrink-0 font-mono">{row.elapsed}</span>
                <span className="flex-1">{describe(entry)}{row.mark && <span className="block text-xs text-amber-300">✎ {row.mark}</span>}</span>
                <span className="shrink-0 font-mono text-sm text-zinc-400">{row.clock}</span>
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
      <button className="btn w-full" aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? '− Cancel adding' : '+ Add a missed entry'}</button>
      {adding && <EntryForm startT={report.startT} onSave={(draft, t) => { onAdd(draft, t); setAdding(false) }} />}

      <h3 className="pt-3 text-lg font-bold">Details missed during the code</h3>
      <p className="rounded-xl border-2 border-amber-400 p-2 text-sm font-bold">⚠ No patient identifiers (name, MRN, date of birth, bed-linked identity).</p>
      {DETAIL_FIELDS.map(k => (
        <label key={k} className="block text-sm text-zinc-300">{k}
          <textarea className={`${input} py-3`} rows={k === 'Notes' ? 4 : 1} value={details[k] ?? ''} onChange={e => onDetails(k, e.target.value)} />
        </label>
      ))}
    </Sheet>
  )
}
