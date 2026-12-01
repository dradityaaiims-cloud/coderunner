import { describe, expect, it } from 'vitest'
import css from '../index.css?raw'

const token = (name: string) => {
  const hex = css.match(new RegExp(`--md-${name}:\\s*(#[0-9A-Fa-f]{6})`))?.[1]
  if (!hex) throw new Error(`missing colour token ${name}`)
  return hex
}
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(token(a)), luminance(token(b))].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('theme colours', () => {
  it.each([
    ['on-surface', 'surface'], ['on-surface', 'surface-highest'], ['on-surface-variant', 'surface-highest'],
    ['on-primary', 'primary'], ['on-primary-container', 'primary-container'], ['on-secondary-container', 'secondary-container'],
    ['on-error', 'error'], ['on-error-container', 'error-container'], ['error', 'surface'], ['primary', 'surface-low'],
    ['on-warning-container', 'warning-container'], ['on-success-container', 'success-container'], ['link', 'surface'],
    ['inverse-on-surface', 'inverse-surface'],
  ])('%s on %s is readable (WCAG AA 4.5:1)', (text, background) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5)
  })
})
