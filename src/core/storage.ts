import { emptyBank, taskKeys, type Bank, type Dict } from './model'
import { object, readJob, readPlan } from './parse'
import { key, skill, unique } from './normalize'

export function validateBank(raw: unknown): Bank {
  const bad = (s: string): never => { throw Error(`备份无效：${s}。原有数据未改动。`) }
  if (!object(raw) || raw.version !== 1) return bad('不支持的备份格式或版本')
  if (!Array.isArray(raw.jobs) || !Array.isArray(raw.plans) || !Array.isArray(raw.mastered) || !object(raw.aliases)) return bad('缺少岗位、路线、掌握状态或同义词')
  if (raw.theme !== 'system' && raw.theme !== 'light' && raw.theme !== 'dark') return bad('主题字段错误')
  if (!raw.mastered.every(x => typeof x === 'string')) return bad('掌握状态字段错误')
  const entries = Object.entries(raw.aliases)
  if (entries.some(([k, v]) => !k.trim() || typeof v !== 'string' || !v.trim() || ['__proto__', 'prototype', 'constructor'].includes(key(k)))) return bad('同义词格式错误')
  const aliases: Dict = Object.fromEntries(entries.map(([k, v]) => [key(k), v as string]))
  const ids = new Set<string>()
  const identity = (o: unknown) => {
    if (!object(o) || typeof o.id !== 'string' || !o.id || typeof o.isSample !== 'boolean' || ids.has(o.id)) return bad('记录 ID 或演示标记不合法')
    ids.add(o.id)
    return { id: o.id, isSample: o.isSample }
  }
  const jobs = raw.jobs.map(o => {
    const id = identity(o)
    if (!object(o) || typeof o.createdAt !== 'string' || !Number.isFinite(Date.parse(o.createdAt))) return bad('岗位时间错误')
    return { ...readJob(o, aliases, 'backup'), ...id, createdAt: o.createdAt }
  })
  const plans = raw.plans.map(o => {
    const id = identity(o), plan = readPlan(o, 'backup'), keys = new Set(taskKeys(plan))
    if (!object(o) || !Array.isArray(o.done) || !o.done.every(x => typeof x === 'string' && keys.has(x))) return bad('打卡记录错误')
    return { ...plan, ...id, done: [...new Set(o.done as string[])] }
  })
  if (raw.activePlan !== null && (typeof raw.activePlan !== 'string' || !plans.some(p => p.id === raw.activePlan))) return bad('当前路线不存在')
  return { version: 1, jobs, plans, aliases, theme: raw.theme, mastered: unique(raw.mastered.map(n => skill(n, aliases))), activePlan: raw.activePlan as string | null }
}
export type StoreMode = 'IndexedDB' | 'localStorage' | '未持久化'
type Snapshot = { at: number; data: Bank }
const name = `jd-skill-radar:${typeof document === 'undefined' ? '/' : new URL('./', document.baseURI).pathname}`
const fallback = `${name}:backup-store`
let db: IDBDatabase | null = null
async function idb<T>(work: (store: IDBObjectStore) => IDBRequest<T>, mode: IDBTransactionMode = 'readonly') {
  if (!db) throw Error('IndexedDB 不可用')
  const tx = db.transaction('radar', mode), req = work(tx.objectStore('radar'))
  return new Promise<T>((resolve, reject) => {
    tx.oncomplete = () => resolve(req.result)
    tx.onerror = tx.onabort = () => reject(tx.error ?? Error('IndexedDB 事务失败'))
  })
}
async function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(name, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('radar')
    req.onsuccess = () => resolve(req.result)
    req.onerror = req.onblocked = () => reject(Error('IndexedDB 打开失败'))
  })
}
export async function loadBank(): Promise<{ bank: Bank; mode: StoreMode }> {
  let primary: Snapshot | undefined, local: Snapshot | undefined, localOK = false
  try { db = await openDb(); primary = await idb(s => s.get('state')) } catch { db = null }
  let text: string | null = null
  try { text = localStorage.getItem(fallback); localOK = true } catch { /* Private mode can reject both stores. */ }
  if (text) local = JSON.parse(text) as Snapshot
  const latest = local && (!primary || local.at > primary.at) ? local : primary
  return { bank: latest ? validateBank(latest.data) : emptyBank(), mode: db ? 'IndexedDB' : localOK ? 'localStorage' : '未持久化' }
}
export async function saveBank(data: Bank): Promise<StoreMode> {
  const snap: Snapshot = { at: Date.now(), data }
  if (db) try {
    await idb(s => s.put(snap, 'state'), 'readwrite')
    try { localStorage.removeItem(fallback) } catch { /* Primary commit succeeded. */ }
    return 'IndexedDB'
  } catch { /* Retry the same snapshot in the fallback store. */ }
  localStorage.setItem(fallback, JSON.stringify(snap))
  return 'localStorage'
}
