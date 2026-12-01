/** Shared building blocks of the design language: pill buttons, header, sidebar tabs, content pane. */
import type { ButtonHTMLAttributes, ReactNode } from 'react'

const TONE = {
  primary: 'border-brand bg-brand text-white hover:border-brand-hover hover:bg-brand-hover',
  plain: 'border-line bg-page text-ink hover:bg-sidebar',
  treat: 'border-treat-line bg-treat text-ink hover:brightness-95',
  danger: 'border-brand bg-page text-brand hover:bg-decide',
}
// min-h-12 = 48px tap target.
const SIZE = { sm: 'min-h-12 px-1 text-sm', md: 'min-h-12 px-5 text-base', lg: 'min-h-16 px-3 text-lg' }

export const pill = (tone: keyof typeof TONE = 'plain', size: keyof typeof SIZE = 'md') =>
  `rounded-[20px] border py-2 font-semibold select-none disabled:opacity-40 ${TONE[tone]} ${SIZE[size]}`

export function PillButton({ tone, size, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof TONE; size?: keyof typeof SIZE }) {
  return <button type="button" className={`${pill(tone, size)} ${className}`} {...props} />
}

/** White top bar with a hairline: logo on the left, actions on the right. */
export function Header({ left, children }: { left?: ReactNode; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-[5] flex min-h-[70px] items-center justify-between gap-3 border-b border-line-soft bg-page px-4 pt-[env(safe-area-inset-top)]">
      {left ?? (
        <div className="flex items-center gap-2">
          <img src="./icon-192.png" alt="" className="size-9" />
          <span className="text-xl font-semibold">CodeRunner</span>
        </div>
      )}
      <nav className="flex items-center gap-2 sm:gap-4">{children}</nav>
    </header>
  )
}

export const navLink = 'min-h-12 px-1 text-base text-ink-2 hover:text-ink'

/** Vertical tab list beside the content on wide screens; a horizontal scroller on phones. */
export function SidebarTabs<T extends string>({ label, tabs, active, onSelect }: { label: string; tabs: { id: T; label: string }[]; active: T; onSelect: (id: T) => void }) {
  return (
    <div role="tablist" aria-label={label} className="flex shrink-0 overflow-x-auto border-t border-line-soft bg-sidebar md:w-1/3 md:max-w-sm md:flex-col md:overflow-y-auto md:border-t-0">
      {tabs.map(t => (
        <button key={t.id} type="button" role="tab" aria-selected={active === t.id} onClick={() => onSelect(t.id)}
          className={`min-h-14 grow border-r border-line-soft px-4 text-base whitespace-nowrap md:grow-0 md:border-r-0 md:border-b md:py-6 md:pr-4 md:pl-8 md:text-left md:whitespace-normal ${
            active === t.id ? 'border-t-4 border-t-brand bg-page font-bold md:border-t-0' : 'text-ink-2 hover:bg-subtle'}`}>
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function ContentPane({ children }: { children: ReactNode }) {
  return <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-page"><div className="mx-auto max-w-3xl space-y-4 p-4 md:p-8">{children}</div></div>
}
