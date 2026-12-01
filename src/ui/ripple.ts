/** Material ripple: one listener for every button, growing from the point of the tap. */
document.addEventListener('pointerdown', event => {
  const button = (event.target as Element).closest<HTMLElement>('button, .state')
  if (!button || (button as HTMLButtonElement).disabled) return
  const box = button.getBoundingClientRect()
  const size = 2 * Math.hypot(box.width, box.height)
  const ripple = document.createElement('span')
  ripple.className = 'ripple'
  ripple.setAttribute('aria-hidden', 'true')
  ripple.style.cssText = `width:${size}px;height:${size}px;left:${event.clientX - box.left - size / 2}px;top:${event.clientY - box.top - size / 2}px`
  button.append(ripple)
  // A timer, not animationend, so the span is removed even when motion is turned off.
  setTimeout(() => ripple.remove(), 500)
})
