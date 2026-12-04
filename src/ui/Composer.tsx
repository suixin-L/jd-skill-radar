import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, Check, Clipboard, Copy, ImagePlus, Pencil, ScanLine, Trash2 } from 'lucide-react'
import { compress, copyText } from '../core/media'
import { stamp, type Draft, type Job, type Photo } from '../core/model'
import { parseCards, prompt } from '../core/parse'
import { skills } from '../core/skills'
import { getPhoto } from '../core/storage'
import { configured, recognize } from '../core/vision'
import { IconButton, message, Modal, Picture, useBook } from './shared'

type Mode='paste'|'manual'|'scan'
const modes=[['paste','粘贴文字',Clipboard],['manual','手动记',Pencil],['scan','截图识别',ScanLine]] as const
const toText=(d:Draft)=>`岗位：${d.title}\n薪资：${d.salaryText}\n干嘛的：${d.summary}\n要学：${d.skills.join('、')}`
export default function Composer({job,inbox,scan,auto}:{job?:Job;inbox?:string;scan?:boolean;auto?:boolean}) {
  const {vision,change,close,notify,preview,pictures}=useBook()
  const [mode,setMode]=useState<Mode>(job?'manual':scan?'scan':'paste'), [raw,setRaw]=useState(''), [copyOpen,setCopyOpen]=useState(false)
  const [title,setTitle]=useState(job?.title??''), [salary,setSalary]=useState(job?.salaryText??''), [summary,setSummary]=useState(job?.summary??''), [tags,setTags]=useState(job?.skills.join('、')??'')
  const [photo,setPhoto]=useState<Photo>(), [detached,detach]=useState(false), [target,setTarget]=useState(0)
  const [busy,setBusy]=useState(''), [error,setError]=useState(''), input=useRef<HTMLInputElement>(null), alive=useRef(true), abort=useRef<AbortController|null>(null)
  const source=detached?undefined:inbox??job?.imageId, imageId=photo?.id??source, hasKey=configured(vision)
  const parsed=useMemo(()=>{try{return {rows:parseCards(raw),error:''}}catch(e){return {rows:[] as Draft[],error:message(e)}}},[raw])
  const index=Math.min(target,Math.max(0,parsed.rows.length-1))
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;abort.current?.abort()}},[])
  async function identify() {
    if(!hasKey||!imageId)return
    const c=new AbortController();abort.current=c;setBusy('正在识别…');setError('')
    try {
      const file=photo?.full??await getPhoto(imageId)
      if(!file)throw Error('未找到截图。')
      const rows=await recognize(vision,file,c.signal)
      if(!alive.current||c.signal.aborted)return
      if(rows.length===1){const r=rows[0];setTitle(r.title);setSalary(r.salaryText);setSummary(r.summary);setTags(r.skills.join('、'));setMode('manual')}
      else {setRaw(rows.map(toText).join('\n===\n'));setMode('paste')}
    }catch(e){if(alive.current&&!c.signal.aborted)setError(message(e))}
    finally{if(alive.current)setBusy('')}
  }
  useEffect(()=>{if(auto)void identify()},[]) // An incoming image gets one automatic attempt, never a retry loop.
  async function choose(file?:File) {
    if(!file)return
    setBusy('处理截图…');setError('')
    try{const p=await compress(file);if(alive.current){setPhoto(p);detach(false)}}catch(e){if(alive.current)setError(message(e))}
    finally{if(alive.current)setBusy('')}
  }
  async function save(queueOnly=false) {
    if(busy)return
    setError('');setBusy('正在保存…')
    try{
      if(queueOnly){
        if(!imageId)throw Error('请先选一张截图。')
        await change(b=>b.inbox.some(p=>p.imageId===imageId)?b:{...b,inbox:[...b.inbox,{imageId,createdAt:new Date().toISOString()}]},photo?[photo]:[])
        notify('截图已放入待整理。')
      }else{
        const drafts=mode==='paste'?parsed.rows:[{title:title.trim(),salaryText:salary.trim(),summary:summary.trim(),skills:skills(tags)}]
        if(!drafts.length)throw Error(parsed.error)
        if(!drafts.every(d=>d.title))throw Error('请填写岗位名。')
        const jobs=drafts.map((d,i):Job=>({...stamp(d),...(job?{id:job.id,createdAt:job.createdAt}:{}),...(imageId&&i===(mode==='paste'?index:0)?{imageId}:{})}))
        await change(b=>({...b,jobs:job?b.jobs.map(j=>j.id===job.id?jobs[0]:j):[...jobs,...b.jobs],inbox:inbox&&imageId===inbox?b.inbox.filter(p=>p.imageId!==inbox):b.inbox}),photo?[photo]:[])
        notify(job?'已保存修改。':`已收藏 ${jobs.length} 个岗位。`)
      }
      if(alive.current)close()
    }catch(e){if(alive.current)setError(message(e))}finally{if(alive.current)setBusy('')}
  }
  return <Modal title={job?'编辑岗位':'收藏岗位'} close={close}><div className="modal-body">
    {!job&&<div className="mode-tabs" aria-label="收藏方式">{modes.map(([id,label,Icon])=><button key={id} aria-pressed={mode===id} disabled={!!busy} onClick={()=>{setMode(id);setError('')}}><Icon size={16}/>{label}</button>)}</div>}
    {mode==='paste'&&<><div className="form-heading"><label htmlFor="ai-text">AI 整理的文字</label><button className="text-action" onClick={async()=>{if(await copyText(prompt))notify('口令已复制，可以和截图一起发给 AI。');else setCopyOpen(!copyOpen)}}><Copy size={15}/>复制给 AI 的极简口令</button></div>
      {copyOpen&&<textarea aria-label="可手动复制的口令" value={prompt} readOnly onFocus={e=>e.target.select()}/>}
      <textarea id="ai-text" rows={6} value={raw} onChange={e=>setRaw(e.target.value)} placeholder={'岗位：前端开发工程师\n薪资：25-40K\n干嘛的：做用户每天打开的小程序。\n要学：TypeScript、Vue 3'}/>
      {!!parsed.rows.length&&<small className="parse-ok"><Check size={14}/>已读到 {parsed.rows.length} 个岗位</small>}</>}
    {mode==='manual'&&<div className="fields"><label>岗位名<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="如：前端开发工程师"/></label><label>薪资<input value={salary} onChange={e=>setSalary(e.target.value)} placeholder="如：25-40K"/></label>
      <label>干嘛的<textarea rows={2} value={summary} onChange={e=>setSummary(e.target.value)} placeholder="用一两句话记下每天做什么"/></label><label>要学的技能<input value={tags} onChange={e=>setTags(e.target.value)} placeholder="如：TS、Vue 3、Git"/></label></div>}
    {mode==='scan'&&<p className="helper">{hasKey?'选一张岗位截图，识别后确认即可收藏。':'未配置视觉模型。可以先存截图，或把整理好的文字粘回来。'}</p>}
    <input ref={input} hidden type="file" aria-label="选择原截图" accept="image/*" onChange={e=>{void choose(e.target.files?.[0]);e.target.value=''}}/>
    <div className="attachment">{imageId?<><button className="thumb" aria-label="查看附带截图" onClick={()=>preview({id:source,blob:photo?.full})}><Picture id={source} blob={photo?.thumb} thumb/></button>
      <button className="text-action" disabled={!!busy} onClick={()=>input.current?.click()}>更换截图</button>
      <IconButton icon={Trash2} label="移除附图" disabled={!!busy} onClick={()=>{setPhoto(undefined);detach(true)}}/></>:
      <button className="attach-button" disabled={!!busy||!pictures} onClick={()=>input.current?.click()}><ImagePlus size={20}/>{mode==='scan'?'选择岗位截图':'附一张原截图'}{mode!=='scan'&&<small>可选</small>}</button>}</div>
    {mode==='paste'&&imageId&&parsed.rows.length>1&&<label className="field">截图附到<select value={index} onChange={e=>setTarget(+e.target.value)}>{parsed.rows.map((r,i)=><option value={i} key={i}>{i+1}. {r.title}</option>)}</select></label>}
    {error&&<p className="error" role="alert">{error}</p>}
    <div className="form-actions">{mode==='scan'&&hasKey?<button className="primary" disabled={!!busy||!imageId} onClick={()=>void identify()}><Camera size={18}/>{busy||'自动识别'}</button>:
      <button className="primary" disabled={!!busy||(mode==='scan'?!imageId:mode==='paste'?!raw.trim():!title.trim())} onClick={()=>void save(mode==='scan')}><Check size={18}/>{busy||(mode==='scan'?'存到待整理':'保存')}</button>}
      {mode==='scan'&&hasKey&&!inbox&&<button className="secondary" disabled={!!busy||!imageId} onClick={()=>void save(true)}>稍后整理</button>}</div>
  </div></Modal>
}
