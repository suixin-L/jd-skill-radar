import { createContext, useContext, useEffect, useId, useMemo, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { ArrowDownToLine, Check, ChevronDown, Code2, Braces, Database, FlaskConical, Layers3, Network, Plus, X, type LucideIcon } from 'lucide-react'
import type { Bank } from '../core/model'
import type { StoreMode } from '../core/storage'
import { sampleSets, loadSample } from '../data/samples'

export type Tab = 'collect' | 'skills' | 'compare' | 'roadmap'
export type Panel = 'library' | 'settings' | 'merge' | 'samples' | null
export type ImagePreview = { url: string; name: string }
export interface RadarContext {
  bank: Bank; change: (fn: (b: Bank) => Bank) => void; notify: (msg: string) => void; open: (p: Panel) => void
  store: StoreMode; native: boolean; offline: boolean; installReady: boolean; installed: boolean; install: () => void
}
export const Radar = createContext<RadarContext | null>(null)
export const useRadar = () => useContext(Radar)!
export const asset = (name: string) => `${import.meta.env.BASE_URL}${name}`
export function Button({ icon: Icon, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: LucideIcon }) {
  return <button type="button" className={`btn ${className}`} {...rest}>{Icon && <Icon size={18} aria-hidden="true" />}{children}</button>
}
export function IconButton({ icon: Icon, label, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return <button type="button" aria-label={label} title={label} className={`icon-btn ${className}`} {...rest}><Icon size={20} aria-hidden="true" /></button>
}
export function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="field"><span>{label}</span>{children}</label> }
export function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (s: string) => void; children: ReactNode }) {
  return <Field label={label}><span className="select-wrap"><select value={value} onChange={e => onChange(e.target.value)}>{children}</select><ChevronDown size={16}/></span></Field>
}
export function RoleSelect({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const { bank } = useRadar()
  return <Select label="岗位方向" value={value} onChange={onChange}><option value="">全部方向</option>{[...new Set(bank.jobs.map(j => j.roleTag))].sort().map(r => <option key={r}>{r}</option>)}</Select>
}
export function Empty({ icon: Icon = Layers3, title, text, action }: { icon?: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return <div className="empty"><span className="empty-icon"><Icon size={27}/></span><h3>{title}</h3>{text && <p>{text}</p>}{action}</div>
}
export function PageTitle({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) {
  return <div className="page-title"><div><h1>{title}</h1><p>{sub}</p></div>{children}</div>
}
export function Meter({ value, label }: { value: number; label: string }) {
  return <div className="meter" role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${100 * value}%` }}/></div>
}
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), close = useRef(onClose), id = useId()
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null, original = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close.current(); return }
      if (e.key !== 'Tab' || !ref.current) return
      const els = [...ref.current.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select,textarea,summary,a[href],[tabindex="0"]')].filter(el => el.getClientRects().length)
      if (!els.length) { e.preventDefault(); return }
      const i = els.indexOf(document.activeElement as HTMLElement)
      if (e.shiftKey ? i <= 0 : i < 0 || i === els.length - 1) { e.preventDefault(); els[e.shiftKey ? els.length - 1 : 0].focus() }
    }
    document.addEventListener('keydown', keys)
    return () => { document.body.style.overflow = original; document.removeEventListener('keydown', keys); before?.focus() }
  }, [])
  return <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <div className="dialog" ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}>
      <div className="dialog-top"><h2 id={id}>{title}</h2><IconButton icon={X} label="关闭面板" onClick={onClose}/></div>
      <div className="dialog-body">{children}</div>
    </div></div>
}
export function SampleList() {
  const { bank, change, notify } = useRadar()
  const icons = [Code2, Braces, Network]
  const loadedSets = useMemo(() => sampleSets.map(set => loadSample(bank, set.role) === bank), [bank])
  return <div className="sample-list">{sampleSets.map((set, i) => {
    const Icon = icons[i]
    const loaded = loadedSets[i]
    return <button key={set.role} className="sample-row" disabled={loaded} aria-label={`${loaded ? '已载入' : '载入'}${set.role}演示数据`} onClick={() => {
      change(b => loadSample(b, set.role)); notify(`已载入${set.role}演示数据。`)
    }}><span className={`sample-icon tone-${i}`}><Icon size={21}/></span><span className="row-copy"><b>{set.role}</b><small>{set.jobs.length} 个岗位 · 1 份路线</small></span><span className="row-end">{loaded ? <Check size={18}/> : <Plus size={18}/>}</span></button>
  })}</div>
}
export function SamplesButton() { const { open } = useRadar(); return <Button icon={FlaskConical} onClick={() => open('samples')}>演示数据</Button> }
export function LibraryCard({ skills }: { skills: number }) {
  const { bank, open } = useRadar()
  return <div className="library-card"><img className="radar-map" src={asset('radar-map.svg')} alt=""/>
    <div className="library-heading"><span><Database size={17}/> 本地岗位库</span><button onClick={() => open('library')} title="打开岗位库" aria-label="打开岗位库"><Layers3 size={18}/></button></div>
    <div className="big-num">{bank.jobs.length}<small>个岗位</small></div>
    <div className="lib-metrics"><span>岗位方向 <b>{new Set(bank.jobs.map(j => j.roleTag)).size}</b></span><span>独立技能 <b>{skills}</b></span></div></div>
}
export function SampleCard() { return <section className="surface demo-card"><div className="box-title"><FlaskConical size={19}/><h2>演示数据集</h2></div><SampleList/></section> }
export const DownloadIcon = ArrowDownToLine
