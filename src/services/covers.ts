// Cover image URLs. Blobs are read from IndexedDB on demand and turned into
// object URLs, cached for the lifetime of the app.
import { useEffect, useState } from 'react'
import { getCover } from '../database/db'

const cache = new Map<string, string>()
const pending = new Map<string, Promise<string>>()

export function coverURL(id: string): Promise<string> {
  if (!id) return Promise.resolve('')
  const hit = cache.get(id)
  if (hit) return Promise.resolve(hit)
  let p = pending.get(id)
  if (!p) {
    p = getCover(id).then((rec) => {
      pending.delete(id)
      if (!rec) return ''
      const url = URL.createObjectURL(rec.blob)
      cache.set(id, url)
      return url
    })
    pending.set(id, p)
  }
  return p
}

export function forgetCover(id: string) {
  const url = cache.get(id)
  if (url) URL.revokeObjectURL(url)
  cache.delete(id)
}

export function forgetAllCovers() {
  for (const id of [...cache.keys()]) forgetCover(id)
}

export function useCoverURL(id: string): string {
  const [url, setUrl] = useState(() => cache.get(id) ?? '')
  useEffect(() => {
    let live = true
    if (!id) {
      setUrl('')
      return
    }
    coverURL(id).then((u) => live && setUrl(u))
    return () => {
      live = false
    }
  }, [id])
  return id ? url : ''
}
