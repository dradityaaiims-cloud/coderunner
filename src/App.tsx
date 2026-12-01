import { useEffect, useRef, useState } from 'react'
import { DISCLAIMER, DISCLAIMER_SHORT, EPINEPHRINE, GUIDELINE, SHOCK, SHOCKABLE, TIMING, type Rhythm } from './config/acls'
import { add, ccf, editEntry, editTime, mmss, parseSaved, protocolJoules, remove, status, undo, warnings, type Draft, type Ev } from './engine/code'
import { describe, type Details } from './engine/report'
import { alarm, unlockAudio, useMetronome, useWakeLock } from './ui/device'
import { AlgorithmsSheet } from './ui/Algorithms'
import { ReportSheet } from './ui/Report'
import { ActionsSheet, Checklist, Sheet, SettingsSheet } from './ui/Sheets'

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
  off: ['border-zinc-700', ''],
  wait: ['border-zinc-700', 'not yet'],
  ok: ['border-emerald-500', '✓ ok'],
  soon: ['border-amber-400 bg-amber-950', '▲ soon'],
  due: ['border-amber-400 bg-amber-950', '▲ DUE'],
  overdue: ['border-red-500 bg-red-900', '‼ OVERDUE'],
}
const CYCLE_LEVEL: typeof LEVEL = { ...LEVEL, due: ['border-red-500 bg-red-900', '‼ CHECK NOW'] }

function Timer({ label, value, level }: { label: string; value: string; level: [string, string] }) {
  return (
    <div className={`rounded-2xl border-4 p-2 text-center ${level[0]}`}>
      <div className="text-sm font-semibold text-zinc-300">{label}</div>
      <div className="font-mono text-5xl font-bold tabular-nums [@media(max-height:700px)]:text-4xl">{value}</div>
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

type Panel = 'actions' | 'report' | 'algorithms' | 'causes' | 'settings'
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
  // Any tap re-unlocks audio, e.g. after the page was reloaded in the middle of a code.
  useEffect(() => {
    document.addEventListener('pointerdown', unlockAudio)
    return () => document.removeEventListener('pointerdown', unlockAudio)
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
  const askUndo = () => {
    if (!lastEntry) return
    if (lastEntry.type !== 'start') return setLog(undo(log))
    setConfirm({ title: 'Discard this code?', lines: ['The whole record will be erased.'], yes: 'Discard', run: clearRecord })
  }

  if (state.status === 'idle') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-end gap-4 p-4">
        <h1 className="text-4xl font-black">CodeRunner</h1>
        <p className="text-zinc-300">Adult in-hospital cardiac arrest · {GUIDELINE.version}</p>
        {!GUIDELINE.reviewedOn && <p className="rounded-xl border-2 border-amber-400 p-3 font-bold">⚠ Not clinically reviewed</p>}
        <p className="text-sm text-zinc-400">{DISCLAIMER} Do not enter patient identifiers.</p>
        <button className="btn" onClick={() => setPanel('algorithms')}>Algorithms</button>
        <button className="btn" onClick={() => setPanel('settings')}>Settings and sources</button>
        <button className="min-h-40 rounded-3xl bg-red-600 text-4xl font-black active:bg-red-500" onClick={startCode}>START CODE</button>
        {panel === 'settings' && <SettingsSheet bpm={bpm} onBpm={setBpm} onClose={() => setPanel(null)} />}
        {panel === 'algorithms' && <AlgorithmsSheet current={null} onClose={() => setPanel(null)} />}
      </main>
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
    <button className="w-full border-b-4 border-zinc-600 bg-zinc-900 p-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-left" aria-label="Back to the code" onClick={() => setPanel(null)}>
      <span className="flex justify-between gap-2 font-mono text-lg font-bold tabular-nums">
        <span className={cycleDue ? 'rounded bg-red-700 px-1' : ''}>{pause ? `Hands off ${mmss(pause.ms)}` : `CPR ${cycle.remainingMs === null ? '–' : mmss(Math.ceil(cycle.remainingMs / 1000) * 1000)}`}{cycleDue ? ' ‼' : ''}</span>
        <span className={epiAlarm ? 'rounded bg-amber-700 px-1' : ''}>Epi {epi.sinceMs === null ? '–' : mmss(epi.sinceMs)}{epiAlarm ? ` ▲ ${epiAlarm}` : ''}</span>
      </span>
      <span className="block text-sm font-semibold">↩ {view.prompt}</span>
    </button>
  )

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col">
      <header className="flex items-center justify-between gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div>
          <div className="font-mono text-4xl font-black tabular-nums" aria-label="Time since code start">{mmss(view.elapsedMs)}</div>
          <div className="text-xs text-zinc-400">
            Started {new Date(state.startT).toLocaleTimeString([], { hourCycle: 'h23' })} · {wakeLock ? 'screen stays on' : state.status === 'ended' ? 'ended' : '⚠ screen may sleep'}
          </div>
        </div>
        <button className="btn min-w-12" aria-label="Settings and sources" onClick={() => setPanel('settings')}>⚙</button>
      </header>

      <main className="flex-1 space-y-2 overflow-y-auto px-3 py-2">
        {!saved && <p role="alert" className="rounded-xl bg-red-700 p-2 font-bold">‼ This record is NOT being saved on this device</p>}
        <div aria-live="assertive" className="space-y-2">
          <p className="rounded-2xl bg-zinc-100 p-2 text-2xl leading-tight font-black text-zinc-950">{view.prompt}</p>
          {view.alerts.map(a => <p key={a} className="rounded-xl border-2 border-amber-400 bg-amber-950 p-2 text-lg font-bold">▲ {a}</p>)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Timer label={pause ? 'Hands off' : 'CPR cycle'}
            value={pause ? mmss(pause.ms) : cycle.remainingMs === null ? '–' : mmss(Math.ceil(cycle.remainingMs / 1000) * 1000)}
            level={pause ? (pause.long ? ['border-red-500 bg-red-900', '‼ resume CPR'] : ['border-amber-400', '⏸ paused']) : CYCLE_LEVEL[cycle.level]} />
          <Timer label="Since epinephrine" value={epi.sinceMs === null ? '–' : mmss(epi.sinceMs)} level={LEVEL[epi.level]} />
        </div>
        <dl className="grid grid-cols-5 text-center">
          {[['Shocks', state.shocks], ['Epi', state.epiCount], ['Amio', state.amio], ['Lido', state.lido], ['CCF', fraction === null ? '–' : `${Math.round(fraction * 100)}%`]].map(([k, v]) => (
            <div key={k}><dt className="text-xs text-zinc-400">{k}</dt><dd className="text-2xl font-bold tabular-nums">{v}</dd></div>
          ))}
        </dl>
        {lastEntry && <p className="text-sm text-zinc-400">Last: {describe(lastEntry)} at {mmss(lastEntry.t - state.startT)}</p>}
        {state.status === 'rosc' && <Checklist kind="postRosc" log={log} onToggle={toggle} />}
        <p className="pt-2 text-xs text-zinc-500">{DISCLAIMER_SHORT}{!GUIDELINE.reviewedOn && ' Not clinically reviewed.'}</p>
      </main>

      {/* Thumb zone */}
      <footer className="space-y-2 border-t border-zinc-800 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {live && pause && (
          <div className="grid grid-cols-4 gap-1">
            {RHYTHMS.map(([id, label, hint]) => {
              const on = checkChosen && state.lastRhythm === id
              return (
                <button key={id} aria-pressed={on} className={`btn-main px-1 text-base ${on ? 'ring-4 ring-sky-400' : ''}`} onClick={() => record({ type: 'rhythm', rhythm: id })}>
                  {label}<span className="block text-xs font-normal">{hint}</span>
                </button>
              )
            })}
          </div>
        )}
        {offerShock && (
          <div className="flex gap-2">
            <button className="btn-main flex-1 bg-yellow-400 text-zinc-950" onClick={() => record({ type: 'shock', joules: selectedJ })}>⚡ Shock {selectedJ} J</button>
            <select className="btn-main w-24" aria-label="Shock energy" value={selectedJ} onChange={e => setJoules(Number(e.target.value))}>
              {SHOCK.joulesQuickPick.value.map(j => <option key={j} value={j}>{j} J</option>)}
            </select>
          </div>
        )}
        {live && (pause
          ? <button className="btn-main w-full bg-emerald-600" onClick={() => record({ type: 'resume' })}>▶ Resume CPR</button>
          : <button className={`btn-main w-full ${cycle.level === 'due' ? 'bg-red-600' : 'bg-sky-700'}`} onClick={() => record({ type: 'pause' })}>⏸ Pause · check rhythm</button>)}
        {state.status === 'rosc' && <button className="btn-main w-full bg-red-600" onClick={() => record({ type: 'rearrest' })}>↺ Re-arrest · start CPR</button>}
        {state.status === 'ended' && (
          <button className="btn-main w-full" onClick={() => setConfirm({ title: 'Start a new code?', lines: ['This record will be erased. Export the PDF first if you need it.'], yes: 'Erase and continue', run: clearRecord })}>New code…</button>
        )}
        {!live && <button className="btn-main w-full bg-sky-700" onClick={() => setPanel('report')}>📄 Report · edit · export PDF</button>}
        {state.status !== 'ended' && (
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-main" onClick={() => record({ type: 'drug', drug: 'epinephrine', dose: `${EPINEPHRINE.doseMg.value} mg` })}>Epi {EPINEPHRINE.doseMg.value} mg</button>
            <button className="btn-main" onClick={() => setPanel('actions')}>Drugs · airway +</button>
          </div>
        )}
        <div className="grid grid-cols-5 gap-1 text-sm">
          <button className="btn px-1 text-sm" onClick={askUndo}>↶ Undo</button>
          <button className="btn px-1 text-sm" onClick={() => setPanel('report')}>Report</button>
          <button className="btn px-1 text-sm" onClick={() => setPanel('algorithms')}>Algos</button>
          <button className="btn px-1 text-sm" onClick={() => setPanel('causes')}>H’s T’s</button>
          <button className="btn px-1 text-sm" aria-pressed={metronome} onClick={() => setMetronome(!metronome)}>♩ {metronome ? 'On' : 'Off'}</button>
        </div>
      </footer>

      {panel === 'actions' && <ActionsSheet state={state} log={record} onClose={() => setPanel(null)} />}
      {panel === 'report' && (
        <ReportSheet log={log} details={details} now={time} onClose={() => setPanel(null)}
          onDetails={(k, v) => setDetails(d => ({ ...d, [k]: v }))}
          onAdd={(draft, t) => setLog(l => add(l, draft, Math.max(t, l[0].t), true))}
          onEdit={correct}
          onDelete={e => setConfirm({ title: 'Delete entry?', lines: [describe(e)], yes: 'Delete', run: () => setLog(l => remove(l, e.id)) })} />
      )}
      {panel === 'algorithms' && <AlgorithmsSheet current={state.status === 'ended' ? null : state.box} banner={banner} onClose={() => setPanel(null)} />}
      {panel === 'causes' && <Sheet title="Reversible causes" banner={banner} onClose={() => setPanel(null)}><Checklist kind="causes" log={log} onToggle={toggle} /></Sheet>}
      {panel === 'settings' && <SettingsSheet bpm={bpm} onBpm={setBpm} onClose={() => setPanel(null)} />}
      {confirm && <ConfirmBox {...confirm} onClose={() => setConfirm(null)} />}
    </div>
  )
}

function ConfirmBox({ title, lines, yes, run, onClose }: Confirm & { onClose: () => void }) {
  const cancel = useRef<HTMLButtonElement>(null)
  useEffect(() => cancel.current?.focus(), [])
  return (
    <div role="alertdialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-20 flex flex-col justify-end bg-black/80 p-3"
      onKeyDown={e => e.key === 'Escape' && onClose()}>
      <div className="mx-auto w-full max-w-md space-y-3 rounded-2xl border-2 border-amber-400 bg-zinc-900 p-4">
        <h2 className="text-xl font-bold">{title}</h2>
        {lines.map(l => <p key={l}>{l}</p>)}
        <button className="btn-main w-full bg-amber-500 text-zinc-950" onClick={() => { run(); onClose() }}>{yes}</button>
        <button ref={cancel} className="btn-main w-full" onClick={onClose}>Cancel</button>
      </div>
    </div>
  )
}
