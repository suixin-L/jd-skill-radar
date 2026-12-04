import { describe, expect, it } from 'vitest'
import { parseJobs, parsePlan } from '../src/core/parse'
import { duplicates } from '../src/core/normalize'
import { jobShape, planShape } from '../src/core/prompts'
import { emptyBank, stampJob, stampPlan, taskKeys } from '../src/core/model'
import { validateBank } from '../src/core/storage'
import { clearSamples, loadSample, sampleSets } from '../src/data/samples'

describe('AI JSON 回填', () => {
  it('从解释、Markdown 和尾逗号中还原数据，保留字符串中的符号', () => {
    const raw='说明 [参考]\n```json\n[{"title":"研发 [,] 与 \\"JSON\\"","company":"甲","salaryText":"1.5-2.5万","requiredSkills":["TS",],"bonusSkills":["k8s",],},]\n```\n结束'
    const [j]=parseJobs(raw); expect(j.title).toBe('研发 [,] 与 "JSON"'); expect(j.salaryMid).toBe(20)
    expect(j.requiredSkills).toEqual(['TypeScript']);expect(j.bonusSkills).toEqual(['Kubernetes'])
  })
  it('跳过前言中的其他括号和错误候选', () => expect(parseJobs(`参考 ["示意"] 然后 数据如下 ${JSON.stringify([jobShape])} 结束`)[0].title).toBe(jobShape.title))
  it('一个岗位无效则拒绝整批，不悄悄导入一半', () => expect(()=>parseJobs(JSON.stringify([jobShape,{...jobShape,requiredSkills:'TS'}]))).toThrow(/第 2 项.*requiredSkills/))
  it.each([undefined,null])('岗位缺省或 null 的技能和亮点收敛为空数组 (%s)', v => {
    const fields={title:'单条',requiredSkills:v,bonusSkills:v,highlights:v}
    for (const root of [fields,[fields]]) expect(parseJobs(JSON.stringify(root))).toMatchObject([{title:'单条',requiredSkills:[],bonusSkills:[],highlights:[]}])
  })
  it('单对象也支持前后话、代码块、尾逗号，内层技能数组不是 JD 批次',()=>{
    const text='说明 ["示意"]\n```json\n{"title":"单条 JD","requiredSkills":["TS",],"bonusSkills":null,}\n```\n结束'
    expect(parseJobs(text)).toMatchObject([{title:'单条 JD',requiredSkills:['TypeScript'],bonusSkills:[],highlights:[]}])
  })
  it('即使单对象先出现，后面有效的岗位数组仍优先',()=>{
    expect(parseJobs('```json\n{"title":"示例"}\n```\n实际数据：[{"title":"甲"},{"title":"乙"}]').map(j=>j.title)).toEqual(['甲','乙'])
  })
  it.each(['requiredSkills','bonusSkills','highlights'])('字段 %s 的错误类型不受兜底影响',field=>{
    const bad={...jobShape,[field]:'TS'}
    expect(()=>parseJobs(JSON.stringify(bad))).toThrow(field)
    expect(()=>parseJobs(JSON.stringify([jobShape,bad]))).toThrow(new RegExp(`第 2 项.*${field}`))
  })
  it('截断批次即使包含一个完整岗位，也不能回退导入其成员',()=>{
    const job=JSON.stringify(jobShape)
    for(const text of [`[${job}`,`[${job},{"title":"截断"`,`\`\`\`json\n[${job},\n\`\`\``]) expect(()=>parseJobs(text)).toThrow(/完整/)
    expect(()=>parseJobs('{"company":"只有公司","requiredSkills":[]}')).toThrow(/title/)
  })
  it('空数组、缺失岗位名和截断内容给出错误', () => {
    expect(()=>parseJobs('[]')).toThrow(/为空/);expect(()=>parseJobs('[{}]')).toThrow(/title/);expect(()=>parseJobs('[{"title":')).toThrow(/完整/)
  })
  it('检测已有岗位与批内重复，但允许同公司不同薪资', () => {
    const [j]=parseJobs(JSON.stringify([jobShape])), k={...j,title:'新岗位'}
    expect(duplicates([j,k,{...k,company:` ${k.company} `},{...k,salaryText:'30-40K'}],[j])).toEqual([true,false,true,false])
  })
  it('外部 JD 不能伪造演示和已掌握标记',()=> {
    const [j]=parseJobs(JSON.stringify([{...jobShape,isSample:true,id:'sample',mastered:true}]))
    expect(stampJob(j).isSample).toBe(false);expect(stampJob(j).id).not.toBe('sample')
  })
})
describe('路线与整库恢复', () => {
  it('解析含前后话、Markdown 及嵌套尾逗号的路线', () => {
    const text=JSON.stringify(planShape).replace(/}\]\}$/, '},],}')
    const p=parsePlan(`为你准备了：\n\`\`\`json\n${text}\n\`\`\`\n祝顺利`)
    expect(p.title).toBe(planShape.title);expect(taskKeys(p)).toEqual(['0:topic:0','0:project:0'])
  })
  it.each(['priority','difficulty'])('校验枚举 %s', k => {
    const p=structuredClone(planShape)
    if(k==='priority')p.phases[0].topics[0].priority='maybe';else p.phases[0].projects[0].difficulty='随意'
    expect(()=>parsePlan(JSON.stringify(p))).toThrow(k)
  })
  it('拒绝空阶段和类型错误的资源清单',()=> {
    expect(()=>parsePlan(JSON.stringify({...planShape,phases:[]}))).toThrow('phases')
    const p=structuredClone(planShape);Object.assign(p.phases[0].topics[0],{resources:'错误'})
    expect(()=>parsePlan(JSON.stringify(p))).toThrow('resources')
  })
  it.each([undefined,null,''])('空的目标方向和薪资 %s 均规范为空字符串',v=>{
    expect(parsePlan(JSON.stringify({...planShape,targetRole:v,targetSalary:v}))).toMatchObject({targetRole:'',targetSalary:''})
  })
  it.each(['targetRole','targetSalary'])('目标字段 %s 拒绝数字和对象',field=>{
    for(const bad of [0,{}])expect(()=>parsePlan(JSON.stringify({...planShape,[field]:bad}))).toThrow(field)
  })
  it.each([undefined,null])('纯知识点或纯项目阶段接受空缺的对侧任务与细分清单 (%s)',v=>{
    const phase=planShape.phases[0]
    const topic={...phase.topics[0],keyPoints:v,resources:v}, project={...phase.projects[0],skillsCovered:v,deliverables:v}
    const plan=parsePlan(JSON.stringify({...planShape,phases:[{...phase,topics:[topic],projects:v},{...phase,topics:v,projects:[project]}]}))
    expect(plan.phases[0]).toMatchObject({topics:[{keyPoints:[],resources:[]}],projects:[]})
    expect(plan.phases[1]).toMatchObject({topics:[],projects:[{skillsCovered:[],deliverables:[]}]})
    expect(()=>parsePlan(JSON.stringify({...planShape,phases:[{...phase,topics:v,projects:v}]}))).toThrow(/至少要包含/)
  })
  it.each(['topics','projects','keyPoints','resources','skillsCovered','deliverables'])('非空错误类型 %s 仍然拒绝',field=>{
    const p=structuredClone(planShape),ph=p.phases[0]
    const owner=field in ph ? ph : field in ph.topics[0] ? ph.topics[0] : ph.projects[0]
    Object.assign(owner,{[field]:'错误'})
    expect(()=>parsePlan(JSON.stringify(p))).toThrow(field)
  })
  it('同一字段 AI 可省略，但整库备份仍逐项使用原有严格校验',()=>{
    const bank=loadSample(emptyBank(),'前端开发')
    for (const field of ['requiredSkills','bonusSkills']) {
      expect(()=>validateBank({...bank,jobs:[{...bank.jobs[0],[field]:null}]})).toThrow(field)
    }
    for (const field of ['targetRole','targetSalary','topics','projects','keyPoints','resources','skillsCovered','deliverables']) {
      const p=structuredClone(bank.plans[0]),ph=p.phases[0]
      const owner=field in p ? p : field in ph ? ph : field in ph.topics[0] ? ph.topics[0] : ph.projects[0]
      Object.assign(owner,{[field]:undefined})
      expect(()=>validateBank({...bank,plans:[p]})).toThrow(field)
    }
    // highlights was optional in backups before AI imports became more lenient.
    expect(validateBank({...bank,jobs:[{...bank.jobs[0],highlights:null}]}).jobs[0].highlights).toEqual([])
  })
  it('完整往返保存路线选择、打卡、真实记录、词表和主题', () => {
    const b=loadSample(emptyBank(),'前端开发');b.plans[0].done=['0:topic:0'];b.theme='dark';b.aliases={'类型脚本':'TypeScript'};b.mastered=['TypeScript']
    expect(validateBank(JSON.parse(JSON.stringify(b)))).toEqual(b)
    expect(()=>validateBank({...b,version:5})).toThrow();expect(()=>validateBank({...b,plans:[{...b.plans[0],done:['99:topic:0']}]})).toThrow()
    expect(()=>validateBank({...b,jobs:[b.jobs[0],b.jobs[0]]})).toThrow(/ID/)
  })
})
describe('演示数据隔离', () => {
  it.each(sampleSets.map(s=>s.role))('%s 含 12–15 条有效 JD 和一份路线', role=>{
    const b=loadSample(emptyBank(),role);expect(b.jobs.length).toBeGreaterThanOrEqual(12);expect(b.jobs.length).toBeLessThanOrEqual(15)
    expect(b.jobs.every(j=>j.isSample && j.roleTag===role)).toBe(true);expect(parsePlan(JSON.stringify(b.plans[0])).phases.length).toBeGreaterThan(1)
    expect(loadSample(b,role)).toBe(b)
  })
  it('重复真实 JD 不复制为演示；清空时保留真实库、当前路线及打卡',()=>{
    let b=emptyBank();const real=stampJob(sampleSets[0].jobs[0]), p=stampPlan(parsePlan(JSON.stringify(planShape)));p.done=['0:topic:0']
    b={...b,jobs:[real],plans:[p],activePlan:p.id,mastered:['React']}
    const loaded=loadSample(b,'前端开发');expect(loaded.jobs).toHaveLength(12)
    expect(clearSamples(loaded)).toEqual(b)
  })
})
