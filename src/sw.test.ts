import { describe, expect, it, vi } from 'vitest'
import template from '../sw.template.js?raw'

/** Run the service worker against a fake browser holding the named caches, oldest first. */
async function run(existing: string[]) {
  const handlers: Record<string, (e: unknown) => void> = {}
  const names = [...existing]
  const self = { addEventListener: (n: string, f: (e: unknown) => void) => { handlers[n] = f }, skipWaiting: vi.fn(), clients: { claim: vi.fn() } }
  const caches = {
    open: async (n: string) => { if (!names.includes(n)) names.push(n); return { addAll: async () => {} } },
    keys: async () => [...names],
    delete: async (n: string) => { names.splice(names.indexOf(n), 1) },
  }
  new Function('self', 'caches', 'Request', template.replace('__VERSION__', 'new').replace('__FILES__', '[]'))(self, caches, class {})
  for (const n of ['install', 'activate']) {
    let done: Promise<unknown> = Promise.resolve()
    handlers[n]({ waitUntil: (p: Promise<unknown>) => { done = p } })
    await done
  }
  return { self, names }
}

describe('app updates', () => {
  it('takes over without waiting for every window to close', async () => {
    const { self } = await run([])
    expect(self.skipWaiting).toHaveBeenCalled()
    expect(self.clients.claim).toHaveBeenCalled()
  })

  it('keeps the two previous versions, so a code already open can still load its files', async () => {
    const { names } = await run(['coderunner-a', 'fonts-v1', 'coderunner-b', 'coderunner-c'])
    expect(names).toEqual(['fonts-v1', 'coderunner-b', 'coderunner-c', 'coderunner-new'])
  })
})
