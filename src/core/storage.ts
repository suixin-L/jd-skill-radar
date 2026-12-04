import { emptyBook, refs, type Book, type Photo } from './model'
import { readBook } from './backup'

type Snapshot = { at: number; data: unknown }
export const dbName = `jd-skill-radar:${typeof document === 'undefined' ? '/' : new URL('./', document.baseURI).pathname}`
const legacyKey = `${dbName}:backup-store`, key = `${dbName}:book-v2`
let db: IDBDatabase | null = null
let fallbackOK = false
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    let blocked = false
    const req = indexedDB.open(dbName, 2)
    req.onupgradeneeded = () => {
      for (const s of ['radar','images','thumbs']) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s)
    }
    req.onblocked = () => { blocked = true; reject(Error('请关闭其他已打开的旧版收藏本，再刷新升级。')) }
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      if (blocked) { req.result.close(); return }
      req.result.onversionchange = () => { req.result.close(); location.reload() }
      resolve(req.result)
    }
  })
}
function get<T>(store: string, id: string): Promise<T | undefined> {
  if (!db) return Promise.resolve(undefined)
  const req = db.transaction(store).objectStore(store).get(id)
  return new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error) })
}
export const getPhoto = (id: string, thumb = false) => get<Blob>(thumb ? 'thumbs' : 'images', id)
export async function loadBook() {
  try { db = await open() } catch (e) {
    if (e instanceof Error && (e.message.includes('旧版') || e.name === 'VersionError')) throw e
    db = null
  }
  let modern: string | null = null, old: string | null = null
  try { modern = localStorage.getItem(key); old = localStorage.getItem(legacyKey); fallbackOK = true } catch { fallbackOK = false }
  const latest = (a?: Snapshot, b?: string | null): Snapshot | undefined => {
    const other = b ? JSON.parse(b) as Snapshot : undefined
    if (other && (!Number.isFinite(other.at) || !('data' in other))) throw Error('本地记录损坏，未覆盖原数据。')
    return other && (!a || other.at > a.at) ? other : a
  }
  const current = latest(await get<Snapshot>('radar','book-v2'), modern)
  const snap = current ?? latest(await get<Snapshot>('radar','state'), old)
  return { book:snap ? readBook(snap.data, true) : emptyBook(), pictures:!!db, persistent:!!db || fallbackOK }
}
// Text, new blobs and cleanup commit together. Never leave a card pointing at an unsaved JPEG.
export async function persist(before: Book, next: Book, photos: Photo[] = []) {
  const snap = { at:Date.now(), data:next }
  if (!db) {
    if (photos.length || !fallbackOK) throw Error('本机存储不可用，未保存。请释放空间或更换浏览器。')
    localStorage.setItem(key, JSON.stringify(snap)); return
  }
  const keep = refs(next), removed = [...refs(before)].filter(id => !keep.has(id))
  const stores = photos.length || removed.length ? ['radar','images','thumbs'] : ['radar']
  const tx = db.transaction(stores, 'readwrite')
  const done = new Promise<void>((res, rej) => {
    tx.oncomplete = () => res(); tx.onabort = tx.onerror = () => rej(Error('保存失败，请检查设备剩余空间；原记录未改动。'))
  })
  try {
    tx.objectStore('radar').put(snap, 'book-v2')
    for (const p of photos) { tx.objectStore('images').put(p.full, p.id); tx.objectStore('thumbs').put(p.thumb, p.id) }
    for (const id of removed) { tx.objectStore('images').delete(id); tx.objectStore('thumbs').delete(id) }
  } catch (e) {
    tx.abort(); await done.catch(()=>{}); throw e
  }
  await done
  try { localStorage.removeItem(key) } catch { /* IndexedDB is authoritative after commit. */ }
}
