import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createPortal } from 'react-dom'
import { Capacitor } from '@capacitor/core'
import { Bookmark, Check, ListChecks, Settings as SettingsIcon } from 'lucide-react'
import { emptyBook, refs, type Book, type Photo } from './core/model'
import { loadBook, persist } from './core/storage'
import { readBook } from './core/backup'
import { compress } from './core/media'
import { configured, loadVision } from './core/vision'
import { receiveShares } from './core/incoming'
import { Collection, Skills } from './ui/Collection'
import Composer from './ui/Composer'
import { Detail, Settings } from './ui/Panels'
import { Context, IconButton, message, Modal, Picture, type Preview, type Screen } from './ui/shared'
import './styles.css'

const native=Capacitor.isNativePlatform()
if(!native && import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext)
  void navigator.serviceWorker.register(new URL('./sw.js',document.baseURI),{scope:'./'}).catch(()=>{})
function App(){
  const [book,setBook]=useState(emptyBook), current=useRef(book), writes=useRef(Promise.resolve())
  const [ready,setReady]=useState(false),[failure,setFailure]=useState(''),[pictures,setPictures]=useState(false),[persistent,setPersistent]=useState(true)
  const [vision,setVision]=useState(loadVision),[tab,setTab]=useState<'home'|'skills'>('home'),[screen,open]=useState<Screen|null>(null),[preview,view]=useState<Preview|null>(null)
  const [autoIds,setAutoIds]=useState<string[]>([]),[toast,setToast]=useState(''),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
  const [toastRoot,setToastRoot]=useState<Element|null>(null)
  const latest=useRef({tab,screen,preview,vision})
  useLayoutEffect(()=>{latest.current={tab,screen,preview,vision}},[tab,screen,preview,vision])
  useEffect(()=>{setToastRoot([...document.querySelectorAll('dialog[open]')].at(-1)??document.body)},[screen,preview])
  const notify=useCallback((s:string)=>{setToast(s);clearTimeout(timer.current);timer.current=setTimeout(()=>setToast(''),3800)},[])
  useEffect(()=>{let live=true
    void loadBook().then(r=>{if(live){current.current=r.book;setBook(r.book);setPictures(r.pictures);setPersistent(r.persistent);setReady(true)}}).catch(e=>{if(live)setFailure(message(e))})
    return ()=>{live=false}
  },[])
  const change=useCallback((fn:(b:Book)=>Book, photos:Photo[]=[]):Promise<void>=>{
    const task=writes.current.then(async()=>{const before=current.current,next=fn(before);if(next===before)return
      await persist(before,next,photos);current.current=next;setBook(next)})
    writes.current=task.catch(()=>{});return task
  },[])
  const close=useCallback(()=>{open(s=>s?.type==='edit'?{type:'detail',id:s.id}:null)},[])
  useEffect(()=>{
    const m=matchMedia('(prefers-color-scheme: dark)')
    const paint=()=>{const dark=book.theme==='dark'||(book.theme==='system'&&m.matches)
      document.documentElement.dataset.theme=dark?'dark':'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#191c20':'#f6f7f8')}
    paint();m.addEventListener('change',paint);return()=>m.removeEventListener('change',paint)
  },[book.theme])
  useEffect(()=>{
    if(!native)return
    let live=true
    const handle=import('@capacitor/app').then(({App:device})=>device.addListener('backButton',async()=>{
      if(!live)return
      const s=latest.current
      if(s.preview)view(null);else if(s.screen)close();else if(s.tab!=='home'){setTab('home');window.scrollTo(0,0)}
      else{await writes.current;await device.exitApp()}
    }))
    void handle.catch(()=>notify('未能连接安卓返回键。'))
    return()=>{live=false;void handle.then(h=>h.remove()).catch(()=>{})}
  },[close,notify])
  useEffect(()=>{
    if(!native||!ready)return
    return receiveShares(id=>refs(current.current).has(id),async(id,blob)=>{
      const p=await compress(blob,id)
      await change(b=>refs(b).has(id)?b:{...b,inbox:[...b.inbox,{imageId:id,createdAt:new Date().toISOString()}]},[p])
      if(configured(latest.current.vision))setAutoIds(ids=>[...ids,id])
      else{if(!latest.current.screen)setTab('home');notify('已收到截图，放在首页待整理。')}
    },notify)
  },[ready,change,notify])
  useEffect(()=>{
    if(screen||preview||!autoIds.length)return
    const [id,...rest]=autoIds;setAutoIds(rest)
    if(configured(vision)&&book.inbox.some(p=>p.imageId===id)){setTab('home');open({type:'add',inbox:id,scan:true,auto:true})}
  },[screen,preview,autoIds,book,vision])
  const selected=screen&&(screen.type==='edit'||screen.type==='detail')?book.jobs.find(j=>j.id===screen.id):undefined
  return <Context.Provider value={{book,vision,setVision,pictures,change,open,close,preview:view,notify}}>
    <header className="appbar"><div className="bar-inner"><div className="brand"><img src={`${import.meta.env.BASE_URL}icon-192.png`} width="34" height="34" alt=""/><strong>学啥雷达</strong><span>高薪岗位收藏本</span></div><IconButton icon={SettingsIcon} label="设置" onClick={()=>open({type:'settings'})} disabled={!ready}/></div></header>
    <main className="page">{!ready?<div className="simple-empty">{failure?<><p role="alert">{failure}</p><p>原数据未被覆盖。可选有效备份恢复。</p><input aria-label="修复本地收藏" type="file" accept=".json" onChange={async e=>{
      const f=e.target.files?.[0];if(!f)return;try{const b=readBook(JSON.parse(await f.text()));if(!window.confirm(`用 ${b.jobs.length} 个备份岗位恢复？`))return;await change(()=>b);setReady(true);setFailure('')}catch(err){setFailure(message(err))}}}/></>:'正在打开收藏本…'}</div>:
      <>{!persistent&&<p className="error">本机存储不可用，收藏无法保存。</p>}{tab==='home'?<Collection/>:<Skills/>}</>}</main>
    <nav className="bottom" aria-label="主导航"><div>{([['home','岗位收藏',Bookmark],['skills','最常要学',ListChecks]] as const).map(([id,label,Icon])=>
      <button key={id} aria-current={id===tab?'page':undefined} onClick={()=>{setTab(id);window.scrollTo(0,0)}}><Icon size={21}/><span>{label}</span></button>)}</div></nav>
    {screen?.type==='settings'&&<Settings/>}{screen?.type==='detail'&&selected&&<Detail job={selected}/>}
    {screen?.type==='add'&&<Composer key={screen.inbox??'new'} inbox={screen.inbox} auto={screen.auto} scan={screen.scan}/>}
    {screen?.type==='edit'&&selected&&<Composer key={selected.id} job={selected}/>}
    {preview&&<Modal title="原截图" full close={()=>view(null)}><div className="preview"><Picture {...preview}/></div></Modal>}
    {toast&&toastRoot&&createPortal(<div className="toast" role="status"><Check size={16}/>{toast}</div>,toastRoot)}
  </Context.Provider>
}
createRoot(document.getElementById('root')!).render(<App/>)
