import { useEffect, useRef, useState } from 'react'
import { CPR, DISCLAIMER, DISCLAIMER_SHORT, EPINEPHRINE, GUIDELINE, SHOCK, SHOCKABLE, TIMING, type Rhythm } from './config/acls'
import { add, ccf, editEntry, editTime, mmss, parseSaved, protocolJoules, remove, status, warnings, type Draft, type Ev } from './engine/code'
import { describe, type Details } from './engine/report'
import { alarm, unlockAudio, useMetronome, useWakeLock } from './ui/device'
import { AlgorithmsSheet } from './ui/Algorithms'
import { ReportSheet } from './ui/Report'
import { AboutSheet } from './ui/About'
import { ActionsSheet, InstallSheet, SECTIONS, type Section, PostRoscChecklist, ReversibleCauses, Sheet, SettingsSheet } from './ui/Sheets'
import { Header, IconButton, NavItem, pill, PillButton } from './ui/components'
import { Icon, type IconName } from './ui/icons'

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
const QUIET = 'bg-surface-container'
const GOOD = 'bg-success-container text-on-success-container'
const SOON = 'bg-warning-container text-on-warning-container'
const ALARM = 'bg-error-container text-on-error-container ring-2 ring-error ring-inset animate-alarm'
const LEVEL: Record<string, [string, string]> = {
  off: [QUIET, ''],
  wait: [QUIET, 'not yet'],
  ok: [GOOD, '✓ ok'],
  soon: [SOON, '▲ soon'],
  due: [SOON, '▲ DUE'],
  overdue: [ALARM, '‼ OVERDUE'],
}
const CYCLE_LEVEL: typeof LEVEL = { ...LEVEL, due: [ALARM, '‼ CHECK NOW'] }

/** `left` (1 to 0) draws the time remaining as a progress bar. */
function Timer({ label, value, level, left }: { label: string; value: string; level: [string, string]; left?: number }) {
  return (
    <div className={`rounded-2xl p-2 text-center transition-colors duration-300 [@media(max-height:700px)]:p-1 ${level[0]}`}>
      <div className="text-sm font-medium">{label}</div>
      <div className="text-5xl font-medium tabular-nums [@media(max-height:700px)]:text-4xl">{value}</div>
      <div className="h-5 text-sm font-bold">{level[1]}</div>
      <div aria-hidden className={`mx-2 mt-1 h-1 overflow-hidden rounded-full ${left === undefined ? '' : 'bg-current/20'}`}>
        {left !== undefined && <div className="h-full rounded-full bg-current transition-[width] duration-300 ease-linear" style={{ width: `${Math.max(0, Math.min(1, left)) * 100}%` }} />}
      </div>
    </div>
  )
}

const RHYTHMS: [Rhythm, string, string][] = [
  ['VF_PVT', 'VF / pVT', '⚡ shockable'],
  ['PEA', 'PEA', 'no shock'],
  ['ASYSTOLE', 'Asystole', 'no shock'],
  ['ROSC', 'ROSC', '♥ pulse back'],
]

type Panel = Section | 'about' | 'install' | 'report' | 'algorithms' | 'causes' | 'settings'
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
    if (lines.length) setConfirm({ title: 'Check before logging', lines, yes: 'Log anyway', run: commit })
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
    const links: [Panel, IconName, string][] = [['algorithms', 'flow', 'Algorithms'], ['install', 'add', 'Put on your home screen'], ['about', 'person', 'About the author'], ['settings', 'settings', 'Settings and sources']]
    return (
      <div className="flex min-h-dvh flex-col">
        <Header />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-4 py-6">
          <div className="animate-rise space-y-2 rounded-[28px] bg-primary-container p-6 text-on-primary-container">
            <h1 className="text-[2rem] leading-10">Run the code.<br />Keep the record.</h1>
            <p className="text-sm">A timing and documentation aid for adult in-hospital cardiac arrest, following the {GUIDELINE.version}.</p>
          </div>
          {!GUIDELINE.reviewedOn && <p className="rounded-xl bg-warning-container p-3 font-medium text-on-warning-container">⚠ Not clinically reviewed</p>}
          <PillButton tone="primary" size="lg" icon="play" className="min-h-28 w-full animate-rise !rounded-[28px] !gap-3 !text-3xl [animation-delay:60ms]" onClick={startCode}>Start code</PillButton>
          <ul className="animate-rise overflow-hidden rounded-2xl bg-surface-container [animation-delay:120ms]">
            {links.map(([id, icon, label]) => (
              <li key={id} className="border-b border-outline-variant last:border-0">
                <button className="flex min-h-16 w-full items-center gap-4 px-4 text-left" onClick={() => setPanel(id)}>
                  <Icon name={icon} className="size-6 text-primary" /><span className="flex-1">{label}</span><Icon name="next" className="size-5 text-on-surface-variant" />
                </button>
              </li>
            ))}
          </ul>
          <p className="text-sm text-on-surface-variant">{DISCLAIMER} Do not enter patient identifiers.</p>
        </main>
        {panel === 'settings' && <SettingsSheet bpm={bpm} onBpm={setBpm} onClose={() => setPanel(null)} />}
        {panel === 'algorithms' && <AlgorithmsSheet current={null} onClose={() => setPanel(null)} />}
        {panel === 'about' && <AboutSheet onClose={() => setPanel(null)} />}
        {panel === 'install' && <InstallSheet onClose={() => setPanel(null)} />}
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
    <button className="relative w-full bg-surface-highest px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-left" aria-label="Back to the code" onClick={() => setPanel(null)}>
      <span className="flex justify-between gap-2 text-lg font-medium tabular-nums">
        <span className={cycleDue ? 'rounded-full bg-error px-3 text-on-error' : ''}>{pause ? `Hands off ${mmss(pause.ms)}` : `CPR ${cycle.remainingMs === null ? '–' : mmss(Math.ceil(cycle.remainingMs / 1000) * 1000)}`}{cycleDue ? ' ‼' : ''}</span>
        <span className={epiAlarm ? 'rounded-full bg-warning-container px-3 text-on-warning-container' : ''}>Epi {epi.sinceMs === null ? '–' : mmss(epi.sinceMs)}{epiAlarm ? ` ▲ ${epiAlarm}` : ''}</span>
      </span>
      <span className="flex items-center gap-2 text-sm font-medium"><Icon name="back" className="size-4" />{view.prompt}</span>
    </button>
  )
  const card = 'flex flex-col items-center justify-center gap-0.5 rounded-2xl px-0.5 py-2 text-center text-base leading-tight font-medium max-[359px]:text-xs'
  const cardIcon = 'size-7 text-primary [@media(max-height:700px)]:hidden'

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col border-outline-variant md:border-x">
      <Header left={
        <div>
          <div className="text-4xl leading-10 font-medium tabular-nums" aria-label="Time since code start">{mmss(view.elapsedMs)}</div>
          <div className="text-xs whitespace-nowrap text-on-surface-variant">
            Started {new Date(state.startT).toLocaleTimeString([], { hourCycle: 'h23' })}<br />{wakeLock ? 'screen stays on' : state.status === 'ended' ? 'ended' : '⚠ screen may sleep'}
          </div>
        </div>
      }>
        {state.status !== 'ended' && <PillButton tone="danger" size="sm" icon="stop" className="whitespace-nowrap max-[359px]:!px-2 max-[359px]:!text-xs" onClick={() => record({ type: 'terminate' })}>Terminate code</PillButton>}
        <IconButton icon="settings" label="Settings" onClick={() => setPanel('settings')} />
      </Header>

      <main className="flex flex-1 flex-col gap-2 overflow-y-auto px-3 py-1 *:shrink-0 [@media(max-height:700px)]:gap-1">
        {!saved && <p role="alert" className="rounded-xl bg-error p-3 font-bold text-on-error">‼ This record is NOT being saved on this device</p>}
        <div aria-live="assertive" className="space-y-2">
          <div className="rounded-2xl bg-primary-container px-4 py-3 text-on-primary-container [@media(max-height:700px)]:py-2">
            <p className="text-xs font-medium tracking-wide [@media(max-height:700px)]:sr-only">Next step</p>
            <p key={view.prompt} className="animate-rise text-2xl leading-tight font-medium [@media(max-height:700px)]:text-lg">{view.prompt}</p>
          </div>
          {view.alerts.map(a => <p key={a} className="flex animate-rise items-center gap-3 rounded-xl bg-warning-container p-3 text-lg font-medium text-on-warning-container"><Icon name="warning" />{a}</p>)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Timer label={pause ? 'Hands off' : 'CPR cycle'}
            value={pause ? mmss(pause.ms) : cycle.remainingMs === null ? '–' : mmss(Math.ceil(cycle.remainingMs / 1000) * 1000)}
            left={pause || cycle.remainingMs === null ? undefined : cycle.remainingMs / (CPR.cycleSec.value * 1000)}
            level={pause ? (pause.long ? [ALARM, '‼ resume CPR'] : [SOON, '⏸ paused']) : CYCLE_LEVEL[cycle.level]} />
          <Timer label="Since epinephrine" value={epi.sinceMs === null ? '–' : mmss(epi.sinceMs)} level={LEVEL[epi.level]} />
        </div>
        <dl className="grid grid-cols-5 rounded-2xl bg-surface-container py-1 text-center">
          {[['Shocks', state.shocks], ['Epi', state.epiCount], ['Amio', state.amio], ['Lido', state.lido]].map(([k, v]) => (
            // Keyed by value, so a count pops when it changes.
            <div key={k}><dt className="text-xs text-on-surface-variant">{k}</dt><dd key={v} className="animate-pop text-2xl font-medium tabular-nums [@media(max-height:700px)]:text-base">{v}</dd></div>
          ))}
          <div><dt className="text-xs text-on-surface-variant">CCF</dt><dd className="text-2xl font-medium tabular-nums [@media(max-height:700px)]:text-base">{fraction === null ? '–' : `${Math.round(fraction * 100)}%`}</dd></div>
        </dl>
        {lastEntry && (
          <p key={lastEntry.id} className="flex animate-rise items-center gap-2 px-1 text-sm text-on-surface-variant">
            <Icon name="check" className="size-4 text-success" />Last: {describe(lastEntry)} at {mmss(lastEntry.t - state.startT)}
          </p>
        )}
        {state.status !== 'ended' && (
          // Grows into the free space, so the buttons are as large as the screen allows.
          <section aria-label="Record what you do" className="flex !shrink-0 grow flex-col gap-1">
            <h2 className="px-1 text-sm font-medium text-on-surface-variant [@media(max-height:700px)]:sr-only">Tap to record what you do</h2>
            <div className="grid grow auto-rows-fr grid-cols-3 gap-2 [@media(max-height:700px)]:gap-1">
              <button className={`${card} min-h-16 shadow-1 ${epiAlarm ? 'animate-alarm bg-warning-container text-on-warning-container' : 'bg-surface-lowest'}`} onClick={() => record({ type: 'drug', drug: 'epinephrine', dose: `${EPINEPHRINE.doseMg.value} mg` })}>
                <Icon name="syringe" className={cardIcon} />
                Epinephrine<span className="block text-xs font-normal">{epiAlarm ? `▲ ${epiAlarm} · ` : ''}give {EPINEPHRINE.doseMg.value} mg</span>
              </button>
              {SECTIONS.map(s => (
                <button key={s.id} className={`${card} min-h-16 bg-surface-lowest shadow-1`} onClick={() => setPanel(s.id)}>
                  <Icon name={s.icon} className={cardIcon} />
                  {s.label}<span className="block text-xs font-normal text-on-surface-variant">{s.hint}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        {state.status === 'rosc' && <PostRoscChecklist log={log} onToggle={toggle} />}
        <p className="px-1 pt-2 text-xs text-on-surface-variant">{DISCLAIMER_SHORT}{!GUIDELINE.reviewedOn && ' Not clinically reviewed.'}</p>
      </main>

      {/* Thumb zone */}
      <footer className="space-y-2 rounded-t-3xl bg-surface-container p-2 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        {live && pause && (
          <div className="grid animate-rise grid-cols-4 gap-1">
            {RHYTHMS.map(([id, label, hint]) => {
              const on = checkChosen && state.lastRhythm === id
              return (
                <button key={id} aria-pressed={on} className={`flex min-h-16 flex-col items-center justify-center text-base font-medium ${on ? 'rounded-3xl bg-primary text-on-primary' : 'rounded-xl bg-surface-lowest shadow-1'}`} onClick={() => record({ type: 'rhythm', rhythm: id })}>
                  {label}<span className="block text-xs font-normal">{on ? '✓ chosen' : hint}</span>
                </button>
              )
            })}
          </div>
        )}
        {offerShock && (
          <div className="flex animate-rise gap-2">
            <PillButton tone="treat" size="lg" icon="bolt" className="flex-1 shadow-1" onClick={() => record({ type: 'shock', joules: selectedJ })}>Shock {selectedJ} J</PillButton>
            <select className="field !w-28 !text-lg font-medium" aria-label="Shock energy" value={selectedJ} onChange={e => setJoules(Number(e.target.value))}>
              {SHOCK.joulesQuickPick.value.map(j => <option key={j} value={j}>{j} J</option>)}
            </select>
          </div>
        )}
        {live && (pause
          ? <PillButton key="resume" tone="primary" size="lg" icon="play" className="w-full" onClick={() => record({ type: 'resume' })}>Resume CPR</PillButton>
          : <PillButton key="pause" tone="primary" size="lg" icon="pause" className="w-full" onClick={() => record({ type: 'pause' })}>Pause CPR · check rhythm</PillButton>)}
        {state.status === 'rosc' && <PillButton tone="primary" size="lg" icon="restart" className="w-full" onClick={() => record({ type: 'rearrest' })}>Re-arrest · start CPR</PillButton>}
        {state.status === 'ended' && (
          <PillButton size="lg" icon="add" className="w-full" onClick={() => setConfirm({ title: 'Start a new code?', lines: ['This record will be erased. Export the PDF first if you need it.'], yes: 'Erase and continue', run: clearRecord })}>New code…</PillButton>
        )}
        {!live && <PillButton tone="primary" size="lg" icon="print" className="w-full" onClick={() => setPanel('report')}>Print report</PillButton>}
        <nav aria-label="References and report" className={`grid gap-1 ${live ? 'grid-cols-4' : 'grid-cols-2'}`}>
          <NavItem icon="flow" label="Algorithms" onClick={() => setPanel('algorithms')} />
          <NavItem icon="checklist" label="H’s & T’s" onClick={() => setPanel('causes')} />
          {live && <NavItem icon="beat" label={`Beat ${metronome ? 'on' : 'off'}`} pressed={metronome} onClick={() => { unlockAudio(); setMetronome(!metronome) }} />}
          {live && <NavItem icon="print" label="Print report" onClick={() => setPanel('report')} />}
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
    <div role="alertdialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-20 flex animate-fade items-center justify-center bg-black/50 p-6"
      onKeyDown={e => e.key === 'Escape' && onClose()}>
      <div className="max-h-full w-full max-w-sm animate-dialog space-y-4 overflow-y-auto rounded-[28px] bg-surface-high p-6 shadow-3">
        <div className="flex flex-col items-center gap-3 text-center">
          <Icon name="warning" className="size-7 text-primary" />
          <h2 className="text-2xl">{title}</h2>
        </div>
        {lines.map(l => <p key={l} className="text-on-surface-variant">{l}</p>)}
        <PillButton tone="primary" size="lg" className="w-full" onClick={() => { run(); onClose() }}>{yes}</PillButton>
        <button ref={cancel} className={`${pill('plain', 'lg')} w-full`} onClick={onClose}>Cancel</button>
      </div>
    </div>
  )
}
