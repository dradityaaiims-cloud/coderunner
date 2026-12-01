/** Shared Material Design 3 building blocks: buttons, top app bar, navigation bar, tabs, content pane. */
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from './icons'

const TONE = {
  /** Filled: the one main action on a screen. */
  primary: 'bg-primary text-on-primary shadow-1',
  /** Outlined */
  plain: 'border border-outline-variant bg-surface-lowest text-on-surface',
  tonal: 'bg-secondary-container text-on-secondary-container',
  treat: 'bg-warning-container text-on-warning-container',
  danger: 'border border-error bg-surface-lowest text-error',
}
// min-h-12 = 48px tap target.
const SIZE = { sm: 'min-h-12 gap-1.5 px-3 text-sm', md: 'min-h-12 gap-2 px-6 text-sm', lg: 'min-h-16 gap-2 px-4 text-lg' }

export const pill = (tone: keyof typeof TONE = 'plain', size: keyof typeof SIZE = 'md') =>
  `state inline-flex items-center justify-center rounded-full py-2 text-center font-medium tracking-wide select-none disabled:opacity-40 ${TONE[tone]} ${SIZE[size]}`

export function PillButton({ tone, size, icon, className = '', children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof TONE; size?: keyof typeof SIZE; icon?: IconName }) {
  return <button type="button" className={`${pill(tone, size)} ${className}`} {...props}>{icon && <Icon name={icon} />}{children}</button>
}

export function IconButton({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} className="flex size-12 shrink-0 items-center justify-center rounded-full text-on-surface-variant" onClick={onClick}>
      <Icon name={icon} />
    </button>
  )
}

/** Top app bar: title or clock on the left, actions on the right. */
export function Header({ left, children }: { left?: ReactNode; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-[5] flex min-h-16 items-center justify-between gap-2 bg-surface pt-[env(safe-area-inset-top)] pr-2 pl-4">
      {left ?? (
        <div className="flex items-center gap-3">
          <img src="./icon-192.png" alt="" className="size-9 rounded-lg" />
          <span className="text-[1.375rem]">CodeRunner</span>
        </div>
      )}
      <nav className="flex items-center gap-1">{children}</nav>
    </header>
  )
}

/** Navigation bar item. `pressed` makes it a toggle with a filled indicator. */
export function NavItem({ icon, label, pressed, onClick }: { icon: IconName; label: string; pressed?: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={pressed} className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-medium whitespace-nowrap text-on-surface-variant" onClick={onClick}>
      <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-300 ${pressed ? 'bg-primary text-on-primary' : ''}`}><Icon name={icon} /></span>
      {label}
    </button>
  )
}

/** A navigation drawer beside the content on wide screens; a horizontal tab row on phones. */
export function SidebarTabs<T extends string>({ label, tabs, active, onSelect }: { label: string; tabs: { id: T; label: string }[]; active: T; onSelect: (id: T) => void }) {
  return (
    <div role="tablist" aria-label={label} className="flex shrink-0 overflow-x-auto border-t border-outline-variant bg-surface-container md:w-1/3 md:max-w-xs md:flex-col md:gap-1 md:overflow-y-auto md:border-t-0 md:p-3">
      {tabs.map(t => (
        <button key={t.id} type="button" role="tab" aria-selected={active === t.id} onClick={() => onSelect(t.id)}
          className={`min-h-14 grow px-4 text-sm font-medium whitespace-nowrap md:grow-0 md:rounded-full md:px-6 md:text-left md:whitespace-normal ${
            active === t.id ? 'text-primary md:bg-secondary-container md:text-on-secondary-container' : 'text-on-surface-variant'}`}>
          <span className="relative inline-block py-1">
            {t.label}
            {active === t.id && <span aria-hidden className="absolute inset-x-0 -top-3 h-[3px] animate-fade rounded-b-full bg-primary md:hidden" />}
          </span>
        </button>
      ))}
    </div>
  )
}

export function ContentPane({ children }: { children: ReactNode }) {
  return <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain"><div className="mx-auto max-w-3xl space-y-4 p-4 md:p-8">{children}</div></div>
}
