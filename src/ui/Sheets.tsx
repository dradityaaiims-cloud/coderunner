import { useState, type ReactNode } from 'react'
import * as config from '../config/acls'
import type { CodeState, Draft, Ev } from '../engine/code'
import { canonicalDrug, drugName } from '../engine/report'
import { ContentPane, pill, PillButton } from './components'
import { alarm, unlockAudio } from './device'

const { AMIODARONE, DISCLAIMER, GUIDELINE, LIDOCAINE, OTHER_MEDS, POST_ROSC, REVERSIBLE_CAUSES, ROSC_SIGNS, SHOCK, SOURCES, CPR } = config

export function Sheet({ title, onClose, action, banner, sidebar, children }: { title: string; onClose: () => void; action?: ReactNode; banner?: ReactNode; sidebar?: ReactNode; children: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-10 flex flex-col bg-page"
      onKeyDown={e => e.key === 'Escape' && onClose()}>
      {banner}
      <div className={`border-b border-line-soft px-4 py-3 md:px-8 ${banner ? '' : 'pt-[max(0.75rem,env(safe-area-inset-top))]'}`}>
        <h2 className="page-title">{title}</h2>
      </div>
      {/* The sidebar sits left on wide screens and drops to thumb reach on phones. */}
      <div className="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
        {sidebar}
        <ContentPane>{children}</ContentPane>
      </div>
      {/* Close sits at the bottom, in thumb reach. */}
      <div className="mx-auto w-full max-w-3xl space-y-2 border-t border-line-soft p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {action}
        <button autoFocus className={`${pill('plain', 'lg')} w-full`} onClick={onClose}>✕ Close</button>
      </div>
    </div>
  )
}

/** One main-screen button each; the hint says what is inside. */
export const SECTIONS = [
  { id: 'shock', label: '⚡ Shock', hint: 'record a shock', title: 'Record a shock' },
  { id: 'drugs', label: 'Other drugs', hint: 'amio, other', title: 'Drugs' },
  { id: 'access', label: 'IV / IO', hint: 'access placed', title: 'IV / IO access' },
  { id: 'airway', label: 'Airway', hint: 'tube placed', title: 'Airway' },
  { id: 'pulse', label: 'Pulse', hint: 'felt or not', title: 'Pulse check' },
] as const
export type Section = (typeof SECTIONS)[number]['id']

export function ActionsSheet({ section, state, log, banner, onClose }: { section: Section; state: CodeState; log: (d: Draft) => void; banner?: ReactNode; onClose: () => void }) {
  const [lidoDose, setLidoDose] = useState('')
  const [name, setName] = useState('')
  const [dose, setDose] = useState('')
  const act = (d: Draft) => { onClose(); log(d) }
  const amioDose = `${AMIODARONE.doseMg.value[Math.min(state.amio, 1)]} mg`
  const lido = LIDOCAINE.doseMgPerKg.value[Math.min(state.lido, 1)]
  const input = 'min-h-12 w-full min-w-0 border border-line bg-page px-3 text-base'

  return (
    <Sheet title={SECTIONS.find(s => s.id === section)!.title} banner={banner} onClose={onClose}>
      {section === 'drugs' && (
        <>
          <PillButton size="lg" className="w-full" onClick={() => act({ type: 'drug', drug: 'amiodarone', dose: amioDose })}>Amiodarone {amioDose}</PillButton>
          <div className="flex gap-2">
            <input className={input} aria-label="Lidocaine dose" placeholder={`Lidocaine ${lido.low}–${lido.high} mg/kg: dose given`} value={lidoDose} onChange={e => setLidoDose(e.target.value)} />
            <PillButton className="shrink-0" onClick={() => act({ type: 'drug', drug: 'lidocaine', dose: lidoDose.trim() })}>Log lidocaine</PillButton>
          </div>

          <h3 className="pt-2 font-bold">Other drug (type the dose given)</h3>
          <div className="grid grid-cols-2 gap-2">
            {OTHER_MEDS.map(m => (
              <button key={m.id} aria-pressed={name === m.id} className={`min-h-12 border px-3 py-2 text-left font-semibold hover:bg-subtle ${name === m.id ? 'border-4 border-ink bg-sidebar' : 'border-line'}`} onClick={() => setName(m.id)}>
                {name === m.id ? '● ' : ''}{m.label}
                <span className="block text-xs font-normal text-ink-3">{m.advice.value}</span>
              </button>
            ))}
          </div>
          <input className={input} aria-label="Drug name" placeholder="Drug name" value={name ? drugName(name) : ''} onChange={e => setName(e.target.value)} />
          <input className={input} aria-label="Dose given" placeholder="Dose given" value={dose} onChange={e => setDose(e.target.value)} />
          <PillButton className="w-full" disabled={!name.trim()} onClick={() => act({ type: 'drug', drug: canonicalDrug(name), dose: dose.trim() })}>Log other drug</PillButton>
        </>
      )}
      {section === 'shock' && (
        <>
          <p>Tap the energy delivered. If it was given earlier, correct its time under Print report.</p>
          <div className="grid grid-cols-2 gap-2">
            {SHOCK.joulesQuickPick.value.map(j => <PillButton key={j} tone="treat" size="lg" onClick={() => act({ type: 'shock', joules: j })}>⚡ {j} J</PillButton>)}
          </div>
        </>
      )}
      {section === 'access' && (
        <div className="grid grid-cols-2 gap-2">
          <PillButton size="lg" onClick={() => act({ type: 'access', route: 'IV' })}>IV access</PillButton>
          <PillButton size="lg" onClick={() => act({ type: 'access', route: 'IO' })}>IO access</PillButton>
        </div>
      )}
      {section === 'airway' && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <PillButton size="lg" onClick={() => act({ type: 'airway', kind: 'Endotracheal tube' })}>Intubated (ETT)</PillButton>
            <PillButton size="lg" onClick={() => act({ type: 'airway', kind: 'Supraglottic' })}>Supraglottic airway</PillButton>
          </div>
          <p className="text-sm text-ink-3">With advanced airway: 1 breath every {CPR.breathEverySecWithAirway.value} s, continuous compressions. Without: {CPR.ratioNoAirway.value}.</p>
        </>
      )}
      {section === 'pulse' && (
        <div className="grid grid-cols-2 gap-2">
          <PillButton size="lg" onClick={() => act({ type: 'pulse', present: true })}>Pulse felt</PillButton>
          <PillButton size="lg" onClick={() => act({ type: 'pulse', present: false })}>No pulse</PillButton>
        </div>
      )}
    </Sheet>
  )
}

function CheckItem({ id, label, log, onToggle }: { id: string; label: string; log: Ev[]; onToggle: (key: string, on: boolean) => void }) {
  const last = log.filter(e => e.type === 'check' && e.key === id).at(-1)
  const on = last?.type === 'check' && last.on
  return (
    <button role="checkbox" aria-checked={on} className={`flex min-h-12 w-full items-center gap-3 border-b border-line px-3 py-3 text-left ${on ? 'bg-step' : 'hover:bg-subtle'}`} onClick={() => onToggle(id, !on)}>
      <span aria-hidden>{on ? '☑' : '☐'}</span><span>{label}</span>
    </button>
  )
}

export function ReversibleCauses() {
  return (
    <>
      {(['H', 'T'] as const).map(letter => (
        <section key={letter}>
          <h3 className="text-lg font-bold">{letter}’s</h3>
          <ul className="list-disc space-y-1 pl-6 text-lg">{REVERSIBLE_CAUSES.value[letter].map(c => <li key={c}>{c}</li>)}</ul>
        </section>
      ))}
    </>
  )
}

export function PostRoscChecklist({ log, onToggle }: { log: Ev[]; onToggle: (key: string, on: boolean) => void }) {
  return (
    <section className="space-y-1">
      <h3 className="font-bold">Post-arrest care</h3>
      {POST_ROSC.map(r => <CheckItem key={r.value} id={r.value} label={r.value} log={log} onToggle={onToggle} />)}
      <p className="pt-2 text-sm text-ink-3">Signs of ROSC: {ROSC_SIGNS.map(r => r.value).join('; ')}.</p>
    </section>
  )
}

export function SettingsSheet({ bpm, onBpm, onClose }: { bpm: number; onBpm: (n: number) => void; onClose: () => void }) {
  return (
    <Sheet title="Settings and sources" onClose={onClose}>
      <p className="bg-sidebar p-3 text-sm">{DISCLAIMER}</p>
      <p>Guideline: <b>{GUIDELINE.version}</b><br />Sources retrieved: {GUIDELINE.sourcesRetrieved}<br />
        Last clinically verified: <b>{GUIDELINE.reviewedOn ? `${GUIDELINE.reviewedOn} by ${GUIDELINE.reviewedBy}` : 'Not clinically reviewed'}</b></p>
      <label className="block">Metronome: <b>{bpm}/min</b>
        <input type="range" className="h-12 w-full accent-brand" min={CPR.rateMin.value} max={CPR.rateMax.value} value={bpm} onChange={e => onBpm(Number(e.target.value))} />
      </label>
      <PillButton className="w-full" onClick={() => { unlockAudio(); alarm(2) }}>Test sound</PillButton>
      <p className="text-sm text-ink-3">The metronome beats only while compressions are running. Turn the media volume up; on older iPhones also switch silent mode off. iPhone browsers do not vibrate.</p>
      <h3 className="font-bold">Sources</h3>
      <ul className="space-y-1 text-sm">
        {Object.values(SOURCES).filter(s => s.url).map(s => (
          <li key={s.url}><a className="inline-block min-h-12 py-2 text-link underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>
        ))}
      </ul>
    </Sheet>
  )
}
