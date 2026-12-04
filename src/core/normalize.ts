import { experiences, type Bank, type Dict, type Experience, type JobInput, type Salary } from './model'

const rounded = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
function range(a?: number | null, b?: number | null): Salary {
  if (a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0 || a > b)
    return { salaryMin: null, salaryMax: null, salaryMid: null }
  return { salaryMin: rounded(a), salaryMax: rounded(b), salaryMid: rounded((a + b) / 2) }
}
export function salary(text: string, min?: unknown, max?: unknown): Salary {
  const s = text.normalize('NFKC').toLowerCase().replace(/\s|,/g, '').replace(/[－–—~～至]/g, '-')
  if (/面议|保密|待定/.test(s)) return range()
  if (s && !/年薪|\/年|年包|\/时|小时/.test(s)) {
    const match = s.match(/(\d+(?:\.\d+)?)(万|千|k|元)?(?:-(\d+(?:\.\d+)?)(万|千|k|元)?)?/)
    if (match) {
      const [, lo, unitLo, hi, unitHi] = match
      const daily = /(?:\/天|\/日|每天|每日|日薪|一天)/.test(s)
      const factor = (u?: string) => u === '万' ? 10 : u === 'k' || u === '千' ? 1 : u === '元' || daily ? 0.001 : NaN
      const mult = daily ? 21.75 : 1
      const result = range(Number(lo) * factor(unitLo || unitHi) * mult, Number(hi ?? lo) * factor(unitHi || unitLo) * mult)
      if (result.salaryMid !== null) return result
    }
  }
  return range(typeof min === 'number' ? min : null, typeof max === 'number' ? max : null)
}
export function experience(raw: string): Experience {
  const numerals: Record<string, string> = { 零:'0',一:'1',二:'2',两:'2',三:'3',四:'4',五:'5',六:'6',七:'7',八:'8',九:'9',十:'10' }
  const s = raw.normalize('NFKC').replace(/\s/g, '').replace(/[~～—–至到]/g, '-')
    .replace(/([一二三四五六七八九]?)十([一二三四五六七八九]?)/g, (_, a: string, b: string) => String((a ? Number(numerals[a]) : 1)*10 + (b ? Number(numerals[b]) : 0)))
    .replace(/[零一二两三四五六七八九]/g, c => numerals[c])
  if (experiences.includes(s as Experience)) return s as Experience
  if (/不限|无要求|无经验要求|不要求/.test(s)) return '经验不限'
  if (/实习|应届|在校|校招|毕业生/.test(s)) return '在校/应届'
  if (/1年以内|不满1年|少于1年|不足1年|无经验|^0-1/.test(s)) return '1年以内'
  const n = Number(s.match(/\d+(?:\.\d+)?/)?.[0])
  if (!Number.isFinite(n) || n < 0) return '经验不限'
  return n < 1 || /1年以下/.test(s) ? '1年以内' : n < 3 ? '1-3年' : n < 5 ? '3-5年' : n < 10 ? '5-10年' : '10年以上'
}
export const key = (s: string) => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
const base: Dict = Object.fromEntries(Object.entries({
  'TypeScript': ['ts', 'typescript'], 'JavaScript': ['js', 'javascript', 'ecmascript'],
  'Vue 3': ['vue 3', 'vue3', 'vue.js', 'vuejs', 'vue 3.x'], 'Vue 2': ['vue2', 'vue 2'],
  'React': ['react', 'react.js', 'reactjs'], 'Node.js': ['nodejs', 'node.js', 'node js'],
  'Kubernetes': ['k8s', 'kubernetes'], 'Spring Boot': ['springboot', 'spring boot', 'spring-boot'],
  'Spring Cloud': ['springcloud', 'spring cloud'], 'Docker': ['docker'], 'PostgreSQL': ['postgres', 'postgresql'],
  'MySQL': ['mysql'], 'Redis': ['redis'], 'Git': ['git'], 'Java': ['java'], 'Python': ['python'],
  'RAG': ['rag', '检索增强生成'], 'LangChain': ['langchain'], 'FastAPI': ['fastapi'], 'SQL': ['sql'],
  'HTML': ['html', 'html5'], 'CSS': ['css', 'css3'], 'CI/CD': ['ci/cd', 'cicd']
}).flatMap(([canonical, names]) => names.map(n => [n, canonical])))
const fluff = /抗压|沟通(?!协议)|团队(协作|合作|精神|意识)|责任(心|感)|工作负责|学习能力|学习意愿|自我驱动|自驱力|吃苦耐劳|积极主动|热爱技术|执行力|良好.{0,3}表达|teamwork|communication skills|hardworking/i
export function skill(name: string, aliases: Dict = {}): string {
  let value = name.normalize('NFKC').trim().replace(/\s+/g, ' ')
  if (!value || fluff.test(value)) return ''
  const visited = new Set<string>()
  while (value) {
    const k = key(value)
    if (visited.has(k)) break
    visited.add(k)
    const next = (Object.hasOwn(aliases, k) ? aliases[k] : undefined) ?? (Object.hasOwn(base, k) ? base[k] : undefined)
    if (!next) break
    value = next
    if (key(value) === k) break
  }
  return fluff.test(value) ? '' : value
}
export const unique = (names: string[]) => [...new Map(names.filter(Boolean).map(n => [key(n), n])).values()]
export function skillPair(req: string[], bonus: string[], aliases: Dict) {
  const requiredSkills = unique(req.map(n => skill(n, aliases)))
  const required = new Set(requiredSkills.map(key))
  return { requiredSkills, bonusSkills: unique(bonus.map(n => skill(n, aliases))).filter(n => !required.has(key(n))) }
}
export const duplicateKey = (j: Pick<JobInput, 'title' | 'company' | 'salaryText'>) =>
  JSON.stringify([j.title, j.company, j.salaryText].map(s => key(s).replace(/\s/g, '')))
export function duplicates(batch: JobInput[], existing: JobInput[]) {
  const seen = new Set(existing.map(duplicateKey))
  return batch.map(j => { const id = duplicateKey(j); const duplicate = seen.has(id); seen.add(id); return duplicate })
}
export function mergeNames(bank: Bank, from: string, into: string): Bank {
  const a = skill(from, bank.aliases), b = skill(into, bank.aliases)
  if (!a || !b || key(a) === key(b)) throw Error('请选择两个不同的有效技能。')
  const aliases = { ...bank.aliases, [key(a)]: b, [key(from)]: b }
  return { ...bank, aliases, jobs: bank.jobs.map(j => ({ ...j, ...skillPair(j.requiredSkills, j.bonusSkills, aliases) })),
    mastered: unique(bank.mastered.map(n => skill(n, aliases))) }
}
