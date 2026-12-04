import { describe, expect, it } from 'vitest'
import { emptyBook, type Job } from '../src/core/model'
import { parseCards } from '../src/core/parse'
import { frequent, knows, monthly, selectJobs, skills, toggle } from '../src/core/skills'

const a='岗位：前端工程师\n薪资：25-40K\n干嘛的：给用户做小程序。\n要学：TS、Vue3、TypeScript'
const b='岗位名称: 平台工程师\n薪资范围: 30K\n工作内容: 维护容器集群。\n需要学: k8s，Docker'
const [one]=parseCards(a),[two]=parseCards(b)
describe('四行人话',()=>{
  it('reads a single job without showing a schema',()=>expect(one).toEqual({title:'前端工程师',salaryText:'25-40K',summary:'给用户做小程序。',skills:['TypeScript','Vue 3']}))
  it.each(['\n===\n','\n\n','\n','===','\r\n \r\n'])('splits adjacent jobs with %j',sep=>expect(parseCards(a+sep+b)).toEqual([one,two]))
  it('accepts Markdown, English colons, aliases and chatter',()=>{
    expect(parseCards('好的，整理如下：\n```text\n===\n**岗位名称：** 平台工程师\n**薪资范围**: 30K\n> 工作内容：维护容器集群。\n- 技能：k8s、Docker\n===\n```\n希望对你有用！')).toEqual([two])
  })
  it('handles wrapped duties and bulleted skill lists',()=>expect(parseCards('岗位: 工程师\n干嘛的: 做接口。\n维护部署。\n要学:\n- C++\n- CI/CD\n以上是整理结果。')[0]).toMatchObject({summary:'做接口。维护部署。',skills:['C++','CI/CD']}))
  it('drops entire boilerplate sentences without cutting real duties',()=>expect(parseCards('岗位：产品\n工作内容：和运营沟通退款异常。完成领导安排的其他工作。')[0].summary).toBe('和运营沟通退款异常。'))
  it('does not invent omitted fields',()=>expect(parseCards('岗位：测试岗')[0]).toEqual({title:'测试岗',salaryText:'',summary:'',skills:[]}))
  it.each(['','好的，以下是整理结果','岗位：\n薪资：30K','[]','[{"title":"A"},','岗位：\n岗位：B'])('rejects incomplete text %j',s=>expect(()=>parseCards(s)).toThrow())
  it('silently imports old arrays in a fenced reply',()=>expect(parseCards('如下：\n```json\n[{"title":"岗","salaryMin":18,"salaryMax":24,"requiredSkills":["TS"],"bonusSkills":["Vue3"],"highlights":["做门户。"]}]\n```')[0]).toEqual({title:'岗',salaryText:'18-24K',skills:['TypeScript','Vue 3'],summary:'做门户。'}))
  it('rejects a bad record instead of half-saving the batch',()=>expect(()=>parseCards('[{"title":"A"},{"title":"B","requiredSkills":"TS"}]')).toThrow())
})
describe('一份岗位只算一次',()=>{
  it.each([['15-25K',20],['25K·13薪',25],['25k-40k',32.5],['1.5万至2万/月',17.5],['12000-18000元/月',15],['年薪24-36万',25],['200元/天',4.35],['20–22千',21],
    ['面议',null],['',null],['35-10K',null],['0K',null],['13薪',null],['20K/时',null],['30K以上',null]] as const)('calculates %s', (s,n)=>expect(monthly(s)).toBe(n))
  it('normalizes aliases, deduplicates case and strips noise',()=>expect(skills('TS、TypeScript，Vue3;k8s、SpringBoot、团队协作、沟通能力、CI/CD、C++、Figma、figma')).toEqual(['TypeScript','Vue 3','Kubernetes','Spring Boot','CI/CD','C++','Figma']))
  it('preserves a technical use of communication',()=>expect(skills('串口通信、沟通协议、责任心、未注明')).toEqual(['串口通信','沟通协议']))
  const jobs:Job[]=[{...one,id:'a',createdAt:'2025-03-01',skills:['TS','TypeScript','Vue3']},{...two,id:'b',createdAt:'2025-02-01',skills:['TypeScript','k8s']},{...two,title:'运维',salaryText:'面议',id:'c',createdAt:'2025-04-01',skills:['TS']}]
  const book={...emptyBook(),jobs}
  it('sorts by monthly midpoint, undetermined last',()=>expect(selectJobs(jobs,'','salary').map(j=>j.id)).toEqual(['a','b','c']))
  it('sorts by collection date without mutating the source',()=>{expect(selectJobs(jobs,'','date').map(j=>j.id)).toEqual(['c','a','b']);expect(jobs[0].id).toBe('a')})
  it('searches summaries, titles and skill aliases',()=>{expect(selectJobs(jobs,'容器','date')).toHaveLength(2);expect(selectJobs(jobs,'运维','date')).toHaveLength(1);expect(selectJobs(jobs,'TS','date')).toHaveLength(3)})
  it('counts distinct cards, skips unknown salaries in the mean',()=>{const first=frequent(book)[0];expect(first.name).toBe('TypeScript');expect(first.jobs).toHaveLength(3);expect(first.paid).toBe(2);expect(first.mean).toBe(31.3)})
  it('returns null when all salaries are unknown',()=>expect(frequent({...book,jobs:[jobs[2]]})[0].mean).toBeNull())
  it('mastery toggles globally without removing jobs',()=>{const b=toggle(book,'TypeScript');expect(knows(b,'typescript')).toBe(true);expect(frequent(b,true).map(x=>x.name)).not.toContain('TypeScript');expect(frequent(b)).toHaveLength(3);expect(toggle(b,'typescript').mastered).toEqual([])})
})
