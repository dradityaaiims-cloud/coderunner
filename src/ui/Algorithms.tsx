import { useEffect, useState, type ReactNode } from 'react'
import type { BoxId } from '../config/acls'
import { ALGORITHM_GROUPS, ALGORITHMS_URL, REFERENCE_ALGORITHMS, type ReferenceAlgorithm } from '../config/algorithms'
import { deleteImage, loadImage, saveImage } from './images'
import { AlgorithmChart, Sheet } from './Sheets'

/** The user's own copy of the official chart, stored on this device. Tap the picture to zoom. */
function MyChart({ algorithm }: { algorithm: ReferenceAlgorithm }) {
  const [url, setUrl] = useState<string | null>(null)
  const [zoom, setZoom] = useState(false)
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    let made: string | null = null
    let gone = false
    loadImage(algorithm.id)
      .then(blob => { if (!gone) setUrl(blob ? (made = URL.createObjectURL(blob)) : null) })
      .catch(() => setError('Pictures cannot be read on this device.'))
    return () => { gone = true; if (made) URL.revokeObjectURL(made) }
  }, [algorithm.id, version])

  const change = (work: Promise<void>) => work
    .then(() => { setError(''); setVersion(v => v + 1) })
    .catch(() => setError('The picture could not be saved. Storage may be full or private browsing is on.'))

  const picker = (
    <label className="btn flex cursor-pointer items-center justify-center text-center focus-within:ring-2 focus-within:ring-sky-400">
      {url ? 'Replace picture' : '+ Add my copy of this chart'}
      <input type="file" accept="image/*" className="sr-only" onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file?.type.startsWith('image/')) void change(saveImage(algorithm.id, file))
      }} />
    </label>
  )

  return (
    <section className="space-y-2 rounded-xl border border-zinc-700 p-2">
      {error && <p role="alert" className="rounded-lg bg-red-700 p-2 font-bold">‼ {error}</p>}
      {url ? (
        <>
          <div className="overflow-auto rounded-lg bg-white">
            <button className="block w-full" aria-pressed={zoom} aria-label={zoom ? 'Zoom out' : 'Zoom in'} onClick={() => setZoom(!zoom)}>
              <img src={url} alt={`Your saved copy: ${algorithm.chart}`} className={zoom ? 'w-[250%] max-w-none' : 'w-full'} />
            </button>
          </div>
          <p className="text-sm text-zinc-400">Tap the chart to zoom {zoom ? 'out' : 'in'}.</p>
          <div className="grid grid-cols-2 gap-2">{picker}<button className="btn text-red-300" onClick={() => void change(deleteImage(algorithm.id))}>Remove picture</button></div>
        </>
      ) : (
        <>
          {picker}
          <p className="text-sm text-zinc-400">Pick “{algorithm.chart}” from your photos. It stays on this device and is never uploaded. Do not add pictures with patient information.</p>
        </>
      )}
    </section>
  )
}

function Detail({ algorithm }: { algorithm: ReferenceAlgorithm }) {
  return (
    <>
      <p className="text-zinc-300">{algorithm.when}</p>
      {algorithm.caution && <p className="rounded-xl border-2 border-amber-400 bg-amber-950 p-2 text-lg font-bold">▲ {algorithm.caution}</p>}
      <MyChart key={algorithm.id} algorithm={algorithm} />
      {algorithm.sections.map(s => (
        <section key={s.heading} className="rounded-xl bg-zinc-900 p-3">
          <h3 className="text-lg font-bold text-sky-300">{s.heading}</h3>
          <ul className="list-disc space-y-1 pl-5 text-lg leading-snug">{s.items.map(i => <li key={i}>{i}</li>)}</ul>
        </section>
      ))}
      <p className="text-sm text-zinc-400">CodeRunner’s own summary of “{algorithm.chart}” (2025 AHA). Not AHA material; not clinically reviewed.{' '}
        <a className="inline-block min-h-12 py-2 text-sky-300 underline" href={ALGORITHMS_URL} target="_blank" rel="noreferrer">Official AHA algorithms (online)</a></p>
    </>
  )
}

type Tab = 'now' | ReferenceAlgorithm['group']

export function AlgorithmsSheet({ current, banner, onClose }: { current: BoxId | null; banner?: ReactNode; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>(current === null ? 'arrest' : 'now')
  const [openId, setOpenId] = useState<string | null>(null)
  const open = REFERENCE_ALGORITHMS.find(a => a.id === openId)
  const tabs: { id: Tab; label: string }[] = [...(current === null ? [] : [{ id: 'now' as const, label: '▶ Now' }]), ...ALGORITHM_GROUPS]
  const show = (next: Tab) => { setTab(next); setOpenId(null) }

  return (
    <Sheet title={open ? open.title : 'Algorithms'} banner={banner} onClose={onClose}
      action={
        <>
          {open && <button className="btn w-full" onClick={() => setOpenId(null)}>← Back to list</button>}
          {/* Tabs sit at the bottom, in thumb reach. */}
          <div className="flex gap-1" role="tablist" aria-label="Algorithm groups">
            {tabs.map(t => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} className={`btn flex-1 px-1 text-sm ${tab === t.id ? 'bg-sky-700 underline underline-offset-4' : ''}`} onClick={() => show(t.id)}>{t.label}</button>
            ))}
          </div>
        </>
      }>
      {/* A new key resets the scroll position when the view changes. */}
      <div key={openId ?? tab} ref={el => el?.parentElement?.scrollTo(0, 0)} className="space-y-3">
        {open ? <Detail algorithm={open} />
          : tab === 'now' ? <AlgorithmChart current={current} />
          : REFERENCE_ALGORITHMS.filter(a => a.group === tab).map(a => (
            <button key={a.id} className="btn flex w-full flex-col items-start gap-1 text-left" onClick={() => setOpenId(a.id)}>
              <span className="text-lg">{a.title}</span>
              <span className="text-sm font-normal text-zinc-400">{a.when}</span>
              {a.caution?.startsWith('Out-of-hospital') && <span className="text-sm text-amber-300">▲ Out-of-hospital only</span>}
            </button>
          ))}
      </div>
    </Sheet>
  )
}
