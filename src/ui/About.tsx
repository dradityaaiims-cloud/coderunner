import { useState } from 'react'
import { AUTHOR, citations, mailto } from '../config/author'
import { DISCLAIMER, GUIDELINE } from '../config/acls'
import { PillButton } from './components'
import { Icon } from './icons'
import { Sheet } from './Sheets'

const card = 'rounded-2xl bg-surface-container p-4'

function Links({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <ul className="overflow-hidden rounded-2xl bg-surface-container">
      {items.map(([text, href]) => (
        <li key={href} className="border-b border-outline-variant last:border-0">
          <a className="state flex min-h-14 items-center gap-3 px-4 py-2 text-link" href={href} target="_blank" rel="noopener noreferrer">
            <span className="flex-1">{text}</span><Icon name="external" className="size-5" />
          </a>
        </li>
      ))}
    </ul>
  )
}

function Cite({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(text) } catch { return window.prompt('Copy this citation', text) }
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div className={`${card} space-y-2`}>
      <p className="font-medium">{label}</p>
      <pre className="overflow-x-auto text-sm whitespace-pre-wrap text-on-surface-variant">{text}</pre>
      <PillButton tone="tonal" size="sm" className="w-full" onClick={copy}>{copied ? 'Copied' : `Copy ${label}`}</PillButton>
    </div>
  )
}

export function AboutSheet({ onClose }: { onClose: () => void }) {
  const c = citations()
  const h = 'px-1 pt-2 text-xl font-medium'
  return (
    <Sheet title="About the author" onClose={onClose}>
      <div className={`${card} flex flex-col items-center gap-3 text-center`}>
        <img src={AUTHOR.photo} alt={`Portrait of ${AUTHOR.name}`} width="112" height="112" className="size-28 rounded-full object-cover" />
        <h3 className="text-2xl">{AUTHOR.name}</h3>
        {AUTHOR.bio.map(p => <p key={p} className="text-left text-sm">{p}</p>)}
      </div>

      <h3 className={h}>Find me</h3>
      <Links items={AUTHOR.links} />
      <h3 className={h}>More apps by me</h3>
      <Links items={AUTHOR.apps} />

      <h3 className={h}>Contact, feedback and bug reports</h3>
      <p className="text-sm">Questions, ideas, corrections and bug reports are welcome. For bugs, please say which phone and browser you use and what you tapped. Do not include anything that identifies a patient.</p>
      <a className="state inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 font-medium text-on-primary shadow-1" href={mailto('CodeRunner feedback / bug report')}>Email feedback or a bug report</a>

      <h3 className={h}>Cite this tool</h3>
      <p className="text-sm">If you use CodeRunner in teaching or in a publication, please cite it. It has no DOI yet.</p>
      <Cite label="APA" text={c.apa} />
      <Cite label="BibTeX" text={c.bib} />

      <h3 className={h}>Disclosures</h3>
      <ul className={`${card} list-disc space-y-3 pl-8 text-sm`}>
        <li><b>Purpose.</b> {DISCLAIMER} It is not a medical device. Never enter patient information into any part of this app.</li>
        <li><b>American Heart Association.</b> Not affiliated with or endorsed by the AHA. Doses and timings follow the {GUIDELINE.version}, with the source of each value listed under Settings. The flowcharts are my own drawings of the published algorithms, with links to the official charts; the AHA charts themselves are not hosted here.</li>
        <li><b>Funding and conflicts of interest.</b> None declared.</li>
        <li><b>Software development.</b> The software was developed with AI coding assistance (Claude, by Anthropic), directed by the author, and is covered by automated tests of the timing, logging and report logic.</li>
        <li><b>Views.</b> The views here are my own and do not represent my employer or training program.</li>
        <li><b>Licence.</b> The software is open source under the MIT licence.</li>
      </ul>

      <h3 className={h}>Privacy</h3>
      <p className={`${card} text-sm`}>CodeRunner runs entirely in your browser. The code record, pictures you add and settings are saved only on this device. The app uses no analytics or cookies. If you send feedback by email, I receive what you type and your email address.</p>
    </Sheet>
  )
}
