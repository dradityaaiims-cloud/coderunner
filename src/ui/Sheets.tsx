import { useState, type ReactNode } from 'react'
import * as config from '../config/acls'
import type { CodeState, Draft, Ev } from '../engine/code'
import { canonicalDrug, drugName } from '../engine/report'

const { ALGORITHM, AMIODARONE, DISCLAIMER, GUIDELINE, LIDOCAINE, OTHER_MEDS, POST_ROSC, REVERSIBLE_CAUSES, ROSC_SIGNS, SHOCK, SOURCES, CPR } = config

export function Sheet({ title, onClose, action, banner, children }: { title: string; onClose: () => void; action?: ReactNode; banner?: ReactNode; children: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-10 flex flex-col bg-zinc-950"
      onKeyDown={e => e.key === 'Escape' && onClose()}>
      {banner}
      <h2 className={`border-b border-zinc-700 p-3 text-xl font-bold ${banner ? '' : 'pt-[max(0.75rem,env(safe-area-inset-top))]'}`}>{title}</h2>
      <div className="flex-1 space-y-3 overflow-y-auto p-3">{children}</div>
      {/* Close sits at the bottom, in thumb reach. */}
      <div className="space-y-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {action}
        <button autoFocus className="btn-main w-full" onClick={onClose}>✕ Close</button>
      </div>
    </div>
  )
}

export function ActionsSheet({ state, log, onClose }: { state: CodeState; log: (d: Draft) => void; onClose: () => void }) {
  const [lidoDose, setLidoDose] = useState('')
  const [name, setName] = useState('')
  const [dose, setDose] = useState('')
  const act = (d: Draft) => { onClose(); log(d) }
  const amioDose = `${AMIODARONE.doseMg.value[Math.min(state.amio, 1)]} mg`
  const lido = LIDOCAINE.doseMgPerKg.value[Math.min(state.lido, 1)]
  const input = 'min-h-12 w-full min-w-0 rounded-xl border border-zinc-600 bg-zinc-900 px-3 text-base'

  return (
    <Sheet title="Drugs, access, airway" onClose={onClose}>
      <button className="btn w-full" onClick={() => act({ type: 'drug', drug: 'amiodarone', dose: amioDose })}>Amiodarone {amioDose}</button>
      <div className="flex gap-2">
        <input className={input} aria-label="Lidocaine dose" placeholder={`Lidocaine ${lido.low}–${lido.high} mg/kg: dose given`} value={lidoDose} onChange={e => setLidoDose(e.target.value)} />
        <button className="btn shrink-0" onClick={() => act({ type: 'drug', drug: 'lidocaine', dose: lidoDose.trim() })}>Log lidocaine</button>
      </div>

      <h3 className="pt-2 font-bold">Other drug (type the dose given)</h3>
      <div className="grid grid-cols-2 gap-2">
        {OTHER_MEDS.map(m => (
          <button key={m.id} aria-pressed={name === m.id} className={`btn text-left ${name === m.id ? 'ring-2 ring-sky-400' : ''}`} onClick={() => setName(m.id)}>
            {name === m.id ? '● ' : ''}{m.label}
            <span className="block text-xs font-normal text-zinc-400">{m.advice.value}</span>
          </button>
        ))}
      </div>
      <input className={input} aria-label="Drug name" placeholder="Drug name" value={name ? drugName(name) : ''} onChange={e => setName(e.target.value)} />
      <input className={input} aria-label="Dose given" placeholder="Dose given" value={dose} onChange={e => setDose(e.target.value)} />
      <button className="btn w-full" disabled={!name.trim()} onClick={() => act({ type: 'drug', drug: canonicalDrug(name), dose: dose.trim() })}>Log other drug</button>

      <h3 className="pt-2 font-bold">Shock not logged at the check? (then correct its time in the Log)</h3>
      <div className="grid grid-cols-4 gap-1">
        {SHOCK.joulesQuickPick.value.map(j => <button key={j} className="btn px-1" onClick={() => act({ type: 'shock', joules: j })}>⚡ {j} J</button>)}
      </div>

      <h3 className="pt-2 font-bold">Access and airway</h3>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn" onClick={() => act({ type: 'access', route: 'IV' })}>IV access</button>
        <button className="btn" onClick={() => act({ type: 'access', route: 'IO' })}>IO access</button>
        <button className="btn" onClick={() => act({ type: 'airway', kind: 'Endotracheal tube' })}>Intubated (ETT)</button>
        <button className="btn" onClick={() => act({ type: 'airway', kind: 'Supraglottic' })}>Supraglottic airway</button>
        <button className="btn" onClick={() => act({ type: 'pulse', present: true })}>Pulse felt</button>
        <button className="btn" onClick={() => act({ type: 'pulse', present: false })}>No pulse</button>
      </div>
      <p className="text-sm text-zinc-400">With advanced airway: 1 breath every {CPR.breathEverySecWithAirway.value} s, continuous compressions. Without: {CPR.ratioNoAirway.value}.</p>

      {state.status !== 'ended' && (
        <button className="btn w-full border-2 border-red-500 text-red-300" onClick={() => act({ type: 'terminate' })}>■ Terminate / time of death…</button>
      )}
    </Sheet>
  )
}

function CheckItem({ id, label, log, onToggle }: { id: string; label: string; log: Ev[]; onToggle: (key: string, on: boolean) => void }) {
  const last = log.filter(e => e.type === 'check' && e.key === id).at(-1)
  const on = last?.type === 'check' && last.on
  return (
    <button role="checkbox" aria-checked={on} className={`btn flex w-full gap-3 text-left font-normal ${on ? 'bg-emerald-900' : ''}`} onClick={() => onToggle(id, !on)}>
      <span aria-hidden>{on ? '☑' : '☐'}</span><span>{label}</span>
    </button>
  )
}

export function Checklist({ kind, log, onToggle }: { kind: 'causes' | 'postRosc'; log: Ev[]; onToggle: (key: string, on: boolean) => void }) {
  if (kind === 'causes') {
    return (
      <>
        {(['H', 'T'] as const).map(letter => (
          <section key={letter} className="space-y-1">
            <h3 className="font-bold">{letter}’s</h3>
            {REVERSIBLE_CAUSES.value[letter].map(c => <CheckItem key={c} id={c} label={c} log={log} onToggle={onToggle} />)}
          </section>
        ))}
      </>
    )
  }
  return (
    <section className="space-y-1">
      <h3 className="font-bold">Post-arrest care</h3>
      {POST_ROSC.map(r => <CheckItem key={r.value} id={r.value} label={r.value} log={log} onToggle={onToggle} />)}
      <p className="pt-2 text-sm text-zinc-400">Signs of ROSC: {ROSC_SIGNS.map(r => r.value).join('; ')}.</p>
    </section>
  )
}

// Presentation only: [column, row] of each box. Branching text comes from the config.
const POSITION: Record<string, [number, number]> = {
  1: [0, 0], 3: [0, 1], 4: [0, 2], 5: [0, 3], 6: [0, 4], 7: [0, 5], 8: [0, 6],
  9: [1, 1], 10: [1, 2], 11: [1, 3], 12: [1, 4], POST_ROSC: [1, 6],
}

export function AlgorithmChart({ current }: { current: config.BoxId | null }) {
  return (
    <svg viewBox="0 0 360 678" className="w-full" role="img"
      aria-label={current === null ? 'Adult cardiac arrest algorithm' : `Algorithm, current step ${current}: ${ALGORITHM[current].prompt}`}>
      <text x="4" y="12" fontSize="11" fill="#a1a1aa">Left: shockable path · Right: non-shockable · ROSC at any check</text>
      {Object.entries(ALGORITHM).map(([id, box]) => {
        const [col, row] = POSITION[id]
        const x = 3 + col * 180, y = 20 + row * 94, now = String(current) === id
        const to = box.onRhythm
          ? `shockable→${box.onRhythm.shockable}  else→${box.onRhythm.nonShockable}`
          : box.next ? `then → ${box.next}` : ''
        return (
          <g key={id}>
            <rect x={x} y={y} width="174" height="88" rx="8" fill={now ? '#facc15' : '#18181b'} stroke={now ? '#ffffff' : '#52525b'} strokeWidth={now ? 4 : 1} />
            <g fill={now ? '#09090b' : '#fafafa'} fontSize="14" fontWeight="700">
              <text x={x + 8} y={y + 16} fontSize="12">{now ? '▶ NOW · ' : ''}{id === 'POST_ROSC' ? '' : id}</text>
              {box.chart.map((line, i) => <text key={line} x={x + 8} y={y + 33 + i * 16}>{line}</text>)}
              <text x={x + 8} y={y + 82} fontSize="11" fontWeight="400">{to}</text>
            </g>
          </g>
        )
      })}
    </svg>
  )
}

/** Every config rule that was not read in an AHA-hosted file. */
function unverifiedRules() {
  const out: { path: string; status: string; value: string }[] = []
  const walk = (o: unknown, path: string) => {
    if (!o || typeof o !== 'object') return
    const r = o as { status?: string; source?: string; value?: unknown }
    if (r.status && r.source) {
      // Once the physician has attested to the sources, only values with no printed source remain listed.
      const sourceConfirmed = GUIDELINE.reviewedOn && (r.status === 'mirror' || r.status === 'snippet')
      if (r.status !== 'official' && !sourceConfirmed) out.push({ path, status: r.status, value: typeof r.value === 'string' ? r.value : JSON.stringify(r.value) })
      return
    }
    for (const [k, v] of Object.entries(o)) walk(v, path ? `${path}.${k}` : k)
  }
  walk({ ...config }, '')
  return out
}

export function SettingsSheet({ bpm, onBpm, onClose }: { bpm: number; onBpm: (n: number) => void; onClose: () => void }) {
  return (
    <Sheet title="Settings and sources" onClose={onClose}>
      <p className="rounded-xl bg-zinc-900 p-3 text-sm">{DISCLAIMER}</p>
      <p>Guideline: <b>{GUIDELINE.version}</b><br />Sources retrieved: {GUIDELINE.sourcesRetrieved}<br />
        Last clinically verified: <b>{GUIDELINE.reviewedOn ? `${GUIDELINE.reviewedOn} by ${GUIDELINE.reviewedBy}` : 'Not clinically reviewed'}</b></p>
      <label className="block">Metronome: <b>{bpm}/min</b>
        <input type="range" className="h-12 w-full" min={CPR.rateMin.value} max={CPR.rateMax.value} value={bpm} onChange={e => onBpm(Number(e.target.value))} />
      </label>
      <p className="text-sm text-zinc-400">Sound follows the phone’s volume and silent settings. iPhone browsers do not vibrate.</p>
      <h3 className="font-bold">Local choices and app defaults (no printed source)</h3>
      <ul className="space-y-1 text-sm">
        {unverifiedRules().map(r => (
          <li key={r.path} className="rounded-lg bg-zinc-900 p-2"><b className="uppercase text-amber-300">⚠ {r.status === 'institutional' ? 'local protocol' : r.status === 'unverified' ? 'unverified' : `unverified (${r.status})`}</b> {r.path}: {r.value}</li>
        ))}
      </ul>
      <h3 className="font-bold">Sources</h3>
      <ul className="space-y-1 text-sm">
        {Object.values(SOURCES).filter(s => s.url).map(s => (
          <li key={s.url}><a className="inline-block min-h-12 py-2 text-sky-300 underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>
        ))}
      </ul>
    </Sheet>
  )
}
