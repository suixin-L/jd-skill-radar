import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { X, type LucideIcon } from 'lucide-react'
import type { Book, Job, Photo } from '../core/model'
import { getPhoto } from '../core/storage'
import type { Vision } from '../core/vision'

export type Screen = { type:'add'; inbox?:string; scan?:boolean; auto?:boolean } | { type:'edit'|'detail'; id:string } | { type:'settings' }
export type Preview = { id?:string; blob?:Blob }
export interface Notebook {
  book:Book; vision:Vision; setVision:(v:Vision)=>void; pictures:boolean
  change:(fn:(b:Book)=>Book, photos?:Photo[])=>Promise<void>
  open:(s:Screen)=>void; close:()=>void; preview:(p:Preview)=>void; notify:(s:string)=>void
}
export const Context=createContext<Notebook | null>(null)
export const useBook=()=>useContext(Context)!
export const message=(e:unknown)=>e instanceof Error ? e.message : '操作未完成，请重试。'
export const day=(j:Pick<Job,'createdAt'>)=>new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(j.createdAt))
export function IconButton({icon:Icon,label,onClick,disabled}:{icon:LucideIcon;label:string;onClick:()=>void;disabled?:boolean}) {
  return <button type="button" className="icon-button" aria-label={label} title={label} onClick={onClick} disabled={disabled}><Icon size={20}/></button>
}
export function Modal({title,children,close,full=false}:{title:string;children:ReactNode;close:()=>void;full?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null), label=useId()
  useEffect(()=>{const d=ref.current!; d.showModal(); return ()=>d.close()},[])
  return <dialog ref={ref} className={full?'modal full':'modal'} aria-labelledby={label}
    onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current){const r=ref.current!.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}}}>
    <header className="modal-head"><h2 id={label}>{title}</h2><IconButton icon={X} label="关闭" onClick={close}/></header>{children}</dialog>
}
export function Picture({id,blob,thumb=false,alt='岗位原截图'}:Preview & {thumb?:boolean;alt?:string}) {
  const [src,setSrc]=useState(''), [error,setError]=useState(false)
  const slot=useRef<HTMLSpanElement>(null), [near,setNear]=useState(!thumb||typeof IntersectionObserver==='undefined')
  useEffect(()=>{
    if(!thumb||near||!slot.current)return
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setNear(true);observer.disconnect()}},{rootMargin:'200px'})
    observer.observe(slot.current);return()=>observer.disconnect()
  },[near,thumb])
  useEffect(()=>{let live=true, url=''
    setSrc('');setError(false)
    if(thumb&&!near)return
    void (blob ? Promise.resolve(blob) : id ? getPhoto(id,thumb) : Promise.resolve(undefined)).then(b=>{
      if(!live)return
      if(b){url=URL.createObjectURL(b);setSrc(url)}else setError(true)
    }).catch(()=>{if(live)setError(true)})
    return ()=>{live=false;if(url)URL.revokeObjectURL(url)}
  },[id,blob,thumb,near])
  const content=src ? <img src={src} alt={alt}/> : <span className="image-placeholder">{!thumb && (error?'截图无法读取':'读取中…')}</span>
  return thumb ? <span className="picture-slot" ref={slot}>{content}</span> : content
}
