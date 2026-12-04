import { emptyBook, object, type Book, type Job } from './model'
import { legacyDraft } from './parse'
import { key, skills } from './skills'

const bad = (): never => { throw Error('备份格式不完整或版本不支持，原有收藏未改动。') }
const str = (v: unknown): v is string => typeof v === 'string'
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every(str)
const validId = (v: unknown): v is string => str(v) && !!v.trim()
const date = (v: unknown): v is string => str(v) && Number.isFinite(Date.parse(v))
function checkOldPlans(raw: Record<string, unknown>, ids: Set<string>) {
  if (!Array.isArray(raw.plans)) return bad()
  const plans = new Set<string>()
  for (const p of raw.plans) {
    if (!object(p) || !validId(p.id) || ids.has(p.id) || typeof p.isSample !== 'boolean' ||
        !['title','summary'].every(k => validId(p[k])) || !str(p.targetRole) || !str(p.targetSalary) ||
        !Array.isArray(p.phases) || !p.phases.length || !strings(p.done)) return bad()
    ids.add(p.id); plans.add(p.id)
    const tasks = new Set<string>()
    p.phases.forEach((phase, i) => {
      if (!object(phase) || !['name','duration','goal'].every(k => validId(phase[k])) || !Array.isArray(phase.topics) ||
          !Array.isArray(phase.projects) || !(phase.topics.length + phase.projects.length)) return bad()
      phase.topics.forEach((t, j) => {
        if (!object(t) || !validId(t.skill) || !validId(t.description) || !str(t.priority) || !['core','important','bonus'].includes(t.priority) || !strings(t.keyPoints) || !strings(t.resources)) return bad()
        tasks.add(`${i}:topic:${j}`)
      })
      phase.projects.forEach((p, j) => {
        if (!object(p) || !['name','description','resumeHighlight'].every(k => validId(p[k])) || !str(p.difficulty) || !['入门','进阶','高薪亮点'].includes(p.difficulty) || !strings(p.skillsCovered) || !strings(p.deliverables)) return bad()
        tasks.add(`${i}:project:${j}`)
      })
    })
    if (!p.done.every(v => tasks.has(v))) return bad()
  }
  if (raw.activePlan !== null && (!str(raw.activePlan) || !plans.has(raw.activePlan))) return bad()
}
export function readBook(raw: unknown, local = false): Book {
  if (!object(raw) || (raw.version !== 1 && raw.version !== 2) || !Array.isArray(raw.jobs) || !strings(raw.mastered) ||
      (raw.theme !== 'system' && raw.theme !== 'light' && raw.theme !== 'dark')) return bad()
  const ids = new Set<string>(), legacy = raw.version === 1
  const names = new Map<string,string>()
  if (legacy) {
    if (!object(raw.aliases)) return bad()
    for (const [from, to] of Object.entries(raw.aliases)) {
      if (!validId(from) || !validId(to) || ['__proto__','constructor','prototype'].includes(key(from))) return bad()
      names.set(key(from), to)
    }
  }
  const normalize = (v: string[]) => skills(v.map(n => names.get(key(n)) ?? n))
  const jobs: Job[] = raw.jobs.map(o => {
    if (!object(o) || !validId(o.id) || ids.has(o.id) || !date(o.createdAt) || !validId(o.title)) return bad()
    ids.add(o.id)
    if (legacy) {
      if (typeof o.isSample !== 'boolean' || !strings(o.requiredSkills) || !strings(o.bonusSkills) || (o.highlights != null && !strings(o.highlights))) return bad()
      if (['company','city','experience','education','companySize','roleTag','source'].some(k=>o[k]!=null&&!str(o[k]))) return bad()
      const draft = legacyDraft(o)
      return { ...draft, id:o.id, createdAt:o.createdAt, skills:normalize(draft.skills) }
    }
    if (!str(o.salaryText) || !str(o.summary) || !strings(o.skills) || (o.imageId !== undefined && !validId(o.imageId))) return bad()
    return { id:o.id, createdAt:o.createdAt, title:o.title.trim(), salaryText:o.salaryText, summary:o.summary, skills:normalize(o.skills),
      ...(local && validId(o.imageId) ? {imageId:o.imageId} : {}) }
  })
  const book: Book = { ...emptyBook(), theme:raw.theme, jobs, mastered:normalize(raw.mastered) }
  if (legacy) checkOldPlans(raw, ids)
  else if (local || raw.inbox !== undefined) {
    if (!Array.isArray(raw.inbox)) return bad()
    const seen = new Set<string>()
    for (const item of raw.inbox) {
      if (!object(item) || !date(item.createdAt) || !validId(item.imageId) || seen.has(item.imageId)) return bad()
      seen.add(item.imageId)
      if (local) book.inbox.push({ imageId:item.imageId, createdAt:item.createdAt })
    }
  }
  return book
}
export function textBackup(b: Book) {
  return { version:2, jobs:b.jobs.map(({id,createdAt,title,salaryText,summary,skills}) => ({id,createdAt,title,salaryText,summary,skills})), mastered:b.mastered, theme:b.theme }
}
export function restore(current: Book, incoming: Book): Book {
  const photos = new Map(current.jobs.map(j => [j.id, j.imageId]))
  return { ...incoming, inbox:current.inbox, jobs:incoming.jobs.map(j => {
    const imageId = photos.get(j.id)
    return imageId ? {...j,imageId} : j
  }) }
}
