import { useRef, useState } from 'react'
import { ChevronDown, Download, Monitor, Moon, Pencil, ShieldCheck, Sun, Trash2, Upload } from 'lucide-react'
import { readBook, restore, textBackup } from '../core/backup'
import { jsonDownload } from '../core/media'
import type { Book, Job } from '../core/model'
import { blankVision, saveVision, zhipu } from '../core/vision'
import { Tags } from './Collection'
import { day, message, Modal, Picture, useBook } from './shared'

export function Detail({job}:{job:Job}) {
  const {change,open,close,notify,preview}=useBook(), [ask,confirm]=useState(false)
  return <Modal title="岗位详情" close={close}><div className="modal-body detail">
    <div className="card-top"><time>{day(job)} 收藏</time><span className="salary">{job.salaryText||'薪资未注明'}</span></div><h3>{job.title}</h3>
    <h4>干嘛的</h4><p>{job.summary||'还没写工作内容。'}</p><h4>需要学啥</h4>{job.skills.length?<Tags names={job.skills}/>:<p className="muted">未注明</p>}
    {job.imageId&&<button className="detail-photo" aria-label="全屏查看原截图" onClick={()=>preview({id:job.imageId})}><Picture id={job.imageId} thumb/><span>查看原截图</span></button>}
    {ask?<div className="confirm"><p>删除「{job.title}」和它的附图？</p><button className="secondary" onClick={()=>confirm(false)}>保留</button><button className="danger-link" onClick={()=>void change(b=>({...b,jobs:b.jobs.filter(j=>j.id!==job.id)})).then(()=>{close();notify('已删除收藏。')}).catch(e=>notify(message(e)))}>确认删除</button></div>:
    <div className="details-actions"><button className="primary" onClick={()=>open({type:'edit',id:job.id})}><Pencil size={16}/>编辑岗位</button><button className="quiet" onClick={()=>confirm(true)}><Trash2 size={16}/>删除</button></div>}</div></Modal>
}
export function Settings() {
  const {book,change,vision,setVision,close,notify}=useBook(), [v,setV]=useState({...vision}), [error,setError]=useState(''), [restoreBook,setRestore]=useState<Book|null>(null)
  const file=useRef<HTMLInputElement>(null)
  function setEndpoint(base:string,model=v.model) {
    setV({...v,base,model,token:base.trim()===v.base.trim()?v.token:''})
  }
  async function read(f?:File) {
    setError('');setRestore(null);if(!f)return
    try {setRestore(readBook(JSON.parse(await f.text())))}catch(e){setError(e instanceof SyntaxError?'备份文件不是有效的 JSON，未改动原收藏。':message(e))}
  }
  return <Modal title="设置" close={close}><div className="modal-body settings">
    <section><h3>外观</h3><div className="mode-tabs">{([['system','跟随系统',Monitor],['light','浅色',Sun],['dark','深色',Moon]] as const).map(([id,label,Icon])=><button key={id} aria-pressed={book.theme===id} onClick={()=>void change(b=>({...b,theme:id})).catch(e=>notify(message(e)))}><Icon size={16}/>{label}</button>)}</div></section>
    <section><h3>收藏备份</h3><p className="helper">只备份岗位文字、已会技能和主题，不含原图、待整理截图或 API Key。</p>
      <div className="settings-actions"><button className="secondary" onClick={()=>void jsonDownload(textBackup(book),'高薪岗位收藏本.json').then(notify).catch(e=>setError(message(e)))}><Download size={16}/>导出备份</button>
      <button className="secondary" onClick={()=>file.current?.click()}><Upload size={16}/>恢复备份</button></div>
      <input type="file" ref={file} hidden aria-label="选择备份文件" accept=".json,application/json" onChange={e=>{void read(e.target.files?.[0]);e.target.value=''}}/>
      {restoreBook&&<div className="confirm"><p>用备份里的 {restoreBook.jobs.length} 个岗位替换当前 {book.jobs.length} 个？待整理截图及同一岗位的附图会保留，其余岗位附图会删除。</p>
        <button className="secondary" onClick={()=>setRestore(null)}>取消</button><button className="text-action" onClick={()=>void change(b=>restore(b,restoreBook)).then(()=>{setRestore(null);notify('已恢复文字备份。')}).catch(e=>setError(message(e)))}>确认恢复</button></div>}</section>
    <details><summary>视觉 AI <small>可选</small><ChevronDown size={16}/></summary><div className="fields">
      <p className="helper">配置后，安卓分享进来的截图会直接发到下方服务。密钥仅保存在本机；留空不影响其他功能。</p>
      <button className="preset" onClick={()=>setEndpoint(zhipu.base,zhipu.model)}>填入智谱 GLM-4V-Flash 预设</button>
      <label>Base URL<input type="url" spellCheck={false} value={v.base} onChange={e=>setEndpoint(e.target.value)} placeholder="https://…/v1"/></label>
      <label>Model<input spellCheck={false} value={v.model} onChange={e=>setV({...v,model:e.target.value})} placeholder="视觉模型名"/></label>
      <label>API Key<input type="password" autoComplete="off" spellCheck={false} value={v.token} onChange={e=>setV({...v,token:e.target.value})} placeholder="未配置"/></label>
      <div className="settings-actions"><button className="secondary" onClick={()=>{try{const next={base:v.base.trim(),model:v.model.trim(),token:v.token.trim()};saveVision(next);setVision(next);setError('');notify('已保存模型设置。')}catch(e){setError(message(e))}}}>保存配置</button>
      <button className="quiet" onClick={()=>{try{const next=blankVision();saveVision(next);setVision(next);setV(next);setError('');notify('已清除模型配置。')}catch(e){setError(message(e))}}}>清除配置</button></div></div></details>
    {error&&<p className="error" role="alert">{error}</p>}<small className="local-note"><ShieldCheck size={15}/>收藏默认只在本机保存</small>
  </div></Modal>
}
