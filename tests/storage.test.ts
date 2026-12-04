import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyBook, refs, stamp } from '../src/core/model'
import { readBook, restore, textBackup } from '../src/core/backup'
import { dbName, loadBook, persist } from '../src/core/storage'

const job={...stamp({title:'前端',salaryText:'20K',summary:'做网页。',skills:['TypeScript']}),imageId:'attached'}
const item={imageId:'queued',createdAt:job.createdAt}, book={...emptyBook(),jobs:[job],inbox:[item],mastered:['TypeScript']}
const v1={version:1,jobs:[{...job,requiredSkills:['ts'],bonusSkills:['Vue3'],highlights:['写页面','做表单'],summary:undefined,isSample:false}],plans:[],aliases:{},mastered:['ts'],activePlan:null,theme:'dark'}
afterEach(()=>vi.unstubAllGlobals())
describe('严格备份与非破坏升级',()=>{
  it('migrates jobs, timestamps and mastered skills but not routes',()=>{const b=readBook(v1,true);expect(b.jobs[0]).toMatchObject({id:job.id,createdAt:job.createdAt,title:'前端',summary:'写页面；做表单',skills:['TypeScript','Vue 3']});expect(b.mastered).toEqual(['TypeScript']);expect(b.theme).toBe('dark');expect(b).not.toHaveProperty('plans')})
  it('retains existing legacy aliases in persisted skills',()=>expect(readBook({...v1,aliases:{'自研库':'工具'},jobs:[{...v1.jobs[0],requiredSkills:['自研库']}]}).jobs[0].skills).toContain('工具'))
  it('does not silently accept invalid types in retired v1 fields',()=>expect(()=>readBook({...v1,jobs:[{...v1.jobs[0],company:14}]})).toThrow())
  it('only local snapshots may carry image references',()=>{expect(readBook(book,true).jobs[0].imageId).toBe('attached');expect(readBook(book).jobs[0].imageId).toBeUndefined();expect(readBook(book).inbox).toEqual([])})
  it('backup contains no screenshots, links to blobs or credentials',()=>{const backup=textBackup({...book,vision:{token:'secret'}} as typeof book);expect(JSON.stringify(backup)).not.toMatch(/secret|attached|queued|imageId|vision|inbox/);expect(readBook(backup).jobs).toHaveLength(1)})
  it('restore keeps the local inbox and photos for matching IDs only',()=>{const restored=restore(book,readBook(textBackup(book)));expect([...refs(restored)].sort()).toEqual(['attached','queued']);expect([...refs(restore(book,emptyBook()))]).toEqual(['queued'])})
  it.each([null,{...book,version:42},{...book,mastered:'TS'},{...book,theme:'black'},{...book,jobs:[job,job]},{...book,jobs:[{...job,skills:'TS'}]},{...book,jobs:[{...job,createdAt:'bad'}]},{...book,inbox:[{}]},{...v1,plans:[{}]},{...v1,activePlan:'missing'},{...v1,jobs:[{...v1.jobs[0],requiredSkills:null}]}])('rejects malformed records atomically',input=>expect(()=>readBook(input)).toThrow())
  it('rejects malformed fallback data rather than replacing it with an empty book',async()=>{
    vi.stubGlobal('indexedDB',undefined);vi.stubGlobal('localStorage',{getItem:()=>'{',setItem:vi.fn()})
    await expect(loadBook()).rejects.toThrow();expect(localStorage.setItem).not.toHaveBeenCalled()
  })
  it('text-only fallback upgrades on write without touching the original v1 snapshot',async()=>{
    const data=new Map([[`${dbName}:backup-store`,JSON.stringify({at:1,data:v1})]])
    vi.stubGlobal('indexedDB',undefined);vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v)})
    const {book:b,pictures}=await loadBook();expect(pictures).toBe(false);expect(b.jobs[0].id).toBe(job.id)
    await persist(b,{...b,theme:'light'});expect((await loadBook()).book.theme).toBe('light')
    expect(JSON.parse(data.get(`${dbName}:backup-store`)!)).toEqual({at:1,data:JSON.parse(JSON.stringify(v1))})
    await expect(persist(b,b,[{id:'p',full:new Blob(),thumb:new Blob()}])).rejects.toThrow()
  })
})
