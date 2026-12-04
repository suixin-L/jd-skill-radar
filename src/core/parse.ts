import { object, type Draft } from './model'
import { skills } from './skills'

export const prompt = `帮我整理这张（或这几张）招聘截图，每个岗位严格按下面 4 行纯文本格式回复，用大白话写，不要废话套话，不要输出 JSON：
===
岗位：xxx
薪资：xx-xxK
干嘛的：用一两句大白话说明这岗位每天具体做什么
要学：技能1、技能2、技能3
===
截图里没有的信息写“未注明”，不要猜测。`
const labels: Record<string, keyof Draft> = {
  岗位:'title', 岗位名称:'title', 岗位名:'title', 职位:'title', 职位名称:'title',
  薪资:'salaryText', 薪资范围:'salaryText', 薪酬:'salaryText', 工资:'salaryText', 月薪:'salaryText',
  干嘛的:'summary', 工作内容:'summary', 岗位职责:'summary', 工作职责:'summary', 职责:'summary',
  要学:'skills', 需要学:'skills', 需要学啥:'skills', 需要学习:'skills', 技能:'skills', 技能要求:'skills', 技能清单:'skills'
}
const header = new RegExp(`^(?:第?\\d+[.、)）]\\s*)?(${Object.keys(labels).join('|')})\\s*[：:]\\s*(.*)$`)
const wrong = () => Error('没有读到完整的岗位。请粘贴包含“岗位：岗位名”的整理文字。')
function plainSummary(s: string) {
  const filler=/^(?:完成(?:上级|领导)(?:交办|安排)的?(?:其他|其它)?(?:工作|任务)|负责(?:其他|其它|日常)相关工作|(?:具有?|具备)?(?:良好|较强)的?(?:沟通能力|团队合作精神))$/
  return (s.match(/[^。！？；\n]+[。！？；]?/g)??[]).map(v=>v.trim()).filter(v=>!filler.test(v.replace(/[。！？；]$/,''))).join('')
}
export function legacyDraft(o: unknown): Draft {
  if (!object(o) || typeof o.title !== 'string' || !o.title.trim()) throw wrong()
  function strings(v: unknown) {
    if (v == null) return []
    if (!Array.isArray(v) || !v.every(s => typeof s === 'string')) throw Error('技能或说明格式不对，请重新复制整段文字。')
    return v as string[]
  }
  function text(v: unknown) { if (v == null) return ''; if (typeof v !== 'string') throw wrong(); return v.trim() }
  const salaryText = text(o.salaryText) || (typeof o.salaryMin === 'number' && typeof o.salaryMax === 'number' ? `${o.salaryMin}-${o.salaryMax}K` : '')
  return { title: o.title.trim(), salaryText, summary: text(o.summary) || strings(o.highlights).slice(0, 2).join('；'),
    skills: skills([...strings(o.skills), ...strings(o.requiredSkills), ...strings(o.bonusSkills)]) }
}
export function parseCards(input: string): Draft[] {
  const out: Draft[] = []
  let row: Record<keyof Draft, string> | null = null, last: keyof Draft | undefined
  function finish() { if (row) { if (!row.title.trim()) throw wrong(); out.push({ ...row, summary:plainSummary(row.summary), skills: skills(row.skills) }); row = null }; last = undefined }
  for (const line of input.replace(/={3,}/g, '\n===\n').split(/\r?\n/)) {
    const raw = line.trim()
    const s = raw.replace(/^\s*(?:[>#*•-]+\s*)+/, '').replace(/\*\*|__/g, '').trim()
    if (/^(?:={3,}|-{3,}|```.*)$/.test(raw)) { finish(); continue }
    if (!s) { last = undefined; continue }
    const m = s.match(header)
    if (m) {
      const field = labels[m[1]]
      if (field === 'title') { finish(); row = { title:'', salaryText:'', summary:'', skills:'' } }
      if (row) { row[field] = m[2].trim(); last = field }
    } else if (row && last && !/^(?:以上|希望|如果|如需|需要我|备注[：:]|祝你|以下|好的|我可以)/.test(s)) {
      if (last === 'summary' && !/^[\w\u4e00-\u9fff]{1,10}[：:]/.test(s)) row.summary += (row.summary ? ' ' : '') + s
      if (last === 'skills' && /^(?:[-*•]|\d+[.、])\s*/.test(raw)) row.skills += '、' + s.replace(/^\d+[.、]\s*/, '')
    } else last = undefined
  }
  finish()
  if (out.length) return out
  const start = input.indexOf('['), end = input.lastIndexOf(']')
  if (start >= 0 && end > start) {
    let data: unknown
    try { data = JSON.parse(input.slice(start, end + 1)) } catch { throw wrong() }
    if (Array.isArray(data) && data.length) return data.map(legacyDraft)
  }
  throw wrong()
}
