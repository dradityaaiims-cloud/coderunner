import { useEffect, useRef, useState } from 'react'
import { DISCLAIMER, DISCLAIMER_SHORT, EPINEPHRINE, GUIDELINE, SHOCK, SHOCKABLE, TIMING, type Rhythm } from './config/acls'
import { add, ccf, editEntry, editTime, mmss, parseSaved, protocolJoules, remove, status, warnings, type Draft, type Ev } from './engine/code'
import { describe, type Details } from './engine/report'
import { alarm, unlockAudio, useMetronome, useWakeLock } from './ui/device'
import { AlgorithmsSheet } from './ui/Algorithms'
import { ReportSheet } from './ui/Report'
import { ActionsSheet, SECTIONS, type Section, PostRoscChecklist, ReversibleCauses, Sheet, SettingsSheet } from './ui/Sheets'
import { Header, navLink, pill, PillButton } from './ui/components'

const LOG_KEY = 'coderunner.log'
const BPM_KEY = 'coderunner.bpm'
const DETAILS_KEY = 'coderunner.details'

const read = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); return true } catch { return false } }

function loadLog() {
  const raw = read(LOG_KEY)
  const log = parseSaved(raw)
  if (raw && raw !== '[]' && !log.length) write(`${LOG_KEY}.damaged`, raw) // keep it for recovery
  return log
}

function loadDetails(): Details {
  try {
    const data: unknown = JSON.parse(read(DETAILS_KEY) ?? '{}')
    return Object.fromEntries(Object.entries(data ?? {}).filter((e): e is [string, string] => typeof e[1] === 'string'))
  } catch { return {} }
}

// Colour is never the only cue: each level also has a symbol and a word.
const LEVEL: Record<string, [string, string]> = {
  off: ['border-line bg-subtle', ''],
  wait: ['border-line bg-subtle', 'not yet'],
  ok: ['border-step-line bg-step', '✓ ok'],
  soon: ['border-treat-line bg-treat', '▲ soon'],
  due: ['border-treat-line bg-treat', '▲ DUE'],
  overdue: ['border-brand bg-decide ring-2 ring-brand', '‼ OVERDUE'],
}
const CYCLE_LEVEL: typeof LEVEL = { ...LEVEL, due: ['border-brand bg-decide ring-2 ring-brand', '‼ CHECK NOW'] }

function Timer({ label, value, level }: { label: string; value: string; level: [string, string] }) {
  return (
    <div className={`border-2 p-2 text-center [@media(max-height:700px)]:p-0.5 ${level[0]}`}>
      <div className="text-sm font-semibold">{label}</div>
      <div className="text-5xl font-semibold tabular-nums [@media(max-height:700px)]:text-4xl">{value}</div>
      <div className="h-5 text-sm font-bold">{level[1]}</div>
    </div>
  )
}

const RHYTHMS: [Rhythm, string, string][] = [
  ['VF_PVT', 'VF / pVT', '⚡ shockable'],
  ['PEA', 'PEA', 'no shock'],
  ['ASYSTOLE', 'Asystole', 'no shock'],
  ['ROSC', 'ROSC', '♥ pulse back'],
]

type Panel = Section | 'report' | 'algorithms' | 'causes' | 'settings'
type Confirm = { title: string; lines: string[]; yes: string; run: () => void }

export default function App() {
  const [log, setLog] = useState<Ev[]>(loadLog)
  const [now, setNow] = useState(Date.now)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [saved, setSaved] = useState(true)
  const [details, setDetails] = useState<Details>(loadDetails)
  const [joules, setJoules] = useState<number | null>(null)
  const [metronome, setMetronome] = useState(false)
  const [bpm, setBpm] = useState(() => Number(read(BPM_KEY)) || TIMING.metronomeDefaultBpm.value)

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])
  useEffect(() => setSaved(write(LOG_KEY, JSON.stringify(log)) && write(DETAILS_KEY, JSON.stringify(details))), [log, details])
  useEffect(() => { write(BPM_KEY, String(bpm)) }, [bpm])
  // Any tap re-unlocks audio, e.g. after a reload or a phone call in the middle of a code.
  // Touch "pointerdown" does not count as a user gesture on phones; these events do.
  useEffect(() => {
    const events = ['pointerup', 'touchend', 'keydown', 'visibilitychange']
    events.forEach(name => document.addEventListener(name, unlockAudio))
    return () => events.forEach(name => document.removeEventListener(name, unlockAudio))
  }, [])

  // "now" can lag a just-logged event by one tick.
  const time = Math.max(now, ...log.map(e => e.t))
  const view = status(log, time)
  const { state, cycle, epi, pause } = view
  const live = state.status === 'arrest'

  const wakeLock = useWakeLock(live || state.status === 'rosc')
  useMetronome(metronome && live && state.compressing, bpm)

  const cycleDue = live && state.compressing && cycle.level === 'due'
  useEffect(() => { if (cycleDue) alarm(3) }, [cycleDue])
  const epiAlarm = epi.level === 'due' || epi.level === 'overdue' ? epi.level : null
  useEffect(() => { if (epiAlarm) alarm(2) }, [epiAlarm])

  /** Log an entry at the time of the tap, asking first when a guardrail fires. */
  const record = (draft: Draft) => {
    const t = Date.now()
    const commit = () => { setLog(l => add(l, draft, t)); setNow(Date.now()) }
    if (draft.type === 'terminate') {
      return setConfirm({ title: 'Terminate resuscitation?', lines: ['Records the time of death and stops the clocks.'], yes: 'Terminate now', run: commit })
    }
    const lines = warnings(log, draft, t)
    if (lines.length) setConfirm({ title: '⚠ Check before logging', lines, yes: 'Log anyway', run: commit })
    else commit()
    if (draft.type === 'shock') setJoules(null)
  }

  const startCode = () => { unlockAudio(); const t = Date.now(); setDetails({}); setLog(add([], { type: 'start' }, t)); setNow(t) }
  const clearRecord = () => { setPanel(null); setDetails({}); setLog([]) }
  /** Save a correction made on the report; only what actually changed is marked edited. */
  const correct = (entry: Ev, draft: Draft, t: number) => setLog(l => {
    const changed = Object.entries(draft).some(([k, v]) => k !== 'type' && entry[k as keyof Ev] !== v)
    const next = changed ? editEntry(l, entry.id, draft as unknown as Record<string, string | number>) : l
    return t === entry.t ? next : editTime(next, entry.id, t, Date.now())
  })

  const lastEntry = log.reduce<Ev | null>((a, e) => (!a || e.id > a.id ? e : a), null)
  if (state.status === 'idle') {
    const item = 'min-h-12 w-full border-b border-line-soft px-6 py-5 text-left text-base text-ink-2 hover:bg-subtle md:pl-8'
    return (
      <div className="flex min-h-dvh flex-col">
        <Header>
          <button className={`${navLink} max-sm:hidden`} onClick={() => setPanel('algorithms')}>Algorithms</button>
          <button className={`${navLink} max-sm:hidden`} onClick={() => setPanel('settings')}>Settings and sources</button>
          <PillButton tone="primary" onClick={startCode}>Start code</PillButton>
        </Header>
        <div className="flex flex-1 flex-col md:flex-row">
          <main className="order-1 flex flex-1 flex-col justify-center gap-5 px-6 py-10 md:order-2 md:px-14">
            <h1 className="page-title">Run the code.<br />Keep the record.</h1>
            <p className="text-ink-2">A timing and documentation aid for adult in-hospital cardiac arrest, following the {GUIDELINE.version}.</p>
            {!GUIDELINE.reviewedOn && <p className="border border-treat-line bg-treat p-3 font-semibold">⚠ Not clinically reviewed</p>}
            <PillButton tone="primary" size="lg" className="min-h-28 w-full max-w-md !text-3xl" onClick={startCode}>Start code</PillButton>
            <p className="text-sm text-ink-3">{DISCLAIMER} Do not enter patient identifiers.</p>
          </main>
          <aside className="order-2 bg-sidebar md:order-1 md:w-1/3 md:max-w-sm">
            <button className={item} onClick={() => setPanel('algorithms')}>Algorithms</button>
            <button className={item} onClick={() => setPanel('settings')}>Settings and sources</button>
          </aside>
        </div>
        {panel === 'settings' && <SettingsSheet bpm={bpm} onBpm={setBpm} onClose={() => setPanel(null)} />}
        {panel === 'algorithms' && <AlgorithmsSheet current={null} onClose={() => setPanel(null)} />}
      </div>
    )
  }

  const fraction = ccf(log, time)
  const selectedJ = joules ?? protocolJoules(state.shocks)
  const checkChosen = pause !== null && log.some(e => e.type === 'rhythm' && !e.added && e.t >= state.pauseStart!)
  const shockDone = pause !== null && log.some(e => e.type === 'shock' && e.t >= state.pauseStart!)
  // Shock is offered whenever the rhythm is shockable and not yet shocked in this pause.
  const offerShock = live && state.lastRhythm !== null && SHOCKABLE.includes(state.lastRhythm) && pause !== null && !shockDone
  const toggle = (key: string, on: boolean) => record({ type: 'check', key, on })

  // Keeps the clocks in view while a reference screen covers the code runner. Tap to go back.
  const banner = state.status === 'ended' ? undefined : (
    <button className="w-full border-b border-line bg-sidebar p-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-left" aria-label="Back to the code" onClick={() => setPanel(null)}>
      <span className="flex justify-between gap-2 text-lg font-semibold tabular-nums">
        <span className={cycleDue ? 'bg-brand px-1 text-white' : ''}>{pause ? `Hands off ${mmss(pause.ms)}` : `CPR ${cycle.remainingMs === null ? '–' : mmss(Math.ceil(cycle.remainingMs / 1000) * 1000)}`}{cycleDue ? ' ‼' : ''}</span>
        <span className={epiAlarm ? 'bg-treat px-1' : ''}>Epi {epi.sinceMs === null ? '–' : mmss(epi.sinceMs)}{epiAlarm ? ` ▲ ${epiAlarm}` : ''}</span>
      </span>
      <span className="block text-sm font-semibold">↩ {view.prompt}</span>
    </button>
  )

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col border-line-soft md:border-x">
      <Header left={
        <div>
          <div className="text-4xl font-semibold tabular-nums" aria-label="Time since code start">{mmss(view.elapsedMs)}</div>
          <div className="text-xs whitespace-nowrap text-ink-3">
            Started {new Date(state.startT).toLocaleTimeString([], { hourCycle: 'h23' })}<br />{wakeLock ? 'screen stays on' : state.status === 'ended' ? 'ended' : '⚠ screen may sleep'}
          </div>
        </div>
      }>
        {state.status !== 'ended' && <PillButton tone="danger" size="sm" className="!px-3 whitespace-nowrap max-[359px]:!px-2 max-[359px]:!text-xs" onClick={() => record({ type: 'terminate' })}>■ Terminate code</PillButton>}
        <button className={`${navLink} min-w-10 !text-2xl`} aria-label="Settings" onClick={() => setPanel('settings')}>⚙</button>
      </Header>

      <main className="flex flex-1 flex-col gap-2 overflow-y-auto px-3 py-2 *:shrink-0 [@media(max-height:700px)]:gap-1 [@media(max-height:700px)]:py-1">
        {!saved && <p role="alert" className="bg-brand p-2 font-bold text-white">‼ This record is NOT being saved on this device</p>}
        <div aria-live="assertive" className="space-y-2">
          <p className="border-l-4 border-brand bg-sidebar p-3 text-2xl leading-tight font-semibold [@media(max-height:700px)]:p-2 [@media(max-height:700px)]:text-lg">{view.prompt}</p>
          {view.alerts.map(a => <p key={a} className="border border-treat-line bg-treat p-2 text-lg font-semibold">▲ {a}</p>)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Timer label={pause ? 'Hands off' : 'CPR cycle'}
            value={pause ? mmss(pause.ms) : cycle.remainingMs === null ? '–' : mmss(Math.ceil(cycle.remainingMs / 1000) * 1000)}
            level={pause ? (pause.long ? ['border-brand bg-decide ring-2 ring-brand', '‼ resume CPR'] : ['border-treat-line bg-treat', '⏸ paused']) : CYCLE_LEVEL[cycle.level]} />
          <Timer label="Since epinephrine" value={epi.sinceMs === null ? '–' : mmss(epi.sinceMs)} level={LEVEL[epi.level]} />
        </div>
        <dl className="grid grid-cols-5 text-center">
          {[['Shocks', state.shocks], ['Epi', state.epiCount], ['Amio', state.amio], ['Lido', state.lido], ['CCF', fraction === null ? '–' : `${Math.round(fraction * 100)}%`]].map(([k, v]) => (
            <div key={k}><dt className="text-xs text-ink-3">{k}</dt><dd className="text-2xl font-semibold tabular-nums [@media(max-height:700px)]:text-base">{v}</dd></div>
          ))}
        </dl>
        {lastEntry && <p className="text-sm text-ink-3">Last: {describe(lastEntry)} at {mmss(lastEntry.t - state.startT)}</p>}
        {state.status !== 'ended' && (
          // Grows into the free space, so the buttons are as large as the screen allows.
          <section aria-label="Record what you do" className="flex !shrink-0 grow flex-col gap-1">
            <h2 className="text-sm font-semibold text-ink-2 [@media(max-height:700px)]:sr-only">Tap to record what you do</h2>
            <div className="grid grow auto-rows-fr grid-cols-3 gap-1">
              <PillButton size="lg" className="!px-0.5 !text-base max-[359px]:!text-xs" tone={epiAlarm ? 'treat' : 'plain'} onClick={() => record({ type: 'drug', drug: 'epinephrine', dose: `${EPINEPHRINE.doseMg.value} mg` })}>
                Epinephrine<span className="block text-xs font-normal">{epiAlarm ? `▲ ${epiAlarm} · ` : ''}give {EPINEPHRINE.doseMg.value} mg</span>
              </PillButton>
              {SECTIONS.map(s => (
                <PillButton key={s.id} size="lg" className="!px-0.5 !text-base max-[359px]:!text-xs" onClick={() => setPanel(s.id)}>
                  {s.label}<span className="block text-xs font-normal text-ink-3">{s.hint}</span>
                </PillButton>
              ))}
            </div>
          </section>
        )}
        {state.status === 'rosc' && <PostRoscChecklist log={log} onToggle={toggle} />}
        <p className="pt-2 text-xs text-ink-3">{DISCLAIMER_SHORT}{!GUIDELINE.reviewedOn && ' Not clinically reviewed.'}</p>
      </main>

      {/* Thumb zone */}
      <footer className="space-y-2 border-t border-line bg-subtle p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {live && pause && (
          <div className="grid grid-cols-4 gap-1">
            {RHYTHMS.map(([id, label, hint]) => {
              const on = checkChosen && state.lastRhythm === id
              return (
                <PillButton key={id} size="lg" aria-pressed={on} className={`!px-1 !text-base ${on ? '!border-4 !border-ink !bg-sidebar' : ''}`} onClick={() => record({ type: 'rhythm', rhythm: id })}>
                  {label}<span className="block text-xs font-normal">{on ? '✓ chosen' : hint}</span>
                </PillButton>
              )
            })}
          </div>
        )}
        {offerShock && (
          <div className="flex gap-2">
            <PillButton tone="treat" size="lg" className="flex-1" onClick={() => record({ type: 'shock', joules: selectedJ })}>⚡ Shock {selectedJ} J</PillButton>
            <select className="min-h-16 w-28 border border-line bg-page px-2 text-lg font-semibold" aria-label="Shock energy" value={selectedJ} onChange={e => setJoules(Number(e.target.value))}>
              {SHOCK.joulesQuickPick.value.map(j => <option key={j} value={j}>{j} J</option>)}
            </select>
          </div>
        )}
        {live && (pause
          ? <PillButton tone="primary" size="lg" className="w-full" onClick={() => record({ type: 'resume' })}>▶ Resume CPR</PillButton>
          : <PillButton tone="primary" size="lg" className="w-full" onClick={() => record({ type: 'pause' })}>⏸ Pause CPR · check rhythm</PillButton>)}
        {state.status === 'rosc' && <PillButton tone="primary" size="lg" className="w-full" onClick={() => record({ type: 'rearrest' })}>↺ Re-arrest · start CPR</PillButton>}
        {state.status === 'ended' && (
          <PillButton size="lg" className="w-full" onClick={() => setConfirm({ title: 'Start a new code?', lines: ['This record will be erased. Export the PDF first if you need it.'], yes: 'Erase and continue', run: clearRecord })}>New code…</PillButton>
        )}
        {!live && <PillButton tone="primary" size="lg" className="w-full" onClick={() => setPanel('report')}>Print report</PillButton>}
        <nav aria-label="References and report" className={`grid gap-1 ${live ? 'grid-cols-4' : 'grid-cols-2'}`}>
          <PillButton size="sm" className="!px-0 !text-xs" onClick={() => setPanel('algorithms')}>Algorithms</PillButton>
          <PillButton size="sm" className="!px-0 !text-xs" onClick={() => setPanel('causes')}>H’s &amp; T’s</PillButton>
          {live && <PillButton size="sm" className={`!px-0 !text-xs ${metronome ? '!border-4 !border-ink !bg-sidebar' : ''}`} aria-pressed={metronome} onClick={() => { unlockAudio(); setMetronome(!metronome) }}>♩ Beat {metronome ? 'on' : 'off'}</PillButton>}
          {live && <PillButton size="sm" className="!px-0 !text-xs" onClick={() => setPanel('report')}>Print report</PillButton>}
        </nav>
      </footer>

      {SECTIONS.some(s => s.id === panel) && <ActionsSheet section={panel as Section} state={state} log={record} banner={banner} onClose={() => setPanel(null)} />}
      {panel === 'report' && (
        <ReportSheet log={log} details={details} now={time} onClose={() => setPanel(null)}
          onDetails={(k, v) => setDetails(d => ({ ...d, [k]: v }))}
          onAdd={(draft, t) => setLog(l => add(l, draft, Math.max(t, l[0].t), true))}
          onEdit={correct}
          onDelete={e => setConfirm({ title: 'Delete entry?', lines: [describe(e)], yes: 'Delete', run: () => setLog(l => remove(l, e.id)) })} />
      )}
      {panel === 'algorithms' && <AlgorithmsSheet current={state.status === 'ended' ? null : state.box} banner={banner} onClose={() => setPanel(null)} />}
      {panel === 'causes' && <Sheet title="Reversible causes" banner={banner} onClose={() => setPanel(null)}><ReversibleCauses /></Sheet>}
      {panel === 'settings' && <SettingsSheet bpm={bpm} onBpm={setBpm} onClose={() => setPanel(null)} />}
      {confirm && <ConfirmBox {...confirm} onClose={() => setConfirm(null)} />}
    </div>
  )
}

function ConfirmBox({ title, lines, yes, run, onClose }: Confirm & { onClose: () => void }) {
  const cancel = useRef<HTMLButtonElement>(null)
  useEffect(() => cancel.current?.focus(), [])
  return (
    <div role="alertdialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-20 flex flex-col justify-end bg-black/60 p-3"
      onKeyDown={e => e.key === 'Escape' && onClose()}>
      <div className="mx-auto w-full max-w-md space-y-3 border-t-4 border-brand bg-page p-4">
        <h2 className="text-xl font-semibold">{title}</h2>
        {lines.map(l => <p key={l}>{l}</p>)}
        <PillButton tone="primary" size="lg" className="w-full" onClick={() => { run(); onClose() }}>{yes}</PillButton>
        <button ref={cancel} className={`${pill('plain', 'lg')} w-full`} onClick={onClose}>Cancel</button>
      </div>
    </div>
  )
}
