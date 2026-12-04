import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, ClipboardCopy, Crop, FileImage, FileJson, Files, ImagePlus, ListChecks, Maximize2, Share2, Text, Trash2, Upload } from 'lucide-react'
import { duplicates, key } from '../core/normalize'
import { copyText, exportSheet, makeSheets, shareSheets, type Shot, type Sheet } from '../core/media'
import { extractionPrompt, textParts } from '../core/prompts'
import { parseJobs } from '../core/parse'
import { rank } from '../core/stats'
import { stampJob, uid } from '../core/model'
import { asset, Button, DownloadIcon, Field, IconButton, LibraryCard, Modal, PageTitle, SampleCard, useRadar, type ImagePreview } from './shared'

export default function Collect({ preview, setPreview }: { preview: ImagePreview | null; setPreview: (value: ImagePreview | null) => void }) {
  const { bank, change, notify, native } = useRadar()
  const [step, setStep] = useState(0), [mode, setMode] = useState<'images' | 'text'>('images')
  const [text, setText] = useState(''), [role, setRole] = useState(''), [shots, setShots] = useState<Shot[]>([])
  const [top, setTop] = useState(8), [bottom, setBottom] = useState(11), [batch, setBatch] = useState(4)
  const [sheets, setSheets] = useState<Sheet[]>([]), [busy, setBusy] = useState(false), [progress, setProgress] = useState(0)
  const [drag, setDrag] = useState(false)
  const [reply, setReply] = useState(''), [submitted, setSubmitted] = useState(''), [skip, setSkip] = useState(true)
  const [copied, setCopied] = useState(false)
  const picker = useRef<HTMLInputElement>(null), resources = useRef(new Set<string>())
  const promptBox = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { const urls = resources.current; return () => { urls.forEach(u => URL.revokeObjectURL(u)); urls.clear() } }, [])
  const revoke = (url: string) => { URL.revokeObjectURL(url); resources.current.delete(url) }
  const invalidate = () => { sheets.forEach(s => revoke(s.url)); setSheets([]) }
  const clearShots = () => {
    resources.current.forEach(revoke)
    setShots([]); setSheets([]); setPreview(null); setProgress(0)
    notify('已清空截图和拼图。')
  }
  const pick = (files: File[]) => {
    const good = files.filter(f => f.type.startsWith('image/') || (!f.type && /\.(png|jpe?g|webp|bmp|gif|avif|heic)$/i.test(f.name)))
    if (good.length < files.length) notify('已忽略非图片文件。')
    if (!good.length) return
    const added = good.map(f => { const url = URL.createObjectURL(f); resources.current.add(url); return { id: uid(), url, name: f.name } })
    invalidate(); setShots(prev => [...prev, ...added])
  }
  const move = (i: number, d: number) => { invalidate(); setShots(prev => { const copy = [...prev]; [copy[i], copy[i+d]] = [copy[i+d], copy[i]]; return copy }) }
  const generate = async () => {
    invalidate(); setBusy(true); setProgress(0)
    try { const result = await makeSheets(shots, batch, top, bottom, setProgress); result.forEach(s => resources.current.add(s.url)); setSheets(result); notify(`已生成 ${result.length} 张编号拼图。`) }
    catch { notify('有图片无法解码或画布空间不足。请使用 JPG/PNG 或减少每组张数。') } finally { setBusy(false) }
  }
  const share = async (sheet?: Sheet) => {
    setBusy(true)
    try { notify(await (sheet ? exportSheet(sheet) : shareSheets(sheets))) } catch { notify('未能导出拼图，请重试或检查设备可用空间。') } finally { setBusy(false) }
  }
  const count = mode === 'images' ? shots.length : textParts(text).length
  const skillCount = useMemo(() => rank(bank.jobs).length, [bank.jobs])
  const prompt = useMemo(() => extractionPrompt(bank, count, role, mode === 'text' ? text : ''), [bank, count, role, mode, text])
  const parsed = useMemo(() => { if (!submitted) return null
    try { return { jobs: parseJobs(submitted, bank.aliases), error: '' } } catch (e) { return { jobs: [], error: (e as Error).message } }
  }, [submitted, bank.aliases])
  const dup = duplicates(parsed?.jobs ?? [], bank.jobs), filtered = parsed?.jobs.filter((_, i) => !skip || !dup[i]) ?? []
  const submit = () => {
    if (!parsed || !filtered.length) return
    const jobs = parsed.jobs
    change(b => { const flags = duplicates(jobs, b.jobs); return { ...b, jobs: [...b.jobs, ...jobs.filter((_, i) => !skip || !flags[i]).map(stampJob)] } })
    notify(`已保存 ${filtered.length} 个岗位到本地库。`); setSubmitted(''); setReply('')
  }
  const exportSheets = sheets.length > 0 && <div className="sheet-results"><div className="row-between"><strong>编号拼图 · {sheets.length} 张</strong><Button icon={Share2} disabled={busy} onClick={() => share()}>{native ? '分享 / 保存' : '分享 / 下载'}</Button></div>
    {sheets.map(s => <div key={s.url} className="file-line"><button className="linklike" onClick={() => setPreview({ url: s.url, name: s.file.name })}><FileImage size={17}/>JD #{s.from} 至 #{s.to}</button><IconButton icon={native ? Share2 : DownloadIcon} label={`${native ? '分享或保存' : '下载'} ${s.file.name}`} disabled={busy} onClick={() => share(s)}/></div>)}</div>
  return <><PageTitle title="采集打包" sub="把目标岗位整理成可分析的技能样本。" />
    <div className="collect-grid"><section className="surface workbench">
      <div className="steps" aria-label="采集流程">{['采集素材', '交给 AI', '回填入库'].map((s, i) => <button key={s} className={step === i ? 'current' : ''} aria-current={step === i ? 'step' : undefined} onClick={() => setStep(i)}><span>{step > i ? <Check size={14}/> : i + 1}</span>{s}</button>)}</div>
      <div className="work-body">
        {step === 0 && <><div className="work-heading"><h2>岗位素材</h2><span className="quiet mono">{String(count).padStart(2, '0')} 个岗位</span></div>
          <div className="segments" aria-label="素材类型"><button aria-pressed={mode === 'images'} onClick={() => setMode('images')}><FileImage size={17}/>截图拼图</button><button aria-pressed={mode === 'text'} onClick={() => setMode('text')}><Text size={18}/>粘贴文本</button></div>
          {mode === 'images' ? <>
            <input ref={picker} type="file" accept="image/*" multiple hidden aria-label="选择 JD 截图" onChange={e => { pick(Array.from(e.target.files ?? [])); e.target.value = '' }}/>
            {!shots.length ? <button className={`dropzone ${drag ? 'drag' : ''}`} onClick={() => picker.current?.click()} onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); pick(Array.from(e.dataTransfer.files)) }}>
              <img src={asset('capture.svg')} alt="" width="174" height="108"/><b><ImagePlus size={18}/> 选择岗位截图</b><small>支持相册多选，也可拖入图片</small></button> :
              <><div className="shots">{shots.map((s, i) => <div className="shot" key={s.id}><button className="thumb" onClick={() => setPreview({ url: s.url, name: `JD #${i + 1}` })}><img src={s.url} alt={`JD #${i+1} 截图`}/><b>JD #{i + 1}</b><Maximize2 size={15}/></button><div className="shot-tools"><IconButton label={`前移 JD #${i+1}`} icon={ChevronLeft} disabled={busy || i === 0} onClick={() => move(i, -1)}/><IconButton label={`后移 JD #${i+1}`} icon={ChevronRight} disabled={busy || i === shots.length-1} onClick={() => move(i, 1)}/><IconButton label={`删除 JD #${i+1}`} icon={Trash2} disabled={busy} onClick={() => { invalidate(); revoke(s.url); setShots(prev => prev.filter(x => x.id !== s.id)) }}/></div></div>)}</div>
              <div className="actions"><Button icon={ImagePlus} disabled={busy} onClick={() => picker.current?.click()}>继续添加</Button>
                <Button icon={Trash2} className="danger" disabled={busy} onClick={clearShots}>清空截图</Button></div></>}
            <details className="crop-options"><summary><Crop size={18}/><strong>裁剪与拼图</strong><small>{top}% / {bottom}% · {batch} 张</small><ChevronDown size={16}/></summary>
              <div className="settings-grid">{([[top, setTop, '顶部裁剪'], [bottom, setBottom, '底部裁剪']] as const).map(([value, set, name]) => <label key={name} className="range-field"><span>{name}<b>{value}%</b></span><input type="range" min="0" max="30" value={value} disabled={busy} onChange={e => { invalidate(); set(Number(e.target.value)) }}/></label>)}
                <Field label="每张拼图容纳"><select disabled={busy} value={batch} onChange={e => { invalidate(); setBatch(+e.target.value) }}>{[2, 4, 6].map(n => <option key={n} value={n}>{n} 张 · 2 列</option>)}</select></Field></div>
              <p className="hint">仅裁剪竖屏截图，横屏保留全图。</p></details>
            {shots.length > 0 && <Button icon={Files} disabled={busy} onClick={generate}>{busy && !sheets.length ? `生成中 ${progress}/${shots.length}` : `${sheets.length ? '重新' : ''}生成编号拼图`}</Button>}{exportSheets}
          </> : <Field label="JD 原文"><textarea rows={8} value={text} onChange={e => setText(e.target.value)} placeholder={'粘贴招聘详情。多个岗位之间用单独一行 --- 分隔。'}/></Field>}
          <div className="footer-actions"><span className="hint"><span className="status-dot"/> 素材仅在本机处理</span><Button className="primary" icon={ClipboardCopy} onClick={() => setStep(1)} disabled={!count || busy}>准备 AI 提取</Button></div>
        </>}
        {step === 1 && <><div className="work-heading"><h2>交给 AI 提取</h2><span className="tag blue">{count} 个岗位</span></div>
          <Field label="目标岗位方向（选填）"><input value={role} onChange={e => setRole(e.target.value)} placeholder="例如：前端开发"/></Field>
          <p className="hint">{mode === 'images' ? '将编号拼图和提示词一起发给你常用的 AI。' : '提示词已包含 JD 原文，无需重复粘贴。'}</p>
          {mode === 'images' && shots.length > 0 && !sheets.length && <Button icon={Files} disabled={busy} onClick={generate}>{busy ? '生成中…' : '生成编号拼图'}</Button>}{mode === 'images' && exportSheets}
          <label className="field"><span>JD 提取提示词</span><textarea ref={promptBox} className="code-text" value={prompt} readOnly rows={8}/></label>
          <div className="actions"><Button icon={copied ? CheckCheck : ClipboardCopy} className="primary" disabled={!count} onClick={async () => {
            const ok = await copyText(prompt); setCopied(ok); if (!ok) { promptBox.current?.focus(); promptBox.current?.select() } notify(ok ? '提示词已复制。' : '文本已选中，请使用系统复制。')
          }}>{copied ? '再次复制提示词' : '复制提取提示词'}</Button><Button icon={FileJson} onClick={() => setStep(2)}>回填 JSON</Button></div>
          {!count && <p className="hint">先在“采集素材”添加岗位，或直接回填已有的 AI 回复。</p>}</>}
        {step === 2 && <><div className="work-heading"><h2>回填岗位 JSON</h2><FileJson size={22}/></div>
          <Field label="AI 回复"><textarea className="code-text" rows={7} value={reply} onChange={e => { setReply(e.target.value); setSubmitted('') }} placeholder="粘贴完整 AI 回复，可包含 Markdown 代码块。"/></Field>
          <Button icon={ListChecks} disabled={!reply.trim()} onClick={() => setSubmitted(reply)}>解析并预览</Button>
          {parsed?.error && <p className="error" role="alert">{parsed.error}</p>}
          {parsed && !parsed.error && <div className="import-list"><div className="row-between"><h3>入库预览</h3><small>{parsed.jobs.length} 条 · {dup.filter(Boolean).length} 条重复</small></div>
            <label className="check-line"><input type="checkbox" checked={skip} onChange={e => setSkip(e.target.checked)}/>跳过重复岗位（含本批次）</label>
            {parsed.jobs.map((j, i) => <div className="preview-row" key={`${key(j.title)}-${i}`}><div><b>{j.title}</b><p>{[j.company, j.salaryText || '薪资未知', j.experience].filter(Boolean).join(' · ')}</p><small>必备：{j.requiredSkills.join('、') || '无'}　加分：{j.bonusSkills.join('、') || '无'}</small></div>{dup[i] && <span className="tag gold">{skip ? '已跳过' : '重复'}</span>}</div>)}
            <Button icon={Upload} className="primary" disabled={!filtered.length} onClick={submit}>确认入库 {filtered.length} 条</Button></div>}</>}
      </div></section>
      <aside className="side-stack"><LibraryCard skills={skillCount}/><SampleCard/></aside>
    </div>{preview && <Modal title={preview.name} onClose={() => setPreview(null)}><img className="full-preview" src={preview.url} alt={preview.name}/></Modal>}</>
}
