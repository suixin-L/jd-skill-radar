import { type Dict, type JobInput, type PlanInput, type Topic, type Project } from './model'
import { experience, salary, skillPair } from './normalize'
import { difficulties, priorities } from './schema'

type ReadMode = 'ai' | 'backup'
export function object(v: unknown): v is Record<string, unknown> { return v !== null && typeof v === 'object' && !Array.isArray(v) }
function record(v: unknown, where: string) { if (!object(v)) throw Error(`${where}需要是对象。`); return v }
function str(o: Record<string, unknown>, k: string, required = false) {
  const v = o[k]
  if (v == null && !required) return ''
  if (typeof v !== 'string' || (required && !v.trim())) throw Error(`${k} 需要${required ? '非空' : ''}文本。`)
  return v.trim()
}
function list(o: Record<string, unknown>, k: string, optional = false): string[] {
  const v = o[k]
  if (v == null && optional) return []
  if (!Array.isArray(v) || v.some(x => typeof x !== 'string')) throw Error(`${k} 需要字符串数组，例如 ["TypeScript"]。`)
  return (v as string[]).map(x => x.trim()).filter(Boolean)
}
function rows<T>(v: unknown, label: string, read: (o: Record<string, unknown>) => T) {
  if (!Array.isArray(v)) throw Error(`${label} 需要数组。`)
  return v.map((x, i) => {
    try { return read(record(x, label)) } catch (e) { throw Error(`${label} 第 ${i + 1} 项：${(e as Error).message}`) }
  })
}
// Only remove commas outside quoted strings; JD text may itself contain ",]" or escaped quotes.
function noTrailingCommas(s: string) {
  let out = '', quoted = false, escape = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (!quoted && c === ',') {
      let j = i + 1
      while (j < s.length && /\s/.test(s[j])) j++
      if (s[j] === ']' || s[j] === '}') continue
    }
    out += c
    if (escape) escape = false
    else if (quoted && c === '\\') escape = true
    else if (c === '"') quoted = !quoted
  }
  return out
}
function candidates(text: string): string[] {
  const out: string[] = []
  let start = 0, depth = 0, quoted = false, escape = false
  // Only emit whole top-level containers: a job inside a broken batch is never a standalone JD.
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (!depth) {
      if (c === '[' || c === '{') { start = i; depth = 1 }
      continue
    }
    if (escape) { escape = false; continue }
    if (quoted && c === '\\') { escape = true; continue }
    if (c === '"') { quoted = !quoted; continue }
    if (quoted) continue
    if (c === '[' || c === '{') depth++
    if ((c === ']' || c === '}') && --depth === 0) out.push(text.slice(start, i + 1))
  }
  return out
}
function extract<T>(text: string, roots: readonly ('[' | '{')[], read: (value: unknown) => T): T {
  const blocks = [...text.matchAll(/```(?:json)?[ \t]*\r?\n?([\s\S]*?)```/gi)].map(m => m[1])
  const parts = [...new Set([...blocks, text].flatMap(candidates))]
  let validation = '', batchError = ''
  for (const root of roots) {
    if (root === '{' && batchError) throw Error(batchError)
    for (const part of parts) {
      if (part[0] !== root) continue
      let v: unknown
      try { v = JSON.parse(noTrailingCommas(part)) } catch { continue }
      try { return read(v) } catch (e) {
        const message = (e as Error).message
        validation ||= message
        if (Array.isArray(v) && (!v.length || v.some(object))) batchError ||= message
      }
    }
  }
  const expected = roots.length > 1 ? '岗位数组 [ … ] 或单个岗位对象 { … }' : '对象 { … }'
  throw Error(validation || `没有找到完整的 JSON ${expected}，请检查引号、括号或是否复制完整。`)
}
export function readJob(o: Record<string, unknown>, aliases: Dict = {}, mode: ReadMode = 'ai'): JobInput {
  const salaryText = str(o, 'salaryText')
  return { title: str(o, 'title', true), company: str(o, 'company'), city: str(o, 'city'), salaryText,
    ...salary(salaryText, o.salaryMin, o.salaryMax), experience: experience(str(o, 'experience')),
    education: str(o, 'education'), companySize: str(o, 'companySize'), roleTag: str(o, 'roleTag') || '未分类',
    source: str(o, 'source') || '手动采集', ...skillPair(list(o, 'requiredSkills', mode === 'ai'), list(o, 'bonusSkills', mode === 'ai'), aliases),
    highlights: list(o, 'highlights', true) }
}
export function parseJobs(text: string, aliases: Dict = {}) {
  return extract(text, ['[', '{'], v => {
    const jobs = rows(Array.isArray(v) ? v : [v], '岗位', o => readJob(o, aliases))
    if (!jobs.length) throw Error('岗位数组为空，请至少提供一条 JD。')
    return jobs
  })
}
function readTopic(o: Record<string, unknown>, mode: ReadMode): Topic {
  const raw = str(o, 'priority', true), priority = priorities.find(v => v === raw)
  if (!priority) throw Error('priority 只能是 core、important 或 bonus。')
  return { skill: str(o, 'skill', true), priority, description: str(o, 'description', true), keyPoints: list(o, 'keyPoints', mode === 'ai'), resources: list(o, 'resources', mode === 'ai') }
}
function readProject(o: Record<string, unknown>, mode: ReadMode): Project {
  const raw = str(o, 'difficulty', true), difficulty = difficulties.find(v => v === raw)
  if (!difficulty) throw Error('difficulty 只能是 入门、进阶 或 高薪亮点。')
  return { name: str(o, 'name', true), difficulty, description: str(o, 'description', true), skillsCovered: list(o, 'skillsCovered', mode === 'ai'),
    deliverables: list(o, 'deliverables', mode === 'ai'), resumeHighlight: str(o, 'resumeHighlight', true) }
}
export function readPlan(v: unknown, mode: ReadMode = 'ai'): PlanInput {
  const o = record(v, '路线')
  if (mode === 'backup') {
    for (const field of ['targetRole', 'targetSalary']) if (typeof o[field] !== 'string') throw Error(`${field} 需要文本，未指定时可填空字符串。`)
  }
  const phases = rows(o.phases, 'phases', p => {
    const topics = rows(mode === 'ai' ? p.topics ?? [] : p.topics, 'topics', t => readTopic(t, mode))
    const projects = rows(mode === 'ai' ? p.projects ?? [] : p.projects, 'projects', t => readProject(t, mode))
    if (!topics.length && !projects.length) throw Error('阶段至少要包含一个知识点或项目。')
    return { name: str(p, 'name', true), duration: str(p, 'duration', true), goal: str(p, 'goal', true), topics, projects }
  })
  if (!phases.length) throw Error('phases 至少需要一个阶段。')
  return { title: str(o, 'title', true), targetRole: str(o, 'targetRole'), targetSalary: str(o, 'targetSalary'), summary: str(o, 'summary', true), phases }
}
export const parsePlan = (text: string) => extract(text, ['{'], readPlan)
