import { useRef, useState, type FormEvent } from 'react'
import { ArchiveRestore, Check, ChevronDown, ClipboardList, Database, Download, FlaskConical, GitMerge, HardDrive, Layers3, Monitor, Moon, Pencil, Plus, Search, Smartphone, Sun, Trash2, X } from 'lucide-react'
import { experiences, stampJob, type Bank, type Job, type Theme } from '../core/model'
import { readJob } from '../core/parse'
import { duplicateKey, key, mergeNames } from '../core/normalize'
import { rank } from '../core/stats'
import { jsonDownload } from '../core/media'
import { validateBank } from '../core/storage'
import { clearSamples } from '../data/samples'
import { Button, Empty, Field, IconButton, Modal, SampleList, Select, useRadar, type Panel } from './shared'

function JobEditor({ job, onClose }: { job: Job | null; onClose: () => void }) {
  const { bank, change, notify } = useRadar(), [error, setError] = useState('')
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget), text = (k: string) => String(form.get(k) ?? '').trim()
    const toList = (k: string) => text(k).split(/[\n,，、;；]/).map(x => x.trim()).filter(Boolean)
    try {
      const parsed = readJob({ ...Object.fromEntries(form), requiredSkills: toList('requiredSkills'), bonusSkills: toList('bonusSkills'),
        highlights: text('highlights').split('\n').filter(Boolean), salaryMin: text('salaryMin') ? Number(text('salaryMin')) : null,
        salaryMax: text('salaryMax') ? Number(text('salaryMax')) : null }, bank.aliases)
      const copy = !job || job.isSample, id = duplicateKey(parsed)
      if (bank.jobs.some(j => j.id !== job?.id && duplicateKey(j) === id) && !window.confirm('已有同岗位名、公司和薪资的记录，仍然保存？')) return
      const result = copy ? stampJob(parsed) : { ...job, ...parsed }
      change(b => ({ ...b, jobs: copy ? [...b.jobs, result] : b.jobs.map(j => j.id === job!.id ? result : j) }))
      notify(job?.isSample ? '已保存为真实岗位，演示原件不变。' : '岗位已保存。'); onClose()
    } catch (e) { setError((e as Error).message) }
  }
  return <form className="editor" onSubmit={save}><div className="row-between"><h3>{job ? '编辑岗位' : '新增岗位'}</h3><IconButton icon={X} label="取消编辑" onClick={onClose}/></div>
    {job?.isSample && <p className="hint">编辑演示条目会另存为真实岗位。</p>}
    <div className="form-grid">{([['title','岗位名'],['company','公司'],['city','城市'],['salaryText','薪资原文'],['roleTag','岗位方向'],['education','学历'],['companySize','公司规模'],['source','来源']] as const).map(([k,label]) =>
      <Field label={label} key={k}><input name={k} required={k === 'title'} defaultValue={job?.[k] ?? (k === 'source' ? '手动采集' : '')} placeholder={k === 'salaryText' ? '例如：15-25K·14薪' : undefined}/></Field>)}
      <Field label="经验年限"><select name="experience" defaultValue={job?.experience ?? '经验不限'}>{experiences.map(e => <option key={e}>{e}</option>)}</select></Field></div>
    <details className="disclosure"><summary>补填月薪数值（K）<ChevronDown size={16}/></summary><div className="form-grid">{(['salaryMin','salaryMax'] as const).map((k,i) => <Field label={i ? '最高月薪' : '最低月薪'} key={k}><input name={k} type="number" min="0.01" step="any" defaultValue={job?.[k] ?? ''}/></Field>)}</div><small>可识别的薪资原文优先。</small></details>
    {([['requiredSkills','必备技能'],['bonusSkills','加分技能'],['highlights','岗位亮点']] as const).map(([k,label]) => <Field key={k} label={label}><textarea rows={2} name={k} defaultValue={job?.[k].join('\n') ?? ''} placeholder={k === 'highlights' ? '每行一项' : '每行一项，也可用逗号分隔'}/></Field>)}
    {error && <p className="error" role="alert">{error}</p>}<div className="actions"><button type="submit" className="btn primary"><Check size={18}/>保存岗位</button><Button onClick={onClose}>取消</Button></div></form>
}
function Library() {
  const { bank, change, notify } = useRadar()
  const [query, setQuery] = useState(''), [editor, setEditor] = useState<Job | null | undefined>(undefined), [detail, setDetail] = useState('')
  const jobs = bank.jobs.filter(j => [j.title,j.company,j.city,j.roleTag,...j.requiredSkills,...j.bonusSkills].some(s => key(s).includes(key(query)))).slice().sort((a,b) => b.createdAt.localeCompare(a.createdAt))
  if (editor !== undefined) return <JobEditor job={editor} onClose={() => setEditor(undefined)}/>
  return <><div className="library-tools"><label className="searchbox"><Search size={18}/><input aria-label="搜索岗位" value={query} onChange={e => setQuery(e.target.value)} placeholder="搜索岗位、公司或技能"/></label><Button icon={Plus} className="primary" onClick={() => setEditor(null)}>新增岗位</Button></div>
    <p className="hint">显示 {jobs.length} / {bank.jobs.length} 个岗位</p>
    {!jobs.length && <Empty icon={Database} title={bank.jobs.length ? '没有匹配的岗位' : '岗位库还是空的'}/>}
    {jobs.map(j => <article key={j.id} className="job-item"><button className="job-summary" aria-expanded={detail === j.id} onClick={() => setDetail(detail === j.id ? '' : j.id)}><span><b>{j.title}</b><small>{[j.company,j.city,j.salaryText || '薪资未知'].filter(Boolean).join(' · ')}</small></span>{j.isSample && <span className="tag">演示</span>}<ChevronDown size={17}/></button>
      {detail === j.id && <div className="job-detail"><p>{[j.roleTag,j.experience,j.education,j.companySize,j.source].filter(Boolean).join(' · ')}</p>
        <h4>必备技能</h4><div className="tag-row">{j.requiredSkills.length ? j.requiredSkills.map(s => <span className="tag blue" key={s}>{s}</span>) : '无'}</div><h4>加分技能</h4><div className="tag-row">{j.bonusSkills.length ? j.bonusSkills.map(s => <span className="tag teal" key={s}>{s}</span>) : '无'}</div>
        {j.highlights.length > 0 && <><h4>岗位亮点</h4><ul>{j.highlights.map((s,i) => <li key={i}>{s}</li>)}</ul></>}
        <div className="actions"><Button icon={Pencil} onClick={() => setEditor(j)}>编辑</Button><Button icon={Trash2} className="danger" onClick={() => { if (window.confirm(`删除「${j.title}」？此操作不可撤销。`)) { change(b => ({ ...b, jobs: b.jobs.filter(x => x.id !== j.id) })); notify('已删除这条岗位。') } }}>删除</Button></div></div>}</article>)}</>
}
function Merge() {
  const { bank, change, notify } = useRadar(), names = rank(bank.jobs).map(s => s.name)
  const [from, setFrom] = useState(''), [to, setTo] = useState(''), [err, setErr] = useState('')
  const rules = Object.entries(bank.aliases)
  const removeRule = (from: string) => {
    change(b => {
      const aliases = { ...b.aliases }
      delete aliases[from]
      return { ...b, aliases }
    })
    notify('已删除规则，后续导入不再按此规则自动归并；历史岗位不变。')
  }
  return <><p>选择要归并的名称和保留的标准名。历史岗位、已掌握状态和以后导入的岗位都会使用标准名。</p>
    <div className="form-grid"><Select label="待归并技能" value={from} onChange={setFrom}><option value="">选择技能</option>{names.map(s => <option key={s}>{s}</option>)}</Select>
      <Field label="保留的标准名"><input list="skill-options" value={to} onChange={e => setTo(e.target.value)} placeholder="选择或输入技能"/><datalist id="skill-options">{names.map(s => <option key={s}>{s}</option>)}</datalist></Field></div>
    {err && <p className="error" role="alert">{err}</p>}<Button icon={GitMerge} className="primary" disabled={!from || !to.trim()} onClick={() => {
      try { const merged = mergeNames(bank, from, to); change(() => merged); notify(`已将 ${from} 合并到 ${to}。`); setErr(''); setFrom(''); setTo('') } catch (e) { setErr((e as Error).message) }
    }}>确认合并</Button><h3 className="subheading">自定义规则 · {rules.length}</h3>
    {rules.length ? rules.map(([a,b]) => <div className="compact-row" key={a}><span>{a} → <b>{b}</b></span>
      <IconButton icon={Trash2} label={`删除自定义规则：${a} → ${b}`} onClick={() => removeRule(a)}/></div>) :
      <p className="hint">暂无自定义规则，内置常见同义词已默认生效。</p>}</>
}
function Settings() {
  const { bank, change, store, native, offline, installReady, installed, install, notify } = useRadar()
  const file = useRef<HTMLInputElement>(null), [pending, setPending] = useState<Bank | null>(null), [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const backup = async () => {
    setExporting(true)
    try { notify(await jsonDownload(bank, `jd-skill-radar-${new Date().toISOString().slice(0,10)}.json`)) }
    catch { notify('未能导出整库备份。原数据未改动，请检查可用空间后重试。') }
    finally { setExporting(false) }
  }
  const samples = bank.jobs.filter(j => j.isSample).length, samplePlans = bank.plans.filter(p => p.isSample).length
  return <><section className="pref"><h3><HardDrive size={19}/> 本地存储与备份</h3><p>{store} · {bank.jobs.length} 个岗位 · {bank.plans.length} 份路线</p>
    <div className="actions"><Button icon={Download} disabled={exporting} onClick={backup}>导出整库 JSON</Button>
    <Button icon={ArchiveRestore} onClick={() => file.current?.click()}>导入备份</Button></div>
    <input type="file" accept=".json,application/json" hidden ref={file} aria-label="选择整库备份" onChange={async e => {
      const f = e.target.files?.[0]; e.target.value = ''; setPending(null); setError(''); if (!f) return
      try { const incoming = JSON.parse((await f.text()).replace(/^\uFEFF/, '')); setPending(validateBank(incoming)) } catch (ex) { setError((ex as Error).message) }
    }}/>{error && <p className="error" role="alert">{error}</p>}
    {pending && <div className="warning"><strong>将替换本机整库，不是追加</strong><p>备份含 {pending.jobs.length} 个岗位、{pending.plans.length} 份路线、{pending.mastered.length} 个已掌握技能。请先导出现有数据。</p><div className="actions"><Button icon={Check} onClick={() => { change(() => pending); setPending(null); notify('已恢复整库备份。') }}>确认替换并恢复</Button><Button onClick={() => setPending(null)}>取消</Button></div></div>}</section>
    <section className="pref"><h3><Sun size={19}/> 外观</h3><div className="segments">{([['light','浅色',Sun],['dark','深色',Moon],['system','跟随系统',Monitor]] as const).map(([v,label,Icon]) => <button key={v} aria-pressed={bank.theme === v} onClick={() => change(b => ({ ...b, theme: v as Theme }))}><Icon size={16}/>{label}</button>)}</div></section>
    <section className="pref"><h3><FlaskConical size={19}/> 演示数据</h3><p>{samples} 个演示岗位 · {samplePlans} 份演示路线。真实岗位、真实路线及打卡不会被清除。</p><Button icon={Trash2} className="danger" disabled={!samples && !samplePlans} onClick={() => {
      if (window.confirm(`仅清除 ${samples} 个演示岗位和 ${samplePlans} 份演示路线（含其打卡）？`)) { change(clearSamples); notify('演示数据已清空。') }
    }}>清空演示数据</Button></section>
    <section className="pref"><h3><Smartphone size={19}/> 安卓桌面与离线</h3>{native ? <p>当前已作为安卓客户端运行，资源已内置，支持完全离线使用。</p> : <><p>{offline ? '离线资源已就绪。' : '离线资源尚未就绪。'}生产版首次联网打开并显示“离线就绪”后，可断网重开。手机请使用 HTTPS，局域网 HTTP 仅适合调试。</p>
      <Button icon={Download} disabled={installed} className={installReady ? 'primary' : ''} onClick={install}>{installed ? '已在桌面运行 / 已安装' : '安装到手机桌面'}</Button>
      <p className="hint">没有弹窗时，在安卓 Chrome 菜单选择“安装应用”或“添加到主屏幕”。</p></>}</section>
    <details className="disclosure"><summary><Layers3 size={17}/> 免费静态部署<ChevronDown size={16}/></summary><p>GitHub Pages：推送源码到 main，在 Settings → Pages 选择 GitHub Actions，运行随仓库提供的工作流。</p><p>Cloudflare Pages：创建 Pages 项目，连接 Git 仓库，构建命令填 npm run build，输出目录填 dist；也可直接上传构建好的 dist 内容。</p><p className="hint">部署只发布程序，不上传你的本机岗位库。换设备请导出、导入整库 JSON。</p></details>
    </>
}
export function Panels({ panel }: { panel: Exclude<Panel, null> }) {
  const { open } = useRadar()
  return <Modal title={{ library:'岗位库管理',settings:'数据备份与设置',merge:'同义词合并',samples:'载入演示数据' }[panel]} onClose={() => open(null)}>
    {panel === 'library' ? <Library/> : panel === 'settings' ? <Settings/> : panel === 'merge' ? <Merge/> : <><p className="hint"><ClipboardList size={16}/> 虚构岗位样本，不代表实时招聘。可在设置中单独清空。</p><SampleList/></>}
  </Modal>
}
