import { beforeEach, describe, expect, it, vi } from 'vitest'

const resume = vi.fn(async () => {})
let state = 'suspended'
const session = { type: 'auto' }

beforeEach(() => {
  vi.resetModules()
  resume.mockClear()
  session.type = 'auto'
  vi.stubGlobal('navigator', { audioSession: session })
  vi.stubGlobal('AudioContext', class { get state() { return state } resume = resume })
})

describe('unlocking sound on a phone', () => {
  it('asks iOS to play even with the silent switch on', async () => {
    const { unlockAudio } = await import('./device')
    unlockAudio()
    expect(session.type).toBe('playback')
  })

  it.each(['suspended', 'interrupted'])('resumes audio that is %s', async s => {
    state = s
    const { unlockAudio } = await import('./device')
    unlockAudio()
    expect(resume).toHaveBeenCalled()
  })

  it('does not throw where audio is unavailable', async () => {
    vi.stubGlobal('AudioContext', undefined)
    const { unlockAudio } = await import('./device')
    expect(() => unlockAudio()).not.toThrow()
  })
})
