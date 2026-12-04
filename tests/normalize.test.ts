import { describe, expect, it } from 'vitest'
import { experience, mergeNames, salary, skill, skillPair } from '../src/core/normalize'
import { emptyBank, stampJob } from '../src/core/model'
import { readJob } from '../src/core/parse'
import { cropRect } from '../src/core/media'

describe('月薪统一为 K/月', () => {
  it.each([
    ['15-25K·14薪',15,25,20],['1.5-2.5万',15,25,20],['300-400元/天',6.53,8.7,7.61],
    ['１８～２４Ｋ·１３薪',18,24,21],['15k-25k',15,25,20],['1万-15K',10,15,12.5],
    ['日薪300元',6.53,6.53,6.53],['20K',20,20,20],['12,000-18,000元/月',12,18,15],
    ['面议',null,null,null],['薪资保密',null,null,null],['年薪30万',null,null,null],['',null,null,null]
  ])('%s', (s,min,max,mid) => expect(salary(String(s))).toEqual({salaryMin:min,salaryMax:max,salaryMid:mid}))
  it('清晰原文优先，缺失时才采用有效数值，不以 0 替代未知', () => {
    expect(salary('15-25K',1,2).salaryMid).toBe(20)
    expect(salary('',10,18).salaryMid).toBe(14)
    expect(salary('面议',10,18).salaryMid).toBeNull()
    expect(salary('',20,10).salaryMid).toBeNull()
  })
})
describe('经验、技能与同义词', () => {
  it.each([['应届毕业生','在校/应届'],['0-1年','1年以内'],['1 年以内','1年以内'],['1至3年','1-3年'],['3～5年','3-5年'],['5年及以上','5-10年'],['10年以上','10年以上'],['不限经验','经验不限'],['未知','经验不限']])('%s', (raw,want) => expect(experience(raw)).toBe(want))
  it.each([['三到五年','3-5年'],['工作经验十年以上','10年以上'],['十二年','10年以上'],['一年以内','1年以内']])('中文数字 %s', (raw,want) => expect(experience(raw)).toBe(want))
  it.each([['TS','TypeScript'],['Vue3','Vue 3'],['Vue.js','Vue 3'],['k8s','Kubernetes'],['SpringBoot','Spring Boot'],['Vue2','Vue 2'],['抗压能力强',''],['沟通良好',''],['良好的团队协作能力',''],['责任心强',''],['学习能力强','']])('%s', (raw,want) => expect(skill(raw)).toBe(want))
  it('必备优先，忽略同义词与大小写重复', () => expect(skillPair(['TS','typescript','学习能力强'], ['TypeScript','K8s','kubernetes'], {})).toEqual({requiredSkills:['TypeScript'],bonusSkills:['Kubernetes']}))
  it('合并历史岗位、已掌握状态及未来的别名链', () => {
    const bank = emptyBank(); bank.jobs = [stampJob(readJob({ title:'开发',requiredSkills:['TS'],bonusSkills:['类型系统'] }))]
    bank.mastered=['TypeScript']; const merged=mergeNames(bank,'TypeScript','类型系统')
    expect(merged.jobs[0].requiredSkills).toEqual(['类型系统']);expect(merged.jobs[0].bonusSkills).toEqual([])
    expect(merged.mastered).toEqual(['类型系统']);expect(skill('TS',merged.aliases)).toBe('类型系统')
    expect(()=>mergeNames(merged,'TS','类型系统')).toThrow()
  })
})
describe('裁边几何', () => {
  it('竖屏 8% / 11%，横屏和方图不裁', () => {
    expect(cropRect(400,1000,8,11)).toEqual({y:80,height:810})
    expect(cropRect(1000,400,8,11)).toEqual({y:0,height:400})
    expect(cropRect(400,400,30,30)).toEqual({y:0,height:400})
  })
})
