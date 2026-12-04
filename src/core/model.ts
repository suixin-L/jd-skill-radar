export type Theme = 'system' | 'light' | 'dark'
export interface Draft { title: string; salaryText: string; summary: string; skills: string[] }
export interface Job extends Draft { id: string; createdAt: string; imageId?: string }
export interface Pending { imageId: string; createdAt: string }
export interface Book { version: 2; jobs: Job[]; mastered: string[]; inbox: Pending[]; theme: Theme }
export interface Photo { id: string; full: Blob; thumb: Blob }
export const emptyBook = (): Book => ({ version: 2, jobs: [], mastered: [], inbox: [], theme: 'system' })
export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
export const stamp = (draft: Draft): Job => ({ ...draft, id: uid(), createdAt: new Date().toISOString() })
export const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
export const refs = (b: Book) => new Set([...b.inbox.map(p => p.imageId), ...b.jobs.flatMap(j => j.imageId ? [j.imageId] : [])])
