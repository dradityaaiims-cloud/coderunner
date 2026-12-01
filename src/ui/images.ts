/** The user's own chart pictures, kept only in this browser's IndexedDB. Never uploaded. */
const STORE = 'charts'

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('coderunner', 1)
    open.onupgradeneeded = () => open.result.createObjectStore(STORE)
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction(STORE, mode)
      const request = action(tx.objectStore(STORE))
      // Resolve on commit, so "saved" really means saved.
      tx.oncomplete = () => { db.close(); resolve(request.result as T) }
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error) }
    }
  })
}

export const loadImage = (id: string) => run<Blob | undefined>('readonly', s => s.get(id))
export const saveImage = (id: string, image: Blob) => run<void>('readwrite', s => s.put(image, id))
export const deleteImage = (id: string) => run<void>('readwrite', s => s.delete(id))
