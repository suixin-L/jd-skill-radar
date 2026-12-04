import { useMemo, useRef, useState } from 'react'
import { BookMarked, BookOpen, Check, ChevronDown, Circle, ClipboardCopy, FileJson, Flag, ListChecks, Map, Plus, Save, Trash2 } from 'lucide-react'
import { stampPlan, taskKey, taskKeys } from '../core/model'
import { parsePlan } from '../core/parse'
import { copyText } from '../core/media'
import { roadmapPrompt } from '../core/prompts'
import { presets } from '../core/stats'
import { Button, Empty, Field, IconButton, Meter, PageTitle, RoleSelect, SamplesButton, Select, useRadar } from './shared'

export default function Roadmap() {
  const { bank, change, notify } = useRadar()
  const [view, setView] = useState<'plan' | 'prompt' | 'import'>('plan'), [role, setRole] = useState(''), [target, setTarget] = useState(''), [hours, setHours] = useState(''), [duration, setDuration] = useState(''), [preset, setPreset] = useState(1)
  const [reply, setReply] = useState(''), [source, setSource] = useState(''), [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const promptRef = useRef<HTMLTextAreaElement>(null)
  const prompt = useMemo(() => roadmapPrompt(bank, role, target, hours, duration, preset), [bank, role, target, hours, duration, preset])
  const parsed = useMemo(() => { if (!source) return null; try { return { plan: parsePlan(source), error: '' } } catch (e) { return { plan: null, error: (e as Error).message } } }, [source])
  const plan = bank.plans.find(p => p.id === bank.activePlan) ?? bank.plans[0], total = plan ? taskKeys(plan).length : 0
  const toggle = (id: string) => change(b => ({ ...b, plans: b.plans.map(p => p.id === plan?.id ? { ...p, done: p.done.includes(id) ? p.done.filter(x => x !== id) : [...p.done, id] } : p) }))
  const taskButton = (id: string, name: string) => { const done = plan.done.includes(id); return <button className={`task-check ${done ? 'done' : ''}`} aria-label={`${done ? '撤销完成' : '完成'}：${name}`} aria-pressed={done} title={done ? '撤销完成' : '标记完成'} onClick={() => toggle(id)}>{done ? <Check size={21}/> : <Circle size={21}/>}</button> }
  return <><PageTitle title="学习路线与打卡" sub="从岗位样本定学习优先级，按知识点和实战项目记录进度。"/>
    <div className="segments route-tabs" aria-label="路线视图">{([['plan', '我的路线', Map], ['prompt', '路线提示词', ClipboardCopy], ['import', '回填路线', FileJson]] as const).map(([v, name, Icon]) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}><Icon size={17}/>{name}</button>)}</div>
    {view === 'prompt' && <section className="surface padded"><h2>专属学习路线提示词</h2><div className="form-grid"><RoleSelect value={role} onChange={setRole}/><Field label="目标月薪（选填）"><input placeholder="例如：20-30K" value={target} onChange={e => setTarget(e.target.value)}/></Field>
      <Field label="每周可学小时（选填）"><input type="number" min="0.5" step="0.5" value={hours} placeholder="例如：8" onChange={e => setHours(e.target.value)}/></Field><Field label="计划周期（选填）"><input value={duration} placeholder="例如：8 周" onChange={e => setDuration(e.target.value)}/></Field>
      <Select label="跃迁统计分档" value={String(preset)} onChange={s => setPreset(+s)}>{presets.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}</Select></div>
      <label className="field"><span>由当前岗位库计算</span><textarea className="code-text" ref={promptRef} rows={8} readOnly value={prompt}/></label>
      <div className="actions"><Button className="primary" icon={ClipboardCopy} onClick={async () => { const ok = await copyText(prompt); if (!ok) { promptRef.current?.focus(); promptRef.current?.select() } notify(ok ? '路线提示词已复制。' : '文本已选中，请手动复制。') }}>复制路线提示词</Button><Button icon={FileJson} onClick={() => setView('import')}>回填 AI 路线</Button></div></section>}
    {view === 'import' && <section className="surface padded"><h2>导入学习路线</h2><Field label="AI 路线 JSON"><textarea className="code-text" rows={9} value={reply} onChange={e => { setReply(e.target.value); setSource('') }} placeholder="粘贴包含 phases 的完整路线对象"/></Field>
      <Button icon={ListChecks} disabled={!reply.trim()} onClick={() => setSource(reply)}>预览路线</Button>{parsed?.error && <p className="error" role="alert">{parsed.error}</p>}{parsed?.plan && <div className="import-list"><h3>{parsed.plan.title}</h3><p>{parsed.plan.summary}</p><p className="hint">{parsed.plan.phases.length} 个阶段 · {taskKeys(parsed.plan).length} 个打卡项</p><Button className="primary" icon={Save} onClick={() => { const p = stampPlan(parsed.plan!); change(b => ({ ...b, plans: [...b.plans, p], activePlan: p.id })); setReply(''); setSource(''); setView('plan'); notify('新路线已保存。') }}>保存新路线</Button></div>}</section>}
    {view === 'plan' && (!plan ? <div className="surface"><Empty icon={BookMarked} title="还没有学习路线" text="从岗位数据生成提示词，或直接导入一份已有路线。" action={<div className="actions"><Button className="primary" icon={Plus} onClick={() => setView('prompt')}>准备路线提示词</Button><SamplesButton/></div>}/></div> :
      <><section className="surface padded route-summary"><div className="row-between"><Select label="当前路线" value={plan.id} onChange={s => change(b => ({ ...b, activePlan: s }))}>{bank.plans.map(p => <option value={p.id} key={p.id}>{p.title}</option>)}</Select>
        <IconButton label="删除当前路线" icon={Trash2} onClick={() => { if (!window.confirm(`删除「${plan.title}」及其打卡记录？`)) return; change(b => { const plans = b.plans.filter(p => p.id !== plan.id); return { ...b, plans, activePlan: plans[0]?.id ?? null } }) }}/></div>
        <div className="tag-row"><span className="tag blue">{plan.targetRole || '综合方向'}</span>{plan.targetSalary && <span className="tag gold">{plan.targetSalary}</span>}{plan.isSample && <span className="tag">演示路线</span>}</div><h2>{plan.title}</h2><p>{plan.summary}</p>
        <div className="row-between"><b>总学习进度</b><strong>{Math.round(100*plan.done.length/total)}% <small>（{plan.done.length}/{total}）</small></strong></div><Meter value={plan.done.length/total} label="总学习进度"/></section>
        {plan.phases.map((p, i) => { const code = `${plan.id}:${i}`, shut = collapsed[code] ?? (i > 0), done = plan.done.filter(s => s.startsWith(`${i}:`)).length
          return <section key={code} className="surface phase"><button className="phase-head" aria-expanded={!shut} onClick={() => setCollapsed(prev => ({ ...prev, [code]: !shut }))}><span className="phase-no">{String(i+1).padStart(2,'0')}</span><span><b>{p.name}</b><small>{p.duration} · {done}/{p.topics.length+p.projects.length} 项完成</small></span><ChevronDown size={18} className={!shut ? 'up' : ''}/></button>
          {!shut && <div className="phase-body"><p className="phase-goal"><Flag size={17}/>{p.goal}</p>
            {p.topics.map((t,j) => { const id = taskKey(i,'topic',j); return <article className="task-row" key={id}>{taskButton(id,t.skill)}<div className="task-content"><div className="tag-row"><BookOpen size={15}/><span>知识点</span><span className={`tag ${t.priority === 'core' ? 'blue' : 'teal'}`}>{{core:'核心',important:'重要',bonus:'加分'}[t.priority]}</span></div><h3>{t.skill}</h3><p>{t.description}</p><h4>细分知识点</h4><ul>{t.keyPoints.map((x,k) => <li key={k}>{x}</li>)}</ul><h4>资料 / 搜索关键词</h4><div className="tag-row">{t.resources.map((x,k) => <span className="tag" key={k}>{x}</span>)}</div></div></article> })}
            {p.projects.map((t,j) => { const id = taskKey(i,'project',j); return <article className="task-row" key={id}>{taskButton(id,t.name)}<div className="task-content"><div className="tag-row"><Flag size={15}/><span>实战项目</span><span className="tag gold">{t.difficulty}</span></div><h3>{t.name}</h3><p>{t.description}</p><div className="tag-row">{t.skillsCovered.map((x,k) => <span className="tag blue" key={k}>{x}</span>)}</div><h4>验收交付</h4><ul>{t.deliverables.map((x,k) => <li key={k}>{x}</li>)}</ul><h4>面试与简历亮点</h4><p>{t.resumeHighlight}</p></div></article> })}</div>}</section>})}</>)}</>
}
