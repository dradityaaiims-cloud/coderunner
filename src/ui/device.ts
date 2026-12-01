/** Browser device features. Every one is optional: failure must never stop the code runner. */
import { useEffect, useState } from 'react'

let audio: AudioContext | null = null

/** Must be called from a tap: iOS only unlocks audio inside a user gesture. */
export function unlockAudio() {
  try {
    audio ??= new AudioContext()
    if (audio.state !== 'running') void audio.resume()
  } catch { /* no audio on this device */ }
}

function tone(freq: number, at: number, length: number, gain: number) {
  if (!audio) return
  const osc = audio.createOscillator()
  const vol = audio.createGain()
  osc.frequency.value = freq
  vol.gain.setValueAtTime(gain, at)
  vol.gain.exponentialRampToValueAtTime(0.001, at + length)
  osc.connect(vol).connect(audio.destination)
  osc.start(at)
  osc.stop(at + length)
}

export function alarm(beeps: number) {
  navigator.vibrate?.(Array(beeps).fill([300, 150]).flat())
  if (!audio) return
  for (let i = 0; i < beeps; i++) tone(880, audio.currentTime + i * 0.35, 0.25, 0.6)
}

export function useMetronome(on: boolean, bpm: number) {
  useEffect(() => {
    if (!on || !audio) return
    let next = audio.currentTime + 0.05
    // Schedule slightly ahead so the beat does not drift with timer jitter.
    const id = setInterval(() => {
      if (!audio) return
      if (next < audio.currentTime) next = audio.currentTime
      while (next < audio.currentTime + 0.2) {
        tone(1600, next, 0.05, 0.35)
        next += 60 / bpm
      }
    }, 50)
    return () => clearInterval(id)
  }, [on, bpm])
}

/** Keeps the screen on. Returns false while the lock is not held. */
export function useWakeLock(wanted: boolean) {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!wanted) return
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (cancelled) return void next.release()
        lock = next
        setHeld(true)
        next.addEventListener('release', () => setHeld(false))
      } catch { setHeld(false) }
    }
    void acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', acquire)
      void lock?.release()
      setHeld(false)
    }
  }, [wanted])
  return held
}
