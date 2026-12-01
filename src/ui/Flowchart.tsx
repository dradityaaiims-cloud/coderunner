/** Flowcharts: green steps, orange treatment, pink decisions, gray notes, joined by arrows. */
import { Fragment, useEffect, useRef, type ReactNode } from 'react'
import { ALGORITHM, type BoxId } from '../config/acls'
import type { FlowNode } from '../config/algorithms'

const TONE = {
  step: 'border-success/50 bg-success-container text-on-success-container',
  treat: 'border-warning/50 bg-warning-container text-on-warning-container',
  info: 'border-outline-variant bg-surface-container',
}
const HEXAGON = 'polygon(14px 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 14px 100%, 0 50%)'

const Arrow = () => (
  <div aria-hidden className="flex flex-col items-center">
    <div className="h-3 w-0.5 bg-outline" />
    <div className="border-x-[6px] border-t-8 border-x-transparent border-t-outline" />
  </div>
)

function Box({ tone, title, items, children }: { tone: keyof typeof TONE; title?: string; items?: string[]; children?: ReactNode }) {
  return (
    <div className={`w-full rounded-xl border p-2 text-center break-words ${TONE[tone]}`}>
      {children}
      {title && <p className="font-bold leading-snug">{title}</p>}
      {!!items?.length && <ul className={`text-sm leading-snug ${items.length > 1 ? 'mt-1 list-disc space-y-0.5 pl-4 text-left' : 'mt-1'}`}>{items.map(i => <li key={i}>{i}</li>)}</ul>}
    </div>
  )
}

function Decision({ title, items }: { title: string; items?: string[] }) {
  return (
    <div className="w-full">
      {/* Two clipped layers draw the border of the hexagon. */}
      <div className="bg-primary p-0.5" style={{ clipPath: HEXAGON }}>
        <p className="bg-primary-container px-5 py-2 text-center font-bold leading-snug text-on-primary-container" style={{ clipPath: HEXAGON }}>{title}</p>
      </div>
      {!!items?.length && <ul className="mt-1 list-disc rounded-xl bg-primary-container py-1 text-on-primary-container pr-2 pl-6 text-sm">{items.map(i => <li key={i}>{i}</li>)}</ul>}
    </div>
  )
}

/** Branches sit side by side when there are two simple ones; otherwise they stack, so phones stay readable. */
function Branches({ paths }: { paths: { label: string; body: ReactNode; nested: boolean }[] }) {
  const sideBySide = paths.length === 2 && !paths.some(p => p.nested)
  return (
    <div className={`grid w-full gap-2 ${sideBySide ? 'grid-cols-2' : 'grid-cols-1'}`}>
      {paths.map(p => (
        <section key={p.label} aria-label={p.label} className={`flex flex-col items-center ${sideBySide ? '' : 'border-l-4 border-primary/40 pl-2'}`}>
          <Arrow />
          <h4 className="py-1 text-center text-sm font-bold text-primary">{p.label}</h4>
          {p.body}
        </section>
      ))}
    </div>
  )
}

export function Flowchart({ flow }: { flow: FlowNode[] }) {
  return (
    <div className="flex w-full flex-col items-center">
      {flow.map((n, i) => (
        <Fragment key={i}>
          {i > 0 && <Arrow />}
          {n.type !== 'ask' ? <Box tone={n.type} title={n.title} items={n.items} /> : (
            <>
              {n.title && <Decision title={n.title} items={n.items} />}
              <Branches paths={n.paths.map(p => ({ label: p.label, nested: p.flow.some(x => x.type === 'ask'), body: <Flowchart flow={p.flow} /> }))} />
            </>
          )}
        </Fragment>
      ))}
    </div>
  )
}

/** The adult arrest flow, generated from the state machine so it cannot disagree with the prompts. */
export function ArrestFlowchart({ current }: { current: BoxId | null }) {
  const here = useRef<HTMLDivElement>(null)
  useEffect(() => { here.current?.scrollIntoView({ block: 'center' }) }, [current])

  const box = (id: BoxId) => {
    const { kind, chart } = ALGORITHM[id]
    const now = current === id
    return (
      <div ref={now ? here : undefined} aria-current={now ? 'step' : undefined} className={`w-full rounded-xl ${now ? 'ring-4 ring-primary' : ''}`}>
        <Box tone={kind === 'shock' || kind === 'epiAsap' ? 'treat' : kind === 'decide' ? 'info' : 'step'} title={chart[0]} items={chart.slice(1)}>
          <p className={`text-xs font-bold ${now ? 'text-primary' : ''}`}>{now ? '▶ Now · ' : ''}{id === 'POST_ROSC' ? 'After ROSC' : `Box ${id}`}</p>
        </Box>
      </div>
    )
  }
  const check = (id: BoxId) => {
    const next = ALGORITHM[id].onRhythm!
    return <Decision title="Shockable?" items={[`Yes → box ${next.shockable}`, `No → box ${next.nonShockable}`]} />
  }
  const column = (...parts: ReactNode[]) => (
    <div className="flex w-full flex-col items-center">{parts.map((part, i) => <Fragment key={i}>{i > 0 && <Arrow />}{part}</Fragment>)}</div>
  )

  return column(
    box(1),
    <Decision title="Rhythm shockable?" />,
    <div className="grid w-full grid-cols-2 items-start gap-2">
      <section aria-label="Shockable path">
        <h4 className="text-center text-sm font-bold text-primary">Yes: VF / pVT</h4>
        {column(box(3), box(4), check(4), box(5), box(6), check(6), box(7), box(8), check(8))}
      </section>
      <section aria-label="Non-shockable path">
        <h4 className="text-center text-sm font-bold text-primary">No: asystole / PEA</h4>
        {column(box(9), box(10), check(10), box(11), check(11))}
      </section>
    </div>,
    box(12),
    box('POST_ROSC'),
    <p className="text-center text-sm text-on-surface-variant">ROSC found at any check goes to post–cardiac arrest care.</p>,
  )
}
