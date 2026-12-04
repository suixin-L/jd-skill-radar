import { describe, expect, it } from 'vitest'
import { compare, grade, groups, median, rank } from '../src/core/stats'
import { emptyBank, stampJob } from '../src/core/model'
import { readJob } from '../src/core/parse'
import { extractionPrompt, roadmapPrompt, textParts } from '../src/core/prompts'
import { loadSample } from '../src/data/samples'

const make=(title:string,pay:string,exp:string,req:string[],bonus:string[])=>stampJob(readJob({title,salaryText:pay,experience:exp,requiredSkills:req,bonusSkills:bonus,roleTag:'研发'}))
const jobs=[make('甲','10K','应届',['Git'],['TS']),make('乙','15K','1-3年',['TS'],['Docker']),make('丙','25K','5-10年',['TS','Docker'],['Git']),make('丁','35K','10年以上',['Docker'],[]),make('戊','面议','经验不限',['TS'],[])]
describe('岗位统计',()=>{
  it('按岗位去重，必备优先，占比分母为所有选中岗位，均薪排除未知值',()=>{
    const rows=rank([{...jobs[0],bonusSkills:['TypeScript','Git','TS','TypeScript']},...jobs.slice(1)])
    const git=rows.find(x=>x.name==='Git')!,ts=rows.find(x=>x.name==='TypeScript')!
    expect(git.required).toBe(1);expect(git.bonus).toBe(1);expect(git.total).toBe(2);expect(git.rate).toBe(.4)
    expect(ts.total).toBe(4);expect(ts.mean).toBeCloseTo((10+15+25)/3);expect(ts.grade).toBe('核心必备')
  })
  it.each([[5,0,10,'核心必备'],[2,1,10,'高频重要'],[1,3,10,'高频加分'],[0,2,10,'细分扩展'],[0,0,0,'细分扩展']])('分级 %s,%s/%s', (r,b,n,g)=>expect(grade(Number(r),Number(b),Number(n))).toBe(g))
  it('奇偶样本中位数，未知绝不按零算',()=>{expect(median(jobs)).toBe(20);expect(median(jobs.slice(0,3))).toBe(15);expect(median([jobs[4]])).toBeNull()})
  it('三种薪资分档及边界',()=>{expect(groups(jobs,'salary',0).map(g=>g.jobs.length)).toEqual([0,1,3]);expect(groups(jobs,'salary',1).map(g=>g.jobs.length)).toEqual([1,1,2]);expect(groups(jobs,'salary',2).map(g=>g.jobs.length)).toEqual([2,1,1])})
  it('最高减最低计算百分点，不除以最低档；为空不伪造零',()=>{
    const d=compare(jobs,'salary',1);expect(d.jumps[0]).toMatchObject({name:'Docker',delta:1,counts:[0,1,2]});expect(d.excluded).toBe(1)
    expect(compare(jobs,'salary',0).available).toBe(false);expect(compare(jobs,'salary',0).jumps).toEqual([])
  })
  it('经验组排除不限并隐藏空组，对应最低和最高非空组计算',()=>{
    const d=compare(jobs,'experience');expect(d.bins.map(g=>g.name)).toEqual(['在校/应届 & 1年以内','1-3年','5年以上'])
    expect(d.jumps.find(r=>r.name==='Docker')!.delta).toBe(1);expect(d.excluded).toBe(1);expect(compare([jobs[0]],'experience').available).toBe(false)
  })
})
describe('发送给 AI 的统计是实际选中方向的原始计数',()=>{
  const topEntries = (prompt: string, kind: '必备' | '加分') =>
    prompt.split('\n').find(line => line.startsWith(`${kind}技能 Top `))!.split('）：')[1].split('；')
  it('路线词包含精确分母、跃迁、掌握以及选填条件',()=>{
    const b=emptyBank();b.jobs=[...jobs,{...jobs[0],roleTag:'另一个方向',requiredSkills:['无关技能']}];b.mastered=['Go']
    const prompt=roadmapPrompt(b,'研发','25K','8','六周')
    for(const word of ['样本量 5 条','TypeScript [核心必备] 3/5 (60.00%)','Docker +100.00 个百分点','0/1 → 2/2','已掌握：Go','8 小时','六周','25K'])expect(prompt).toContain(word)
    expect(prompt).not.toContain('无关技能')
  })
  it('文本包含两条岗位及已有词表',()=>{const b=emptyBank();b.jobs=jobs;expect(textParts('甲\n---\n乙')).toEqual(['甲','乙'])
    const prompt=extractionPrompt(b,2,'研发','甲\n---\n乙');for(const s of ['2 个岗位','JD #2\n乙','TypeScript','单个标准 JSON 数组','bonusSkills'])expect(prompt).toContain(s)
  })
  it('两榜按各自次数降序；平票按总数，保留分级与两个精确占比',()=>{
    const b=emptyBank();b.jobs=[
      {...jobs[0],requiredSkills:['A','B'],bonusSkills:['C','D']},
      {...jobs[1],requiredSkills:['A','C'],bonusSkills:['B']},
      {...jobs[2],requiredSkills:['A','C'],bonusSkills:['B']},
      {...jobs[3],requiredSkills:['B'],bonusSkills:['D']}, {...jobs[4],requiredSkills:[],bonusSkills:[]}
    ]
    const prompt=roadmapPrompt(b,'研发','','','')
    expect(topEntries(prompt,'必备')).toEqual([
      'A [核心必备] 3/5 (60.00%)，总出现 3/5 (60.00%)','B [高频重要] 2/5 (40.00%)，总出现 4/5 (80.00%)','C [高频重要] 2/5 (40.00%)，总出现 3/5 (60.00%)'
    ])
    expect(topEntries(prompt,'加分')).toEqual([
      'B [高频重要] 2/5 (40.00%)，总出现 4/5 (80.00%)','D [高频加分] 2/5 (40.00%)，总出现 2/5 (40.00%)','C [高频重要] 1/5 (20.00%)，总出现 3/5 (60.00%)'
    ])
    expect(prompt).toContain('"additionalProperties":false')
  })
  it('真实前端演示：低于旧阈值的 Vue 3 和微前端都进入对应榜单',()=>{
    const prompt=roadmapPrompt(loadSample(emptyBank(),'前端开发'),'前端开发','','','')
    expect(topEntries(prompt,'必备')[0]).toBe('TypeScript [核心必备] 9/12 (75.00%)，总出现 12/12 (100.00%)')
    expect(topEntries(prompt,'必备')).toContain('Vue 3 [高频重要] 5/12 (41.67%)，总出现 6/12 (50.00%)')
    expect(topEntries(prompt,'加分')).toContain('微前端 [细分扩展] 3/12 (25.00%)，总出现 3/12 (25.00%)')
  })
  it('分别限制 15 和 10 条，只有该类别零计数时才输出“无”',()=>{
    const b=emptyBank(), names=Array.from({length:20},(_,i)=>`S${i}`)
    b.jobs=[{...jobs[0],requiredSkills:names,bonusSkills:names.map(n=>`${n}B`)}]
    const both=roadmapPrompt(b,'研发','','','')
    expect(topEntries(both,'必备')).toHaveLength(15);expect(topEntries(both,'加分')).toHaveLength(10)
    b.jobs[0].requiredSkills=[]
    expect(topEntries(roadmapPrompt(b,'研发','','',''),'必备')).toEqual(['无'])
    b.jobs[0].requiredSkills=names;b.jobs[0].bonusSkills=[]
    expect(topEntries(roadmapPrompt(b,'研发','','',''),'加分')).toEqual(['无'])
  })
})
