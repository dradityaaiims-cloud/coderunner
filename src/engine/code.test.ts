import { describe, expect, it } from 'vitest'
import { add, ccf, derive, editTime, parseSaved, remove, status, undo, warnings, type Draft, type Ev } from './code'

const T0 = 1_000_000_000
const at = (sec: number) => T0 + sec * 1000
/** Build a log from [seconds, event] pairs, starting the code at 0. */
const code = (...steps: [number, Draft][]) =>
  steps.reduce<Ev[]>((log, [s, d]) => add(log, d, at(s)), add([], { type: 'start' }, T0))

const vf: Draft = { type: 'rhythm', rhythm: 'VF_PVT' }
const pea: Draft = { type: 'rhythm', rhythm: 'PEA' }
const asys: Draft = { type: 'rhythm', rhythm: 'ASYSTOLE' }
const rosc: Draft = { type: 'rhythm', rhythm: 'ROSC' }
const shock: Draft = { type: 'shock', joules: 200 }
const pause: Draft = { type: 'pause' }
const resume: Draft = { type: 'resume' }
const epi: Draft = { type: 'drug', drug: 'epinephrine', dose: '1 mg' }
const amio: Draft = { type: 'drug', drug: 'amiodarone', dose: '300 mg' }
const lido: Draft = { type: 'drug', drug: 'lidocaine', dose: '100 mg' }

/** VF found at `s`, shocked, CPR resumed. */
const vfCycle = (s: number): [number, Draft][] => [[s, vf], [s + 3, shock], [s + 5, resume]]

describe('algorithm state machine', () => {
  it('is idle with no events', () => {
    expect(derive([]).status).toBe('idle')
  })

  it('starts in box 1 with compressions running', () => {
    expect(derive(code())).toMatchObject({ status: 'arrest', box: 1, compressing: true })
  })

  it('walks the straight VF path 3→4→5→6→7→8→5', () => {
    const boxes: unknown[] = []
    let log = code()
    for (const s of [10, 130, 250, 370]) {
      for (const [t, d] of vfCycle(s)) {
        log = add(log, d, at(t))
        boxes.push(derive(log).box)
      }
    }
    expect(boxes).toEqual([3, 4, 4, 5, 6, 6, 7, 8, 8, 5, 6, 6])
  })

  it('non-shockable: 9 → epinephrine → 10 → 11 → 12 → 10 on resume', () => {
    let log = code([5, asys])
    expect(derive(log).box).toBe(9)
    log = add(log, epi, at(20))
    expect(derive(log).box).toBe(10)
    log = add(add(add(log, resume, at(21)), pea, at(140)), resume, at(145))
    expect(derive(log).box).toBe(11)
    log = add(log, pea, at(265))
    expect(derive(log).box).toBe(12)
    expect(derive(add(log, resume, at(270))).box).toBe(10)
  })

  it('resuming from a shock box without a logged shock moves on and counts no shock', () => {
    const s = derive(code([10, vf], [15, resume]))
    expect(s).toMatchObject({ box: 4, shocks: 0 })
  })

  it('correcting the rhythm during the same pause replaces the earlier choice', () => {
    expect(derive(code([10, vf], [12, pea])).box).toBe(9)
    expect(derive(code([10, pea], [12, vf])).box).toBe(3)
  })

  it('a check after a shock counts as new even if resume was never tapped', () => {
    expect(derive(code([10, vf], [12, shock], [130, vf])).box).toBe(5)
  })

  it('PEA turning to VF reaches the antiarrhythmic box after the 2nd shock', () => {
    const log = code([5, pea], [10, epi], [11, resume], ...vfCycle(130), [250, vf], [253, shock])
    expect(derive(log)).toMatchObject({ box: 8, shocks: 2 })
  })

  it('ROSC stops the arrest; re-arrest restarts at box 1 and keeps counts', () => {
    let log = code(...vfCycle(10), [60, epi], [130, rosc])
    expect(derive(log)).toMatchObject({ status: 'rosc', box: 'POST_ROSC', compressing: false, roscT: at(130) })
    log = add(log, { type: 'rearrest' }, at(300))
    expect(derive(log)).toMatchObject({ status: 'arrest', box: 1, compressing: true, shocks: 1, epiCount: 1, cycleStart: at(300) })
    expect(derive(add(log, vf, at(310))).box).toBe(3)
  })

  it('ignores a rhythm choice after ROSC until re-arrest is logged', () => {
    expect(derive(code([10, rosc], [20, vf])).status).toBe('rosc')
  })

  it('termination ends the code', () => {
    expect(derive(code([5, asys], [900, { type: 'terminate' }]))).toMatchObject({ status: 'ended', endT: at(900), compressing: false })
  })
})

describe('timers', () => {
  it('counts down the 2-minute cycle: ok, then soon at 15 s, then due', () => {
    const log = code()
    expect(status(log, at(60)).cycle).toMatchObject({ remainingMs: 60_000, level: 'ok' })
    expect(status(log, at(105)).cycle.level).toBe('soon')
    expect(status(log, at(120)).cycle.level).toBe('due')
  })

  it('restarts the cycle on resume after a rhythm check', () => {
    const log = code([120, vf], [125, resume])
    expect(status(log, at(185)).cycle.remainingMs).toBe(60_000)
  })

  it('keeps the cycle running through a pause with no rhythm check', () => {
    const log = code([50, pause], [60, resume])
    expect(status(log, at(90)).cycle.remainingMs).toBe(30_000)
  })

  it('flags a pause longer than 10 s', () => {
    const log = code([50, pause])
    expect(status(log, at(58)).pause).toMatchObject({ ms: 8000, long: false })
    expect(status(log, at(61)).pause?.long).toBe(true)
  })

  it('does not call epinephrine due before the 2nd shock on the VF path', () => {
    expect(status(code(...vfCycle(10)), at(60)).epi.level).toBe('wait')
  })

  it('calls epinephrine due in box 6', () => {
    expect(status(code(...vfCycle(10), ...vfCycle(130)), at(140)).epi.level).toBe('due')
  })

  it('calls epinephrine due immediately in asystole, and keeps it due after PEA→VF', () => {
    expect(status(code([5, asys]), at(6)).epi.level).toBe('due')
    expect(status(code([5, pea], [6, resume], [125, vf]), at(126)).epi.level).toBe('due')
  })

  it('epinephrine: ok until 3:00, due until 5:00, then overdue', () => {
    const log = code([5, asys], [10, epi])
    expect(status(log, at(189)).epi).toMatchObject({ level: 'ok', sinceMs: 179_000 })
    expect(status(log, at(190)).epi.level).toBe('due')
    expect(status(log, at(310)).epi.level).toBe('overdue')
  })

  it('freezes the elapsed clock when the code is terminated', () => {
    expect(status(code([600, { type: 'terminate' }]), at(999)).elapsedMs).toBe(600_000)
  })
})

describe('epinephrine timer after the code stops', () => {
  const since = (log: Ev[], s: number) => status(log, at(s)).epi.sinceMs

  it('freezes at termination', () => {
    expect(since(code([5, asys], [10, epi], [100, { type: 'terminate' }]), 900)).toBe(90_000)
  })

  it('freezes at ROSC, and still does if the code is then closed', () => {
    expect(since(code([10, epi], [70, rosc]), 900)).toBe(60_000)
    expect(since(code([10, epi], [70, rosc], [500, { type: 'terminate' }]), 900)).toBe(60_000)
  })

  it('runs again from the last dose after re-arrest', () => {
    expect(since(code([10, epi], [70, rosc], [200, { type: 'rearrest' }]), 250)).toBe(240_000)
  })

  it('never goes negative for a dose logged after the stop', () => {
    expect(since(code([100, { type: 'terminate' }], [120, epi]), 900)).toBe(0)
  })
})

describe('prompts', () => {
  const main = (log: Ev[], s: number) => status(log, at(s)).prompt
  const extra = (log: Ev[], s: number) => status(log, at(s)).alerts.join(' | ')

  it('asks for a rhythm check when the cycle is up', () => {
    expect(main(code(), 121)).toMatch(/rhythm check/i)
  })

  it('says shock now with the protocol energy', () => {
    expect(main(code([10, vf]), 11)).toMatch(/shock.*200 J/i)
  })

  it('says resume CPR after the shock', () => {
    expect(main(code([10, vf], [12, shock]), 13)).toMatch(/resume CPR/i)
  })

  it('asks for the rhythm during a pause with none chosen', () => {
    expect(main(code([120, pause]), 121)).toMatch(/choose rhythm/i)
  })

  it('suggests the 1st antiarrhythmic dose in box 8, then drops it once logged', () => {
    const log = code(...vfCycle(10), ...vfCycle(130), ...vfCycle(250))
    expect(extra(log, 260)).toMatch(/amiodarone 300 mg.*lidocaine 1–1.5 mg\/kg.*1st/i)
    expect(extra(add(log, amio, at(262)), 263)).not.toMatch(/amiodarone/i)
  })

  it('suggests only the same agent for the 2nd dose at the next box 8', () => {
    const log = code(...vfCycle(10), ...vfCycle(130), ...vfCycle(250), [260, amio], ...vfCycle(370), ...vfCycle(490))
    expect(extra(log, 500)).toMatch(/amiodarone 150 mg.*2nd/i)
    expect(extra(log, 500)).not.toMatch(/lidocaine/i)
  })
})

describe('compression fraction', () => {
  it('is the share of arrest time with compressions', () => {
    expect(ccf(code([60, pause], [80, resume]), at(100))).toBeCloseTo(0.8)
  })

  it('counts an ongoing pause', () => {
    expect(ccf(code([60, pause]), at(120))).toBeCloseTo(0.5)
  })

  it('excludes post-ROSC time and the check that confirmed ROSC', () => {
    const log = code([60, pause], [80, resume], [100, pause], [110, rosc])
    expect(ccf(log, at(5000))).toBeCloseTo(0.8)
  })

  it('adds both arrest periods after re-arrest', () => {
    const log = code([100, rosc], [200, { type: 'rearrest' }], [250, pause])
    expect(ccf(log, at(300))).toBeCloseTo(0.75) // (100 + 50) / (100 + 100)
  })

  it('is null before any time has passed', () => {
    expect(ccf([], T0)).toBeNull()
  })
})

describe('guardrails', () => {
  it('warns when epinephrine is repeated before 3 minutes', () => {
    expect(warnings(code([10, epi]), epi, at(100))[0]).toMatch(/1:30 ago/)
    expect(warnings(code([10, epi]), epi, at(190))).toEqual([])
  })

  it('warns on a 2nd antiarrhythmic dose with no shock in between', () => {
    expect(warnings(code([10, amio]), amio, at(20)).join()).toMatch(/no shock/i)
  })

  it('warns on a 3rd dose and on mixing agents', () => {
    expect(warnings(code([10, amio], [20, amio]), amio, at(30)).join()).toMatch(/2 doses/)
    expect(warnings(code([10, amio]), lido, at(30)).join()).toMatch(/both/i)
  })

  it('warns on a shock when the last rhythm was not shockable', () => {
    expect(warnings(code([10, asys]), shock, at(11)).join()).toMatch(/not.*shockable/i)
  })
})

describe('late entries', () => {
  it('warns when logging a drug or shock after termination', () => {
    const log = code([10, { type: 'terminate' }])
    expect(warnings(log, epi, at(20)).join()).toMatch(/code has ended/i)
    expect(warnings(log, shock, at(20)).join()).toMatch(/code has ended/i)
  })

  it('counts a shock logged after CPR resumed without moving the algorithm', () => {
    expect(derive(code([10, vf], [12, resume], [20, shock]))).toMatchObject({ box: 4, shocks: 1 })
  })
})

describe('undo and edit', () => {
  it('undo removes the last logged entry and restores state', () => {
    const before = code([10, vf])
    const after = add(before, shock, at(12))
    expect(undo(after)).toEqual(before)
    expect(derive(undo(after)).box).toBe(3)
  })

  it('undo removes the newest entry even if an older one was edited to a later time', () => {
    const log = editTime(code([10, epi], [20, shock]), 2, at(30), at(60))
    expect(undo(log).map(e => e.type)).toEqual(['start', 'drug'])
  })

  it('editing a time re-orders the log and recalculates', () => {
    const log = editTime(code([10, epi], [200, epi]), 3, at(100), at(300))
    expect(status(log, at(300)).epi.sinceMs).toBe(200_000)
  })

  it('clamps edited times between code start and now', () => {
    const log = code([10, epi])
    expect(editTime(log, 2, T0 - 5000, at(60))[1].t).toBe(T0)
    expect(editTime(log, 2, at(999), at(60))[1].t).toBe(at(60))
  })

  it('keeps the start at or before every other entry', () => {
    expect(editTime(code([10, epi]), 1, at(50), at(60))[0]).toMatchObject({ type: 'start', t: at(10) })
  })

  it('removes any entry except the start', () => {
    const log = code([10, epi])
    expect(remove(log, 2)).toHaveLength(1)
    expect(remove(log, 1)).toHaveLength(2)
  })
})

describe('saved log', () => {
  it('round-trips a valid log', () => {
    const log = code([10, epi])
    expect(parseSaved(JSON.stringify(log))).toEqual(log)
  })

  it('rejects damaged data instead of crashing', () => {
    for (const bad of [null, '', 'x', '{}', '[1]', '[{"type":"drug","t":1,"id":1}]']) {
      expect(parseSaved(bad)).toEqual([])
    }
  })
})
