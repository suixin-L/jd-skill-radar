import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { createRoot } from 'react-dom/client'
import { BarChart3, BookOpenCheck, Database, GitCompareArrows, ScanLine, Settings2, ShieldCheck, X } from 'lucide-react'
import { emptyBank, type Bank } from './core/model'
import { loadBank, saveBank, validateBank, type StoreMode } from './core/storage'
import Collect from './ui/Collect'
import { Compare, Skills } from './ui/Analysis'
import Roadmap from './ui/Roadmap'
import { Panels } from './ui/Panels'
import { asset, IconButton, Radar, type ImagePreview, type Panel, type Tab } from './ui/shared'
import './styles.css'

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let offer: InstallEvent | null = null
const native = Capacitor.isNativePlatform()
if (!native) window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); offer = e as InstallEvent; window.dispatchEvent(new Event('radar-install-ready'))
})
const tabs = [
  ['collect','采集打包',ScanLine],['skills','技能排行',BarChart3],['compare','薪资对比',GitCompareArrows],['roadmap','学习路线',BookOpenCheck]
] as const
function App() {
  const [bank, setBank] = useState(emptyBank), snap = useRef(bank), queue = useRef(Promise.resolve()), revision = useRef(0)
  const [loaded, setLoaded] = useState(false), [loadError,setLoadError] = useState(''), [writeError,setWriteError] = useState(false), [store,setStore] = useState<StoreMode>('未持久化')
  const [tab,setTab] = useState<Tab>('collect'), [panel,open] = useState<Panel>(null), [toast,setToast] = useState(''), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [preview,setPreview] = useState<ImagePreview | null>(null)
  const [offline,setOffline] = useState(native), [installReady,setInstallReady] = useState(!native && !!offer), [installed,setInstalled] = useState(() => native || matchMedia('(display-mode: standalone)').matches)
  const backState = useRef({panel,preview,tab})
  useLayoutEffect(() => { backState.current = {panel,preview,tab} }, [panel,preview,tab])
  const notify = useCallback((msg: string) => { setToast(msg); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 4300) }, [])
  useEffect(() => {
    if (!native) return
    let mounted = true
    const listener = import('@capacitor/app').then(({ App: device }) => device.addListener('backButton', async () => {
      if (!mounted) return
      const current = backState.current
      if (current.panel) open(null)
      else if (current.preview) setPreview(null)
      else if (current.tab !== 'collect') { setTab('collect'); window.scrollTo(0,0) }
      else { await queue.current; await device.exitApp() }
    })).catch(() => { if (mounted) notify('未能连接安卓返回键，请重新打开应用。') })
    return () => { mounted = false; void listener.then(handle => handle?.remove()) }
  }, [notify])
  useEffect(() => { let live = true; loadBank().then(({bank:b,mode}) => { if (live) { snap.current=b; setBank(b); setStore(mode); setLoaded(true) } }).catch(e => { if (live) setLoadError((e as Error).message) }); return () => { live=false } }, [])
  const change = useCallback((fn: (b: Bank) => Bank) => {
    const next = fn(snap.current)
    if (next === snap.current) return
    const rev = ++revision.current
    snap.current=next; setBank(next)
    queue.current = queue.current.then(async () => {
      try { const mode = await saveBank(next); if (rev === revision.current) { setStore(mode); setWriteError(false) } }
      catch { if (rev === revision.current) { setWriteError(true); setStore('未持久化') } }
    })
  }, [])
  useEffect(() => {
    const pref = matchMedia('(prefers-color-scheme: dark)')
    const update = () => { const dark = bank.theme === 'dark' || (bank.theme === 'system' && pref.matches); document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark ? '#161a20' : '#f6f7f9') }
    update(); pref.addEventListener('change',update); return () => pref.removeEventListener('change',update)
  }, [bank.theme])
  useEffect(() => {
    if (native) return
    const ready = () => setInstallReady(!!offer), done = () => { offer=null; setInstallReady(false); setInstalled(true) }
    window.addEventListener('radar-install-ready',ready); window.addEventListener('appinstalled',done)
    if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
      navigator.serviceWorker.register(new URL('./sw.js', document.baseURI),{scope:'./'}).then(() => navigator.serviceWorker.ready)
        .then(() => setOffline(true)).catch(() => notify('离线缓存未就绪，请保持联网后重试。'))
    }
    return () => { window.removeEventListener('radar-install-ready',ready); window.removeEventListener('appinstalled',done) }
  }, [notify])
  async function install() {
    if (!offer) { notify('请用安卓 Chrome 打开 HTTPS 生产版，在浏览器菜单中选择安装。'); return }
    const prompt = offer; offer=null; setInstallReady(false)
    try { await prompt.prompt(); const result = await prompt.userChoice; notify(result.outcome === 'accepted' ? '已接受安装请求。' : '已取消安装。') } catch { notify('未能打开安装弹窗，请使用浏览器菜单。') }
  }
  return <Radar.Provider value={{bank,change,notify,open,store,native,offline,installReady,installed,install}}>
    <header className="topbar"><div className="top-inner"><div className="brand"><img src={asset('icon-192.png')} width="42" height="42" alt=""/><div><strong>学啥雷达</strong><span>JD Skill Radar</span></div></div>
      <div className="top-actions"><span className="local-chip"><ShieldCheck size={15}/>{offline ? '离线就绪' : '本地模式'}</span><IconButton icon={Database} label="岗位库管理" onClick={() => open('library')} disabled={!loaded}/><IconButton icon={Settings2} label="数据备份与设置" onClick={() => open('settings')} disabled={!loaded}/></div></div></header>
    <main className="main">{loaded ? <>{(writeError || store === '未持久化') && <p className="warning" role="alert">浏览器未能持久保存数据，请到设置立即导出备份，关闭后可能丢失。</p>}
      <div hidden={tab !== 'collect'}><Collect preview={preview} setPreview={setPreview}/></div>{tab === 'skills' && <Skills/>}{tab === 'compare' && <Compare/>}<div hidden={tab !== 'roadmap'}><Roadmap/></div></> :
      <div className="surface padded">{loadError ? <><h2>本地数据无法读取</h2><p className="error">{loadError}</p><p>原数据未被覆盖。可重新打开，或选择有效的整库备份恢复。</p><input aria-label="从备份修复" type="file" accept=".json" onChange={async e => {
        const f=e.target.files?.[0]; if (!f) return; try { const next=validateBank(JSON.parse(await f.text())); if(!confirm(`用备份中的 ${next.jobs.length} 个岗位和 ${next.plans.length} 份路线替换本地数据？`)) return; const mode=await saveBank(next);snap.current=next;setBank(next);setStore(mode);setLoaded(true);setLoadError('') } catch(ex){setLoadError((ex as Error).message)}
      }}/></> : '正在打开本地岗位库…'}</div>}</main>
    <nav className="bottom-nav" aria-label="主导航"><div>{tabs.map(([id,label,Icon]) => <button key={id} className={id === tab ? 'active' : ''} aria-current={id === tab ? 'page' : undefined} onClick={() => { setTab(id); window.scrollTo(0,0) }}><Icon size={21}/><span>{label}</span></button>)}</div></nav>
    {loaded && panel && <Panels key={panel} panel={panel}/>}
    {toast && <div className="toast" role="status">{toast}<IconButton icon={X} label="关闭提示" onClick={() => setToast('')}/></div>}
  </Radar.Provider>
}
createRoot(document.getElementById('root')!).render(<App/>)
