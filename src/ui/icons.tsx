/** CodeRunner's own 24px outline icons. Decorative: every use sits beside a text label. */
const PATHS = {
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  syringe: 'm18 2 4 4M20 4l-4 4M15 5l4 4-9 9H6v-4zM6 18l-4 4M9 11l2 2M12 8l2 2',
  pill: 'M10.5 20.5a4.9 4.9 0 0 1-7-7l10-10a4.9 4.9 0 0 1 7 7zM8.5 8.5l7 7',
  drop: 'M12 3c4 4.5 6 7.7 6 11a6 6 0 0 1-12 0c0-3.3 2-6.5 6-11zM9.5 14a2.5 2.5 0 0 0 2.5 2.5',
  lungs: 'M12 3v8m0 0-3 2m3-2 3 2M9 7c-3 1-6 6-6 11 0 3 6 3 6-1zM15 7c3 1 6 6 6 11 0 3-6 3-6-1z',
  pulse: 'M3 12h4l3-7 4 14 3-7h4',
  pause: 'M7 5h3v14H7zM14 5h3v14h-3z',
  play: 'M7 4v16l13-8z',
  stop: 'M6 6h12v12H6z',
  settings: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M16 4v4M8 10v4M18 16v4',
  flow: 'M8 3h8v5H8zM3 16h7v5H3zM14 16h7v5h-7zM12 8v4M6.5 16v-4h11v4',
  checklist: 'm3 6 2 2 3-4M3 17l2 2 3-4M12 6h9M12 17h9',
  beat: 'M8 3h8l3 18H5zM12 15l6-9M6.5 15h11',
  print: 'M7 8V3h10v5M7 17H3V9h18v8h-4M7 14h10v7H7z',
  close: 'M6 6l12 12M18 6 6 18',
  back: 'M20 12H5m6-6-6 6 6 6',
  next: 'm9 5 7 7-7 7',
  check: 'm5 12 5 5 9-10',
  warning: 'M12 3 2 20h20zM12 9v5M12 17v.5',
  restart: 'M5 12a7 7 0 1 0 2-5M5 3v5h5',
  add: 'M12 5v14M5 12h14',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-7 8-7s8 3 8 7',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
}
export type IconName = keyof typeof PATHS

export function Icon({ name, className = 'size-6' }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={PATHS[name]} />
    </svg>
  )
}
