import { useState, type ReactNode } from 'react'
import { AboutSheet } from './About'
import * as config from '../config/acls'
import type { CodeState, Draft, Ev } from '../engine/code'
import { canonicalDrug, drugName } from '../engine/report'
import { ContentPane, PillButton } from './components'
import { alarm, unlockAudio } from './device'
import { Icon } from './icons'

const { AMIODARONE, DISCLAIMER, GUIDELINE, LIDOCAINE, OTHER_MEDS, POST_ROSC, REVERSIBLE_CAUSES, ROSC_SIGNS, SHOCK, SOURCES, CPR } = config

/** Full-screen dialog for reference screens; `bottom` makes a modal bottom sheet for quick logging. */
export function Sheet({ title, onClose, action, banner, sidebar, bottom, children }: { title: string; onClose: () => void; action?: ReactNode; banner?: ReactNode; sidebar?: ReactNode; bottom?: boolean; children: ReactNode }) {
  const safeTop = banner ? '' : 'pt-[max(1rem,env(safe-area-inset-top))]'
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className={`fixed inset-0 z-10 flex flex-col ${bottom ? '' : 'animate-sheet bg-surface'}`}
      onKeyDown={e => e.key === 'Escape' && onClose()}>
      {/* The scrim: tapping outside a bottom sheet closes it. */}
      {bottom && <div aria-hidden className="absolute inset-0 animate-fade bg-black/40" onClick={onClose} />}
      {banner}
      <div className={bottom ? 'relative mx-auto mt-auto flex min-h-0 w-full max-w-md animate-sheet flex-col rounded-t-[28px] bg-surface-low shadow-3' : 'flex min-h-0 flex-1 flex-col'}>
        {bottom && <div aria-hidden className="mx-auto mt-3 h-1 w-8 shrink-0 rounded-full bg-outline" />}
        <h2 className={`headline px-4 md:px-8 ${bottom ? 'pt-3' : `pb-3 ${safeTop || 'pt-3'}`}`}>{title}</h2>
        {/* The tabs sit left on wide screens and drop to thumb reach on phones. */}
        <div className="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
          {sidebar}
          <ContentPane>{children}</ContentPane>
        </div>
        {/* Close sits at the bottom, in thumb reach. */}
        <div className="mx-auto w-full max-w-3xl space-y-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {action}
          <PillButton autoFocus tone="tonal" size="lg" icon="close" className="w-full" onClick={onClose}>Close</PillButton>
        </div>
      </div>
    </div>
  )
}

/** One main-screen button each; the hint says what is inside. */
export const SECTIONS = [
  { id: 'shock', icon: 'bolt', label: 'Shock', hint: 'record a shock', title: 'Record a shock' },
  { id: 'drugs', icon: 'pill', label: 'Other drugs', hint: 'amio, other', title: 'Drugs' },
  { id: 'access', icon: 'drop', label: 'IV / IO', hint: 'access placed', title: 'IV / IO access' },
  { id: 'airway', icon: 'lungs', label: 'Airway', hint: 'tube placed', title: 'Airway' },
  { id: 'pulse', icon: 'pulse', label: 'Pulse', hint: 'felt or not', title: 'Pulse check' },
] as const
export type Section = (typeof SECTIONS)[number]['id']

export function ActionsSheet({ section, state, log, banner, onClose }: { section: Section; state: CodeState; log: (d: Draft) => void; banner?: ReactNode; onClose: () => void }) {
  const [lidoDose, setLidoDose] = useState('')
  const [name, setName] = useState('')
  const [dose, setDose] = useState('')
  const act = (d: Draft) => { onClose(); log(d) }
  const amioDose = `${AMIODARONE.doseMg.value[Math.min(state.amio, 1)]} mg`
  const lido = LIDOCAINE.doseMgPerKg.value[Math.min(state.lido, 1)]

  return (
    <Sheet title={SECTIONS.find(s => s.id === section)!.title} banner={banner} onClose={onClose} bottom>
      {section === 'drugs' && (
        <>
          <PillButton tone="tonal" size="lg" icon="pill" className="w-full" onClick={() => act({ type: 'drug', drug: 'amiodarone', dose: amioDose })}>Amiodarone {amioDose}</PillButton>
          <div className="flex gap-2">
            <input className="field" aria-label="Lidocaine dose" placeholder={`Lido ${lido.low}–${lido.high} mg/kg`} value={lidoDose} onChange={e => setLidoDose(e.target.value)} />
            <PillButton className="shrink-0" onClick={() => act({ type: 'drug', drug: 'lidocaine', dose: lidoDose.trim() })}>Log lidocaine</PillButton>
          </div>

          <h3 className="pt-2 font-medium">Other drug (type the dose given)</h3>
          <div className="grid grid-cols-2 gap-2">
            {OTHER_MEDS.map(m => (
              <button key={m.id} aria-pressed={name === m.id} className={`min-h-12 rounded-xl border px-3 py-2 text-left font-medium ${name === m.id ? 'border-primary bg-primary-container text-on-primary-container' : 'border-outline-variant bg-surface-lowest'}`} onClick={() => setName(m.id)}>
                {name === m.id ? '● ' : ''}{m.label}
                <span className="block text-xs font-normal text-on-surface-variant">{m.advice.value}</span>
              </button>
            ))}
          </div>
          <input className="field" aria-label="Drug name" placeholder="Drug name" value={name ? drugName(name) : ''} onChange={e => setName(e.target.value)} />
          <input className="field" aria-label="Dose given" placeholder="Dose given" value={dose} onChange={e => setDose(e.target.value)} />
          <PillButton tone="primary" className="w-full" disabled={!name.trim()} onClick={() => act({ type: 'drug', drug: canonicalDrug(name), dose: dose.trim() })}>Log other drug</PillButton>
        </>
      )}
      {section === 'shock' && (
        <>
          <p>Tap the energy delivered. If it was given earlier, correct its time under Print report.</p>
          <div className="grid grid-cols-2 gap-2">
            {SHOCK.joulesQuickPick.value.map(j => <PillButton key={j} tone="treat" size="lg" icon="bolt" onClick={() => act({ type: 'shock', joules: j })}>{j} J</PillButton>)}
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
          <p className="text-sm text-on-surface-variant">With advanced airway: 1 breath every {CPR.breathEverySecWithAirway.value} s, continuous compressions. Without: {CPR.ratioNoAirway.value}.</p>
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
    <button role="checkbox" aria-checked={on} className="flex min-h-14 w-full items-center gap-4 border-b border-outline-variant px-4 py-3 text-left last:border-0" onClick={() => onToggle(id, !on)}>
      <span aria-hidden className={`flex size-5 shrink-0 items-center justify-center rounded-sm border-2 transition-colors ${on ? 'border-primary bg-primary text-on-primary' : 'border-outline'}`}>
        {on && <Icon name="check" className="size-4 animate-pop" />}
      </span>
      <span>{label}</span>
    </button>
  )
}

export function ReversibleCauses() {
  return (
    <>
      {(['H', 'T'] as const).map((letter, i) => (
        <section key={letter} className="animate-rise rounded-2xl bg-surface-container p-4" style={{ animationDelay: `${i * 60}ms` }}>
          <h3 className="text-xl font-medium text-primary">{letter}’s</h3>
          <ul className="list-disc space-y-1 pl-6 text-lg">{REVERSIBLE_CAUSES.value[letter].map(c => <li key={c}>{c}</li>)}</ul>
        </section>
      ))}
    </>
  )
}

export function PostRoscChecklist({ log, onToggle }: { log: Ev[]; onToggle: (key: string, on: boolean) => void }) {
  return (
    <section className="animate-rise space-y-2">
      <h3 className="px-1 font-medium">Post-arrest care</h3>
      <div className="overflow-hidden rounded-2xl bg-surface-lowest shadow-1">
        {POST_ROSC.map(r => <CheckItem key={r.value} id={r.value} label={r.value} log={log} onToggle={onToggle} />)}
      </div>
      <p className="px-1 pt-2 text-sm text-on-surface-variant">Signs of ROSC: {ROSC_SIGNS.map(r => r.value).join('; ')}.</p>
    </section>
  )
}

export function InstallSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Put on your home screen" onClose={onClose}>
      <div className="space-y-4 rounded-2xl bg-surface-container p-4 text-sm">
        <p>Open the app once while online. After that it opens like any other app and works without a network.</p>
        <section>
          <h4 className="font-medium">iPhone (Safari)</h4>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Open this page in Safari.</li>
            <li>Tap the Share button (a square with an arrow pointing up).</li>
            <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
            <li>Tap <b>Add</b>. Open CodeRunner from its new icon.</li>
          </ol>
        </section>
        <section>
          <h4 className="font-medium">Android (Chrome)</h4>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Open this page in Chrome.</li>
            <li>Tap the menu (three dots) at the top right.</li>
            <li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li>
            <li>Tap <b>Install</b> or <b>Add</b>. Open CodeRunner from its new icon.</li>
          </ol>
        </section>
        <p className="text-on-surface-variant">After an update, open the app while online, then close it fully and open it again.</p>
      </div>
    </Sheet>
  )
}

export function SettingsSheet({ bpm, onBpm, onClose }: { bpm: number; onBpm: (n: number) => void; onClose: () => void }) {
  const card = 'rounded-2xl bg-surface-container p-4'
  const [about, setAbout] = useState(false)
  const [install, setInstall] = useState(false)
  if (about) return <AboutSheet onClose={() => setAbout(false)} />
  if (install) return <InstallSheet onClose={() => setInstall(false)} />
  return (
    <Sheet title="Settings and sources" onClose={onClose}>
      <button className="flex min-h-16 w-full items-center gap-4 rounded-2xl bg-surface-container px-4 text-left" onClick={() => setAbout(true)}>
        <Icon name="person" className="size-6 text-primary" /><span className="flex-1">About the author</span><Icon name="next" className="size-5 text-on-surface-variant" />
      </button>
      <button className="flex min-h-16 w-full items-center gap-4 rounded-2xl bg-surface-container px-4 text-left" onClick={() => setInstall(true)}>
        <Icon name="add" className="size-6 text-primary" /><span className="flex-1">Put on your home screen</span><Icon name="next" className="size-5 text-on-surface-variant" />
      </button>
      <p className="rounded-2xl bg-primary-container p-4 text-sm text-on-primary-container">{DISCLAIMER}</p>
      <p className={card}>Guideline: <b>{GUIDELINE.version}</b><br />Sources retrieved: {GUIDELINE.sourcesRetrieved}<br />
        Last clinically verified: <b>{GUIDELINE.reviewedOn ? `${GUIDELINE.reviewedOn} by ${GUIDELINE.reviewedBy}` : 'Not clinically reviewed'}</b></p>
      <div className={`${card} space-y-3`}>
        <label className="block">Metronome: <b>{bpm}/min</b>
          <input type="range" className="h-12 w-full accent-primary" min={CPR.rateMin.value} max={CPR.rateMax.value} value={bpm} onChange={e => onBpm(Number(e.target.value))} />
        </label>
        <PillButton tone="tonal" icon="beat" className="w-full" onClick={() => { unlockAudio(); alarm(2) }}>Test sound</PillButton>
        <p className="text-sm text-on-surface-variant">The metronome beats only while compressions are running. Turn the media volume up; on older iPhones also switch silent mode off. iPhone browsers do not vibrate.</p>
      </div>
      <h3 className="px-1 font-medium">Sources</h3>
      <ul className={`${card} space-y-1 text-sm`}>
        {Object.values(SOURCES).filter(s => s.url).map(s => (
          <li key={s.url}><a className="inline-block min-h-12 py-2 text-link underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>
        ))}
      </ul>
    </Sheet>
  )
}
