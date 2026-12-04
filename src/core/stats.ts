import { type Job } from './model'
import { key } from './normalize'

export const presets = [
  { name: '初级档', cuts: [10, 15] }, { name: '社招通用档', cuts: [15, 25] }, { name: '高薪进阶档', cuts: [20, 35] }
] as const
export type Dimension = 'salary' | 'experience'
export type Grade = '核心必备' | '高频重要' | '高频加分' | '细分扩展'
export interface Stat { name: string; required: number; bonus: number; total: number; rate: number; grade: Grade; mean: number | null; jobs: Job[] }
export const percent = (rate: number) => `${Number((rate * 100).toFixed(1))}%`
export const kMoney = (n: number | null) => n === null ? '暂无' : `${Number(n.toFixed(1))}K`
export function median(jobs: Job[]) {
  const numbers = jobs.flatMap(j => j.salaryMid === null ? [] : [j.salaryMid]).sort((a, b) => a - b)
  const m = Math.floor(numbers.length / 2)
  return !numbers.length ? null : (numbers[m] + numbers[Math.floor((numbers.length - 1) / 2)]) / 2
}
export function grade(req: number, bonus: number, n: number): Grade {
  if (n && req / n >= .5) return '核心必备'
  if (n && bonus / n >= .3 && bonus > req) return '高频加分'
  return n && (req + bonus) / n >= .3 ? '高频重要' : '细分扩展'
}
export function rank(jobs: Job[]): Stat[] {
  const map = new Map<string, { name: string; required: number; bonus: number; jobs: Job[]; sum: number; known: number }>()
  for (const j of jobs) {
    const seen = new Set<string>()
    for (const kind of ['required', 'bonus'] as const) {
      for (const name of (kind === 'required' ? j.requiredSkills : j.bonusSkills)) {
        const id = key(name)
        if (seen.has(id)) continue
        seen.add(id)
        const r = map.get(id) ?? { name, required: 0, bonus: 0, jobs: [], sum: 0, known: 0 }
        r[kind]++; r.jobs.push(j)
        if (j.salaryMid !== null) { r.sum += j.salaryMid; r.known++ }
        map.set(id, r)
      }
    }
  }
  return [...map.values()].map(r => ({ ...r, total: r.jobs.length, rate: r.jobs.length / jobs.length,
    mean: r.known ? r.sum / r.known : null, grade: grade(r.required, r.bonus, jobs.length) }))
    .sort((a, b) => b.total - a.total || b.required - a.required || a.name.localeCompare(b.name, 'zh-CN'))
}
export interface Group { name: string; jobs: Job[] }
export function groups(jobs: Job[], dimension: Dimension, preset = 1): Group[] {
  if (dimension === 'salary') {
    const [a, b] = (presets[preset] ?? presets[1]).cuts
    const groups = [`<${a}K`, `${a}-${b}K`, `${b}K+`].map(name => ({ name, jobs: [] as Job[] }))
    for (const job of jobs) if (job.salaryMid !== null) groups[job.salaryMid < a ? 0 : job.salaryMid < b ? 1 : 2].jobs.push(job)
    return groups
  }
  const keys = [['在校/应届', '1年以内'], ['1-3年'], ['3-5年'], ['5-10年', '10年以上']]
  return ['在校/应届 & 1年以内', '1-3年', '3-5年', '5年以上'].map((name, i) => ({ name, jobs: jobs.filter(j => keys[i].includes(j.experience)) })).filter(g => g.jobs.length)
}
export function compare(jobs: Job[], dimension: Dimension, preset = 1) {
  const bins = groups(jobs, dimension, preset)
  const maps = bins.map(g => new Map(rank(g.jobs).map(s => [key(s.name), s.total])))
  const names = rank(bins.flatMap(g => g.jobs)).map(s => s.name)
  const available = bins.length > 1 && bins[0].jobs.length > 0 && bins[bins.length - 1].jobs.length > 0
  const rows = names.map(name => {
    const counts = maps.map(m => m.get(key(name)) ?? 0)
    const rates = counts.map((c, i) => bins[i].jobs.length ? c / bins[i].jobs.length : 0)
    return { name, counts, rates, delta: available ? rates[rates.length - 1] - rates[0] : null }
  })
  const jumps = rows.filter(x => x.delta !== null && x.delta > 0).sort((a, b) => b.delta! - a.delta! || b.counts.at(-1)! - a.counts.at(-1)!)
  return { bins, rows, jumps, available, excluded: jobs.length - bins.reduce((n, b) => n + b.jobs.length, 0) }
}
