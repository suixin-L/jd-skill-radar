import { useMemo, useState } from 'react'
import { ArrowDownUp, ArrowUpRight, BookmarkPlus, Check, ChevronDown, ChevronRight, Circle, Image, Plus, Search, Share2, Trash2, X } from 'lucide-react'
import type { Job } from '../core/model'
import { frequent, knows, selectJobs, toggle } from '../core/skills'
import { sharePhoto } from '../core/media'
import { getPhoto } from '../core/storage'
import { day, IconButton, message, Picture, useBook } from './shared'

export function Tags({names}:{names:string[]}) {
  const {book,change,notify}=useBook()
  return <div className="tags">{names.map(name=>{const on=knows(book,name)
    return <button key={name} aria-pressed={on} className={'tag'+(on?' known':'')} title={on?'标为待学':'标为已会'}
      onClick={()=>void change(b=>toggle(b,name)).catch(e=>notify(message(e)))}>{on && <Check size={13}/>} {name}</button>})}</div>
}
export function JobCard({job}:{job:Job}) {
  const {open,preview}=useBook()
  return <article className="job-card">
    <div className="card-top"><time dateTime={job.createdAt}>{day(job)} 收藏</time><span className="salary">{job.salaryText||'薪资未注明'}</span></div>
    <h2><button className="card-link" onClick={()=>open({type:'detail',id:job.id})}>{job.title}<ArrowUpRight size={16}/></button></h2>
    <div className="card-content"><span className="caption">干嘛的</span><p>{job.summary||'还没写工作内容。'}</p>
      <div className="card-foot"><div><span className="caption">需要学啥</span>{job.skills.length?<Tags names={job.skills}/>:<p className="muted">未注明</p>}</div>
      {job.imageId&&<button className="thumb" aria-label={`查看${job.title}的原截图`} onClick={()=>preview({id:job.imageId})}><Picture id={job.imageId} thumb/><span className="photo-mark"><Image size={12}/></span></button>}</div></div>
  </article>
}
function Inbox() {
  const {book,change,open,preview,notify}=useBook(), [expanded,setExpanded]=useState(false), [remove,setRemove]=useState('')
  if(!book.inbox.length)return null
  return <section className="inbox"><button className="inbox-switch" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}><Image size={19}/><b>待整理截图</b><span>{book.inbox.length}</span>{expanded?<ChevronDown size={17}/>:<ChevronRight size={17}/>}</button>
    {expanded&&book.inbox.map((p,i)=><div key={p.imageId} className="inbox-item">
      <button className="thumb" aria-label={`查看待整理截图 ${i+1}`} onClick={()=>preview({id:p.imageId})}><Picture id={p.imageId} thumb/></button>
      <button className="inbox-organize" onClick={()=>open({type:'add',inbox:p.imageId})}>整理截图 <ChevronRight size={14}/></button>
      <IconButton icon={Share2} label="分享给其他应用" onClick={()=>void getPhoto(p.imageId).then(b=>{if(!b)throw Error('截图无法读取。');return sharePhoto(b)}).then(notify).catch(e=>notify(message(e)))}/>
      {remove===p.imageId?<button className="danger-link" onClick={()=>void change(b=>({...b,inbox:b.inbox.filter(x=>x.imageId!==p.imageId)})).then(()=>setRemove('')).catch(e=>notify(message(e)))}>确认删除</button>:
        <IconButton icon={Trash2} label="删除待整理截图" onClick={()=>setRemove(p.imageId)}/>}
    </div>)}</section>
}
export function Collection() {
  const {book,open}=useBook(), [query,setQuery]=useState(''), [order,setOrder]=useState<'date'|'salary'>('date')
  const visible=useMemo(()=>selectJobs(book.jobs,query,order),[book.jobs,query,order])
  return <><div className="page-heading"><h1>岗位收藏</h1>
    {!!book.jobs.length&&<button className="primary" onClick={()=>open({type:'add'})}><Plus size={18}/>收藏岗位</button>}</div>
    <Inbox/>
    {!!book.jobs.length&&<><div className="tools"><label className="search"><Search size={18}/><input type="search" aria-label="搜索收藏" placeholder="搜岗位、技能或职责" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button aria-label="清除搜索" onClick={()=>setQuery('')}><X size={16}/></button>}</label>
      <label className="sort"><ArrowDownUp size={16}/><select aria-label="收藏排序" value={order} onChange={e=>setOrder(e.target.value as typeof order)}><option value="date">收藏时间</option><option value="salary">薪资从高到低</option></select><ChevronDown size={14}/></label></div>
    <div className="list-meta"><span>{query?'搜索结果':'全部收藏'}</span><span>{visible.length} 个岗位</span></div></>}
    {!book.jobs.length?<div className="empty-home"><img src={`${import.meta.env.BASE_URL}notebook.svg`} alt="" width="210" height="150"/><p>看到想去的岗位，先收在这里。</p>
      <button className="primary" onClick={()=>open({type:'add'})}><Plus size={19}/>收藏第一个岗位</button></div>:
      visible.length?<div className="cards">{visible.map(j=><JobCard key={j.id} job={j}/>)}</div>:
      <div className="simple-empty"><Search/><p>没找到匹配的岗位。</p><button className="secondary" onClick={()=>setQuery('')}>清除搜索</button></div>}
  </>
}
export function Skills() {
  const {book,change,notify,open}=useBook(), [only,setOnly]=useState(false), [expanded,setExpanded]=useState('')
  const rows=useMemo(()=>frequent(book,only),[book,only])
  return <><div className="page-heading"><h1>最常要学</h1></div>
    <div className="skills-toolbar"><span>{rows.length} 项技能</span><label className="switch"><input type="checkbox" checked={only} onChange={e=>setOnly(e.target.checked)}/><i/>只看我还没学会的</label></div>
    {!rows.length?<div className="simple-empty"><BookmarkPlus/><p>{only?'没有待学技能。':'收藏岗位后，常见技能会出现在这里。'}</p>{!book.jobs.length&&<button className="secondary" onClick={()=>open({type:'add'})}>收藏岗位</button>}</div>:
      <div className="skill-list">{rows.map((r,i)=><section className="skill-block" key={r.name}><div className="skill-row"><button className="skill-toggle" aria-expanded={expanded===r.name} onClick={()=>setExpanded(expanded===r.name?'':r.name)}>
        <span className="rank">{String(i+1).padStart(2,'0')}</span><span><b>{r.name}</b><small>{r.jobs.length} 个岗位要求 <span>·</span> {r.mean===null?'均薪未注明':`均薪 ${r.mean}K`}</small></span><ChevronDown size={16}/></button>
        <button className={'learn'+(knows(book,r.name)?' known':'')} aria-label={`${r.name} 我已会`} aria-pressed={knows(book,r.name)} onClick={()=>void change(b=>toggle(b,r.name)).catch(e=>notify(message(e)))}>{knows(book,r.name)?<Check size={17}/>:<Circle size={16}/>}我已会</button></div>
        {expanded===r.name&&<div className="expanded-jobs">{r.jobs.map(j=><JobCard key={j.id} job={j}/>)}</div>}</section>)}</div>}</>
}
