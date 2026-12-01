/**
 * Event-sourced code record: the log is the only state, everything else is derived from it,
 * so undo, time edits and deletions need no special handling. Clinical values come from config.
 */
import {
  ALGORITHM, AMIODARONE, ANTIARRHYTHMIC, CPR, EPI_BOXES, EPINEPHRINE, LATE_SHOCKABLE_BOX, LIDOCAINE, SHOCK, SHOCKABLE, TIMING,
  type BoxId, type Rhythm,
} from '../config/acls'

export type Draft =
  | { type: 'start' | 'pause' | 'resume' | 'rearrest' | 'terminate' }
  | { type: 'rhythm'; rhythm: Rhythm }
  | { type: 'shock'; joules: number }
  /** drug: 'epinephrine' | 'amiodarone' | 'lidocaine' | an OTHER_MEDS id | free text */
  | { type: 'drug'; drug: string; dose: string }
  | { type: 'access'; route: 'IV' | 'IO' }
  | { type: 'airway'; kind: string }
  | { type: 'pulse'; present: boolean }
  | { type: 'check'; key: string; on: boolean }

/** id is the order of entry (for undo); t is the editable clock time in epoch ms.
 *  added / edited keep the record honest about entries made or changed afterwards. */
export type Ev = Draft & { id: number; t: number; added?: boolean; edited?: boolean }

const byTime = (a: Ev, b: Ev) => a.t - b.t || a.id - b.id

export const add = (log: Ev[], draft: Draft, t: number, added = false): Ev[] =>
  [...log, { ...draft, id: Math.max(0, ...log.map(e => e.id)) + 1, t, ...(added && { added }) }].sort(byTime)

/** Change what an entry says (dose, energy, rhythm…), never its type, order or time. */
export const editEntry = (log: Ev[], id: number, patch: Record<string, string | number>): Ev[] =>
  log.map(e => e.id === id ? { ...e, ...patch, type: e.type, id: e.id, t: e.t, edited: true } as Ev : e)

export const undo = (log: Ev[]): Ev[] => {
  const last = Math.max(...log.map(e => e.id))
  return log.filter(e => e.id !== last)
}

export const remove = (log: Ev[], id: number): Ev[] => log.filter(e => e.id !== id || e.type === 'start')

export function editTime(log: Ev[], id: number, t: number, now: number): Ev[] {
  const target = log.find(e => e.id === id)
  if (!target) return log
  const others = log.filter(e => e.id !== id)
  const start = log.find(e => e.type === 'start')
  const clamped = target.type === 'start'
    ? Math.min(t, now, ...others.map(e => e.t))
    : Math.min(Math.max(t, start?.t ?? t), now)
  return [...others, { ...target, t: clamped, edited: true }].sort(byTime)
}

export function derive(log: Ev[]) {
  const s = {
    status: 'idle' as 'idle' | 'arrest' | 'rosc' | 'ended',
    box: 1 as BoxId,
    compressing: false,
    startT: 0, endT: null as number | null, roscT: null as number | null,
    pauseStart: null as number | null,
    cycleStart: 0,
    lastRhythm: null as Rhythm | null,
    shocks: 0, epiCount: 0, lastEpiT: null as number | null, epiIndicated: false,
    amio: 0, lido: 0, shockSinceAntiarrhythmic: true, antiarrhythmicSinceBox8: false,
    /** Completed arrest time and hands-off time, for compression fraction. */
    arrestMs: 0, pausedMs: 0, segmentStart: null as number | null,
  }
  let checkBox: BoxId = 1 // box the current rhythm check started from
  let checked = false // a rhythm or shock was recorded in the current pause

  const go = (box: BoxId) => {
    const aaBox = ANTIARRHYTHMIC.firstDoseBox.value
    if (box === aaBox && s.box !== aaBox) s.antiarrhythmicSinceBox8 = false
    s.box = box
    if (EPI_BOXES.includes(box)) s.epiIndicated = true
  }
  const startPause = (t: number) => {
    s.compressing = false
    s.pauseStart = t
    checkBox = s.box
    checked = false
  }
  // The pause that ends in ROSC or termination is not counted as arrest time.
  const closeSegment = (t: number) => {
    if (s.segmentStart !== null) s.arrestMs += (s.pauseStart ?? t) - s.segmentStart
    s.segmentStart = null
    s.pauseStart = null
    s.compressing = false
  }
  const startArrest = (t: number) => {
    s.status = 'arrest'
    s.compressing = true
    s.cycleStart = s.segmentStart = t
    s.roscT = s.pauseStart = s.lastRhythm = null
    s.box = checkBox = 1
  }

  for (const e of log) {
    if (e.type === 'start') { s.startT = e.t; startArrest(e.t) }
    else if (e.type === 'drug') {
      if (e.drug === 'epinephrine') {
        s.epiCount++
        s.lastEpiT = e.t
        if (s.status === 'arrest' && ALGORITHM[s.box].kind === 'epiAsap') go(ALGORITHM[s.box].next!)
      } else if (e.drug === 'amiodarone' || e.drug === 'lidocaine') {
        if (e.drug === 'amiodarone') s.amio++
        else s.lido++
        s.shockSinceAntiarrhythmic = false
        s.antiarrhythmicSinceBox8 = true
      }
    }
    else if (e.type === 'shock') {
      s.shocks++
      s.shockSinceAntiarrhythmic = true
      if (s.status === 'arrest' && ALGORITHM[s.box].kind === 'shock') {
        go(ALGORITHM[s.box].next!)
        checkBox = s.box // a later rhythm choice is a new check
      }
      checked = true
    }
    else if (e.type === 'rearrest') { if (s.status === 'rosc') startArrest(e.t) }
    else if (e.type === 'terminate') {
      if (s.status === 'idle') continue
      closeSegment(e.t)
      s.status = 'ended'
      s.endT = e.t
    }
    else if (s.status !== 'arrest') continue
    else if (e.type === 'pause') { if (s.compressing) startPause(e.t) }
    else if (e.type === 'resume') {
      if (s.compressing) continue
      s.pausedMs += e.t - s.pauseStart!
      s.pauseStart = null
      s.compressing = true
      if (checked) s.cycleStart = e.t
      const box = ALGORITHM[s.box]
      if (box.kind === 'shock' || box.kind === 'epiAsap' || box.kind === 'decide') go(box.next!)
    }
    else if (e.type === 'rhythm') {
      // Written in afterwards: documentation only, so it must not stop compressions. ROSC still counts.
      if (e.added && e.rhythm !== 'ROSC') continue
      if (s.compressing) startPause(e.t)
      s.lastRhythm = e.rhythm
      checked = true
      if (e.rhythm === 'ROSC') {
        closeSegment(e.t)
        s.status = 'rosc'
        s.roscT = e.t
        s.box = 'POST_ROSC'
        continue
      }
      const shockable = SHOCKABLE.includes(e.rhythm)
      // Boxes with no printed branch (shock, epinephrine, 12) use the late shockable box.
      const table = ALGORITHM[checkBox].onRhythm
      go(table ? (shockable ? table.shockable : table.nonShockable) : shockable ? LATE_SHOCKABLE_BOX : checkBox)
    }
  }
  return s
}

export type CodeState = ReturnType<typeof derive>

export function ccf(log: Ev[], now: number): number | null {
  const s = derive(log)
  const open = s.segmentStart === null ? 0 : now - s.segmentStart
  const total = s.arrestMs + open
  if (total <= 0) return null
  // A pause that closed with ROSC/termination was never added to pausedMs.
  const paused = s.pausedMs + (s.pauseStart === null ? 0 : now - s.pauseStart)
  return (total - paused) / total
}

export const mmss = (ms: number) => {
  const sec = Math.floor(Math.max(0, ms) / 1000)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

export const protocolJoules = (shocksSoFar: number) =>
  SHOCK.protocolJ.value[Math.min(shocksSoFar, SHOCK.protocolJ.value.length - 1)]

function antiarrhythmicAlert(s: CodeState): string | null {
  const given = s.amio + s.lido
  if (s.box !== ANTIARRHYTHMIC.firstDoseBox.value || s.antiarrhythmicSinceBox8 || given >= ANTIARRHYTHMIC.maxDoses.value) return null
  const dose = given === 0 ? 0 : 1
  const lidoRange = LIDOCAINE.doseMgPerKg.value[dose]
  const options = [
    ...(s.lido === 0 ? [`amiodarone ${AMIODARONE.doseMg.value[dose]} mg`] : []),
    ...(s.amio === 0 ? [`lidocaine ${lidoRange.low}–${lidoRange.high} mg/kg`] : []),
  ]
  return options.length ? `Consider ${options.join(' or ')} (${dose === 0 ? '1st' : '2nd'} dose)` : null
}

export function status(log: Ev[], now: number) {
  const s = derive(log)
  const until = s.endT ?? now
  const elapsedMs = s.status === 'idle' ? 0 : until - s.startT

  const remainingMs = CPR.cycleSec.value * 1000 - (now - s.cycleStart)
  const cycle = {
    remainingMs: s.status === 'arrest' ? remainingMs : null,
    level: s.status !== 'arrest' ? 'off' : remainingMs <= 0 ? 'due'
      : remainingMs <= TIMING.cycleAmberRemainingSec.value * 1000 ? 'soon' : 'ok',
  }

  // Stops with the code: at ROSC or termination, and runs again after re-arrest.
  const sinceMs = s.lastEpiT === null ? null : Math.max(0, (s.roscT ?? s.endT ?? now) - s.lastEpiT)
  const epiLevel: 'off' | 'wait' | 'ok' | 'due' | 'overdue' =
    s.status !== 'arrest' ? 'off'
    : sinceMs === null ? (s.epiIndicated ? 'due' : 'wait')
    : sinceMs >= TIMING.epiRedSec.value * 1000 ? 'overdue'
    : sinceMs >= TIMING.epiAmberSec.value * 1000 ? 'due' : 'ok'

  const pause = s.status === 'arrest' && s.pauseStart !== null
    ? { ms: now - s.pauseStart, long: now - s.pauseStart > CPR.pulseCheckMaxSec.value * 1000 }
    : null

  const box = ALGORITHM[s.box]
  // A check is "answered" once a rhythm was chosen at or after the pause began.
  const answered = pause !== null && log.some(e => e.type === 'rhythm' && !e.added && e.t >= s.pauseStart!)
  let prompt: string
  if (s.status === 'idle') prompt = 'Start code'
  else if (s.status === 'ended') prompt = 'Code ended'
  else if (s.status === 'rosc') prompt = box.prompt
  else if (pause) {
    if (!answered) prompt = 'Pulse / rhythm check · choose rhythm'
    else if (box.kind === 'shock') prompt = `Shock now · ${protocolJoules(s.shocks)} J`
    else if (box.kind === 'decide') prompt = `Resume CPR · ${box.prompt}`
    else prompt = 'Resume CPR now'
  } else prompt = cycle.level === 'due' ? 'Rhythm check due' : box.prompt

  const alerts: string[] = []
  if (s.status === 'arrest') {
    if (epiLevel === 'due' || epiLevel === 'overdue') {
      alerts.push(`Epinephrine ${EPINEPHRINE.doseMg.value} mg ${sinceMs === null ? 'due now' : epiLevel}`)
    }
    const aa = antiarrhythmicAlert(s)
    if (aa) alerts.push(aa)
  }

  return { state: s, elapsedMs, cycle, epi: { sinceMs, level: epiLevel }, pause, prompt, alerts }
}

/** Reasons to double-check an entry about to be logged. They never block it. */
export function warnings(log: Ev[], draft: Draft, now: number): string[] {
  const s = derive(log)
  const out: string[] = []
  if (s.status === 'ended' && (draft.type === 'shock' || draft.type === 'drug')) {
    out.push('Code has ended: log it, then correct its time in the Log')
  }
  if (draft.type === 'shock' && s.lastRhythm !== null && !SHOCKABLE.includes(s.lastRhythm)) {
    out.push('Last recorded rhythm is not shockable')
  }
  if (draft.type !== 'drug') return out
  if (draft.drug === 'epinephrine' && s.lastEpiT !== null && now - s.lastEpiT < TIMING.epiTooSoonSec.value * 1000) {
    out.push(`Epinephrine given ${mmss(now - s.lastEpiT)} ago (minimum ${mmss(TIMING.epiTooSoonSec.value * 1000)})`)
  }
  if (draft.drug === 'amiodarone' || draft.drug === 'lidocaine') {
    const [same, other] = draft.drug === 'amiodarone' ? [s.amio, s.lido] : [s.lido, s.amio]
    if (same >= ANTIARRHYTHMIC.maxDoses.value) out.push(`Already ${same} doses of ${draft.drug}; algorithm lists ${ANTIARRHYTHMIC.maxDoses.value}`)
    if (other > 0) out.push('Both amiodarone and lidocaine would be recorded')
    if (!s.shockSinceAntiarrhythmic) out.push('Antiarrhythmic repeated with no shock since the last dose')
  }
  return out
}

const NUMERIC: Record<string, string> = { shock: 'joules' }
const TEXT: Record<string, string[]> = { rhythm: ['rhythm'], drug: ['drug', 'dose'], access: ['route'], airway: ['kind'], check: ['key'] }
const BOOL: Record<string, string> = { pulse: 'present', check: 'on' }
const PLAIN = ['start', 'pause', 'resume', 'rearrest', 'terminate']

/** Validate a stored log; damaged data yields an empty log rather than a crash. */
export function parseSaved(json: string | null): Ev[] {
  try {
    const data: unknown = JSON.parse(json ?? '')
    if (!Array.isArray(data)) return []
    const valid = data.every((e: Record<string, unknown>) =>
      e && Number.isFinite(e.id) && Number.isFinite(e.t) && typeof e.type === 'string'
      && (PLAIN.includes(e.type) || e.type in NUMERIC || e.type in TEXT || e.type in BOOL)
      && (!(e.type in NUMERIC) || Number.isFinite(e[NUMERIC[e.type]]))
      && (TEXT[e.type] ?? []).every(k => typeof e[k] === 'string')
      && (!(e.type in BOOL) || typeof e[BOOL[e.type]] === 'boolean')
      && (e.type !== 'rhythm' || ['VF_PVT', 'PEA', 'ASYSTOLE', 'ROSC'].includes(e.rhythm as string)))
    return valid ? (data as Ev[]).sort(byTime) : []
  } catch {
    return []
  }
}
