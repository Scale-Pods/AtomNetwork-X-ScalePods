// Uploaded file bytes live in IndexedDB (fix #2). localStorage is capped at ~5 MB, so a single
// MP4 would break persistence mid-demo. Records in localStorage keep only metadata and a blobKey.
//
// Supabase phase: replace with Supabase Storage (private bucket, signed URLs per request).

import type { FileRef } from '../domain/types'
import { seedAssetPng, seedAssetUrl } from '../data/assets'

const DB_NAME = 'scalepods-creative-ops'
const STORE = 'files'

let dbPromise: Promise<IDBDatabase> | null = null

function db(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }
  return dbPromise
}

function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const req = run(d.transaction(STORE, mode).objectStore(STORE))
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      }),
  )
}

export const fileStore = {
  put: (key: string, blob: Blob) => tx('readwrite', (s) => s.put(blob, key)),
  get: (key: string) => tx<Blob | undefined>('readonly', (s) => s.get(key) as IDBRequest<Blob | undefined>),
  clear: () => tx('readwrite', (s) => s.clear()),
}

// ── URLs for rendering ──────────────────────────────────────────────────────

const urlCache = new Map<string, string>()

const staticUrl = (src: string) => `${import.meta.env.BASE_URL}${src}`

export async function fileUrl(file: FileRef): Promise<string | null> {
  if (file.src) return staticUrl(file.src)
  if (file.seedAsset) return seedAssetUrl(file.seedAsset)
  if (!file.blobKey) return null
  const hit = urlCache.get(file.blobKey)
  if (hit) return hit
  const blob = await fileStore.get(file.blobKey)
  if (!blob) return null
  const url = URL.createObjectURL(blob)
  urlCache.set(file.blobKey, url)
  return url
}

export async function downloadFile(file: FileRef): Promise<void> {
  let blob: Blob | undefined
  if (file.src) blob = await fetch(staticUrl(file.src)).then((r) => (r.ok ? r.blob() : undefined))
  else if (file.seedAsset) blob = await seedAssetPng(file.seedAsset)
  else if (file.blobKey) blob = await fileStore.get(file.blobKey)
  if (!blob) throw new Error('This file is no longer available in this browser.')
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'application/pdf', 'video/mp4']
export const ACCEPT_ATTR = '.png,.jpg,.jpeg,.pdf,.mp4,image/png,image/jpeg,application/pdf,video/mp4'
export const MAX_FILE_BYTES = 200 * 1024 * 1024

export function fileTypeLabel(mime: string, name = ''): string {
  if (mime === 'application/pdf' || name.endsWith('.pdf')) return 'PDF'
  if (mime.startsWith('video/')) return 'MP4'
  if (mime === 'image/jpeg') return 'JPG'
  if (mime.startsWith('image/')) return 'PNG'
  return (name.split('.').pop() ?? 'FILE').toUpperCase()
}
