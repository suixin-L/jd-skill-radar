export const experiences = ['在校/应届', '1年以内', '1-3年', '3-5年', '5-10年', '10年以上', '经验不限'] as const
export type Experience = typeof experiences[number]
export type Dict = Record<string, string>
export type Theme = 'light' | 'dark' | 'system'
export type Salary = { salaryMin: number | null; salaryMax: number | null; salaryMid: number | null }
export interface JobInput extends Salary {
  title: string; company: string; city: string; salaryText: string; experience: Experience
  education: string; companySize: string; roleTag: string; source: string
  requiredSkills: string[]; bonusSkills: string[]; highlights: string[]
}
export interface Job extends JobInput { id: string; isSample: boolean; createdAt: string }
export type Priority = 'core' | 'important' | 'bonus'
export type Difficulty = '入门' | '进阶' | '高薪亮点'
export interface Topic { skill: string; priority: Priority; description: string; keyPoints: string[]; resources: string[] }
export interface Project { name: string; difficulty: Difficulty; description: string; skillsCovered: string[]; deliverables: string[]; resumeHighlight: string }
export interface Phase { name: string; duration: string; goal: string; topics: Topic[]; projects: Project[] }
export interface PlanInput { title: string; targetRole: string; targetSalary: string; summary: string; phases: Phase[] }
export interface Plan extends PlanInput { id: string; isSample: boolean; done: string[] }
export interface Bank { version: 1; jobs: Job[]; plans: Plan[]; mastered: string[]; aliases: Dict; theme: Theme; activePlan: string | null }
export const emptyBank = (): Bank => ({ version: 1, jobs: [], plans: [], mastered: [], aliases: {}, theme: 'system', activePlan: null })
export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
export const stampJob = (job: JobInput): Job => ({ ...job, id: uid(), isSample: false, createdAt: new Date().toISOString() })
export const stampPlan = (plan: PlanInput): Plan => ({ ...plan, id: uid(), isSample: false, done: [] })
export const taskKey = (phase: number, kind: 'topic' | 'project', index: number) => `${phase}:${kind}:${index}`
export function taskKeys(plan: PlanInput) {
  return plan.phases.flatMap((p, i) => [...p.topics.map((_, j) => taskKey(i, 'topic', j)), ...p.projects.map((_, j) => taskKey(i, 'project', j))])
}
