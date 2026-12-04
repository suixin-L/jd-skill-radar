import type { Book, Job } from './model'

export const key = (s: string) => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
const names: Record<string, string[]> = {
  TypeScript: ['ts'], JavaScript: ['js', 'ecmascript'], 'Vue 3': ['vue3', 'vue 3.x', 'vue.js', 'vuejs'],
  'Vue 2': ['vue2'], React: ['react.js', 'reactjs'], 'Node.js': ['nodejs', 'node js'], Kubernetes: ['k8s'],
  'Spring Boot': ['springboot', 'spring-boot'], 'Spring Cloud': ['springcloud'], PostgreSQL: ['postgres'],
  Docker: [], HTML: ['html5'], CSS: ['css3'], Git: [], MySQL: [], Java: [], SQL: [], Python: [],
  RAG: ['检索增强生成'], Redis: [], FastAPI: [], LangChain: [], 'CI/CD': ['cicd'], Figma: []
}
const aliases = new Map(Object.entries(names).flatMap(([name, other]) => [name, ...other].map(n => [key(n), name] as const)))
const fluff = /抗压|沟通(?:能力|技巧)|团队(?:协作|合作|精神|意识)|责任(?:心|感)|学习(?:能力|意愿)|自我驱动|自驱力|吃苦耐劳|积极主动|热爱技术|执行力|良好.{0,3}表达|teamwork|communication skills|hardworking/i
export function skills(value: string | string[]) {
  const seen = new Map<string, string>()
  for (const item of (Array.isArray(value) ? value : [value]).flatMap(v => v.split(/[、，,；;|｜\n]+/))) {
    const clean = item.normalize('NFKC').replace(/^[\s*•`]+|[\s`。]+$/g, '').replace(/^[-–]\s+/, '').trim()
    if (!clean || fluff.test(clean) || /^(?:无|暂无|未提及|未注明|无要求|不限|无特殊要求|N\/A|-)$/i.test(clean)) continue
    const name = aliases.get(key(clean)) ?? clean
    if (!seen.has(key(name))) seen.set(key(name), name)
  }
  return [...seen.values()]
}
// All comparable figures are monthly, in thousands of yuan. Extra salary months are not base pay.
export function monthly(text: string): number | null {
  const s = key(text).replace(/[\s,]/g, '').replace(/[~～–—至到]/g, '-')
  if (!s || /面议|待定|保密|以上|以下|起薪|\/时|时薪|美元|美金|\$/.test(s)) return null
  const match = s.match(/(?:^|月薪|年薪|年包|日薪|每天|每日|约|人民币|￥|¥)(\d+(?:\.\d+)?)(k|千|万|元)?(?:-(\d+(?:\.\d+)?)(k|千|万|元)?)?/)
  if (!match) return null
  const [, a, u, b, v] = match
  if (s.slice((match.index ?? 0) + match[0].length).startsWith('-')) return null
  const factor = (unit: string | undefined, n: number) => unit === '万' ? 10 : unit === 'k' || unit === '千' ? 1 : unit === '元' || n >= 1000 || /日薪|\/天|每天|每日/.test(s) ? .001 : NaN
  const low = +a * factor(u || v, +a), high = +(b ?? a) * factor(v || u, +(b ?? a))
  if (!Number.isFinite(low + high) || low <= 0 || high < low) return null
  const unit = /年薪|年包|\/年/.test(s) ? 1 / 12 : /日薪|\/天|\/日|每天|每日/.test(s) ? 21.75 : 1
  return Math.round((low + high) / 2 * unit * 100) / 100
}
export const knows = (book: Book, name: string) => book.mastered.some(s => key(s) === key(name))
export function toggle(book: Book, name: string): Book {
  return { ...book, mastered: knows(book, name) ? book.mastered.filter(s => key(s) !== key(name)) : [...book.mastered, name] }
}
export function selectJobs(jobs: Job[], query: string, order: 'date' | 'salary') {
  const q = key(query), alias = key(skills(query)[0] ?? query)
  return jobs.filter(j => [j.title, j.summary, ...j.skills].some(v => key(v).includes(q)) || j.skills.some(v => key(v) === alias))
    .sort((a, b) => (order === 'salary' ? (monthly(b.salaryText) ?? -1) - (monthly(a.salaryText) ?? -1) : 0)
      || Date.parse(b.createdAt) - Date.parse(a.createdAt))
}
export function frequent(book: Book, unlearned = false) {
  const groups = new Map<string, { name: string; jobs: Job[]; sum: number; paid: number }>()
  for (const job of book.jobs) {
    const pay = monthly(job.salaryText)
    for (const name of skills(job.skills)) {
      if (unlearned && knows(book, name)) continue
      const k = key(name), g = groups.get(k) ?? { name, jobs: [], sum: 0, paid: 0 }
      g.jobs.push(job)
      if (pay !== null) { g.sum += pay; g.paid++ }
      groups.set(k, g)
    }
  }
  return [...groups.values()].map(g => ({ ...g, mean: g.paid ? Math.round(g.sum / g.paid * 10) / 10 : null }))
    .sort((a, b) => b.jobs.length - a.jobs.length || a.name.localeCompare(b.name, 'zh-CN'))
}
