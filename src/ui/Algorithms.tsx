import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { BoxId } from '../config/acls'
import { ALGORITHM_GROUPS, ALGORITHMS_URL, matchChart, REFERENCE_ALGORITHMS, type ReferenceAlgorithm } from '../config/algorithms'
import { deleteImage, loadImage, saveImage } from './images'
import { pill, PillButton, SidebarTabs } from './components'
import { ArrestFlowchart, Flowchart } from './Flowchart'
import { Sheet } from './Sheets'
import { Icon } from './icons'

// Charts in private-charts/ are built into local copies only: the folder is git-ignored, so the public build has none.
const BUILT_IN = new Map(Object.entries(import.meta.glob<string>('../../private-charts/*.{jpg,jpeg,png}', { eager: true, query: '?url', import: 'default' }))
  .flatMap(([path, url]) => {
    const match = matchChart(path.split('/').at(-1)!)
    return match ? [[match.id, url] as const] : []
  }))

/** The chart picture: the user's own copy from this device, else the built-in one. Tap to zoom. */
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

  const shown = url ?? BUILT_IN.get(algorithm.id)

  const picker = (
    <label className={`${pill()} flex cursor-pointer items-center justify-center text-center focus-within:ring-2 focus-within:ring-link`}>
      {shown ? 'Replace picture' : '+ Add picture of this chart'}
      <input type="file" accept="image/*" className="sr-only" onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file?.type.startsWith('image/')) void change(saveImage(algorithm.id, file))
      }} />
    </label>
  )

  return (
    <section className="space-y-3">
      {error && <p role="alert" className="rounded-xl bg-error p-3 font-bold text-on-error">‼ {error}</p>}
      {shown ? (
        <>
          <div className="overflow-auto rounded-2xl border border-outline-variant bg-surface-lowest">
            <button className="block w-full" aria-pressed={zoom} aria-label={zoom ? 'Zoom out' : 'Zoom in'} onClick={() => setZoom(!zoom)}>
              <img src={shown} alt={algorithm.chart} className={zoom ? 'w-[250%] max-w-none' : 'w-full'} />
            </button>
          </div>
          <div className="grid auto-cols-fr grid-flow-col gap-2">{picker}{url && <PillButton tone="danger" onClick={() => void change(deleteImage(algorithm.id))}>Remove picture</PillButton>}</div>
        </>
      ) : (
        <>
          {picker}
          <p className="text-center text-sm text-on-surface-variant">Stays on this device. No patient information.</p>
        </>
      )}
    </section>
  )
}

function AhaLink({ href, children }: { href: string; children: ReactNode }) {
  return <a className="state flex min-h-12 items-center gap-3 rounded-full border border-outline-variant bg-surface-lowest px-5 text-sm font-medium text-link" href={href} target="_blank" rel="noreferrer"><span className="flex-1">{children}</span><Icon name="external" className="size-5" /></a>
}

const HospitalWarning = () => <p className="rounded-xl bg-warning-container p-3 font-medium text-on-warning-container">▲ Out-of-hospital only</p>

/** Adds many pictures at once; each file must be named after its chart. */
function AddAll() {
  const [message, setMessage] = useState('')
  const add = async (files: File[]) => {
    const missed: string[] = []
    let saved = 0
    for (const file of files) {
      const match = file.type.startsWith('image/') ? matchChart(file.name) : undefined
      try {
        if (!match) { missed.push(file.name); continue }
        await saveImage(match.id, file)
        saved++
      } catch { missed.push(file.name) }
    }
    setMessage(`Added ${saved}.${missed.length ? ` Not added: ${missed.join(', ')}. Open that chart and add it there.` : ''}`)
  }
  return (
    <>
      <label className={`${pill()} flex cursor-pointer items-center justify-center focus-within:ring-2 focus-within:ring-link`}>
        + Add all chart pictures
        <input type="file" accept="image/*" multiple className="sr-only" onChange={e => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ''
          void add(files)
        }} />
      </label>
      {message && <p role="status" className="rounded-xl bg-surface-container p-3 text-sm">{message}</p>}
    </>
  )
}

const ARREST = REFERENCE_ALGORITHMS.find(a => a.id === 'arrest')!

type Tab = 'now' | ReferenceAlgorithm['group']

export function AlgorithmsSheet({ current, banner, onClose }: { current: BoxId | null; banner?: ReactNode; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>(current === null ? 'arrest' : 'now')
  const [openId, setOpenId] = useState<string | null>(null)
  const open = REFERENCE_ALGORITHMS.find(a => a.id === openId)
  const tabs: { id: Tab; label: string }[] = [...(current === null ? [] : [{ id: 'now' as const, label: `▶ Box ${current === 'POST_ROSC' ? 'ROSC' : current}` }]), ...ALGORITHM_GROUPS]
  const show = (next: Tab) => { setTab(next); setOpenId(null) }
  // Scroll to the top only when the view changes; the Now view scrolls itself to the current step.
  const top = useRef<HTMLDivElement>(null)
  useEffect(() => { if (openId || tab !== 'now') top.current?.scrollIntoView({ block: 'start' }) }, [openId, tab])

  return (
    <Sheet title={open ? open.title : 'Algorithms'} banner={banner} onClose={onClose}
      sidebar={<SidebarTabs label="Algorithm groups" tabs={tabs} active={tab} onSelect={show} />}
      action={open && <PillButton icon="back" className="w-full" onClick={() => setOpenId(null)}>Back to list</PillButton>}>
      <div ref={top} className="scroll-mt-8">
      {/* Keyed so each view fades in. */}
      <div key={openId ?? tab} className="animate-fade space-y-4">
        {open ? (
          <>
            {open.outOfHospital && <HospitalWarning />}
            <AhaLink href={open.url}>Open official chart on AHA website</AhaLink>
            {open.flow ? <Flowchart flow={open.flow} /> : <ArrestFlowchart current={current} />}
            <MyChart key={open.id} algorithm={open} />
          </>
        ) : tab === 'now' ? (
          <>
            <AhaLink href={ARREST.url}>Open official chart on AHA website</AhaLink>
            <ArrestFlowchart current={current} />
            <MyChart algorithm={ARREST} />
          </>
        )
          : (
            <>
              {REFERENCE_ALGORITHMS.filter(a => a.group === tab).map(a => (
                <button key={a.id} className="flex min-h-16 w-full items-center gap-4 rounded-2xl bg-surface-container px-4 py-3 text-left" onClick={() => setOpenId(a.id)}>
                  <Icon name="flow" className="size-6 text-primary" />
                  <span className="flex flex-1 flex-col gap-1">
                    <span>{a.title}</span>
                    {a.outOfHospital && <span className="text-sm font-medium text-primary">▲ Out-of-hospital only</span>}
                  </span>
                  <Icon name="next" className="size-5 text-on-surface-variant" />
                </button>
              ))}
              {BUILT_IN.size < REFERENCE_ALGORITHMS.length && <AddAll />}
              <AhaLink href={ALGORITHMS_URL}>All AHA algorithms</AhaLink>
            </>
          )}
      </div>
      </div>
    </Sheet>
  )
}
