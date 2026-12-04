import { useMemo, useState } from 'react'
import { BarChart3, BookmarkCheck, BriefcaseBusiness, Check, ChevronDown, Circle, Coins, GitCompareArrows, GitMerge, Layers3, ListFilter, Search, Target, TrendingUp } from 'lucide-react'
import { compare, kMoney, median, percent, presets, rank, type Dimension } from '../core/stats'
import { key } from '../core/normalize'
import { hasSkill } from '../core/prompts'
import { Button, Empty, PageTitle, RoleSelect, SamplesButton, Select, useRadar } from './shared'

export function Skills() {
  const { bank, change, open } = useRadar()
  const [role, setRole] = useState(''), [scope, setScope] = useState('全部'), [query, setQuery] = useState(''), [expanded, setExpanded] = useState('')
  const jobs = useMemo(() => bank.jobs.filter(j => !role || j.roleTag === role), [bank.jobs, role])
  const stats = useMemo(() => rank(jobs), [jobs]), known = (s: string) => hasSkill(bank.mastered, s)
  const count = (s: typeof stats[number]) => scope === '仅看必备' ? s.required : scope === '仅看加分' ? s.bonus : s.total
  const visible = stats.filter(s => (!query || key(s.name).includes(key(query))) && count(s) && (scope !== '仅看未掌握' || !known(s.name))).sort((a, b) => count(b) - count(a))
  const metrics = [
    { name: '岗位样本', val: String(jobs.length), icon: BriefcaseBusiness }, { name: '月薪中位数', val: kMoney(median(jobs)), icon: Coins },
    { name: '独立技能', val: String(stats.length), icon: Layers3 }, { name: '已掌握', val: String(stats.filter(s => known(s.name)).length), icon: BookmarkCheck }
  ]
  return <><PageTitle title="技能排行榜" sub="按独立岗位计数，同一岗位只贡献一次频次。"><Button icon={GitMerge} onClick={() => open('merge')}>合并同义词</Button></PageTitle>
    <div className="metrics">{metrics.map(({ name, val, icon: Icon }) => <div className="metric" key={name}><span><Icon size={17}/>{name}</span><b>{val}</b></div>)}</div>
    <section className="surface analysis-panel"><div className="filters"><RoleSelect value={role} onChange={setRole}/><Select label="统计范围" value={scope} onChange={setScope}>{['全部', '仅看必备', '仅看加分', '仅看未掌握'].map(s => <option key={s}>{s}</option>)}</Select>
      <label className="field search-field"><span>技能关键词</span><span className="searchbox"><Search size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="搜索技能"/></span></label></div>
      <div className="section-line"><h2><BarChart3 size={20}/> 技能频次</h2><div className="legend"><span><i/>必备</span><span><i/>加分</span></div></div>
      {!visible.length ? <Empty icon={Target} title={stats.length ? '没有匹配的技能' : '暂无可统计的技能'} text={stats.length ? '可以调整范围或搜索条件。' : '导入一批岗位，或先用演示数据查看排行榜。'} action={!bank.jobs.length && <SamplesButton/>}/> :
        <div className="rank-list">{visible.map((s, i) => <article className="rank-row" key={s.name}>
          <button className="rank-head" aria-expanded={expanded === s.name} onClick={() => setExpanded(expanded === s.name ? '' : s.name)}>
            <span className="rank-no">{String(i + 1).padStart(2, '0')}</span><span className="rank-info"><span className="rank-name"><b>{s.name}</b><span className={`tag ${s.grade === '核心必备' ? 'blue' : s.grade === '高频加分' ? 'teal' : ''}`}>{s.grade}</span>{known(s.name) && <span className="tag green">已掌握</span>}</span>
              <span className="stack"><i style={{ width: `${100*s.required/jobs.length}%` }}/><i style={{ width: `${100*s.bonus/jobs.length}%` }}/></span><small>必备 {s.required} · 加分 {s.bonus} · 岗位均薪 {kMoney(s.mean)}</small></span>
            <span className="rank-value"><b>{percent(count(s)/jobs.length)}</b><small>{count(s)} 个岗位</small></span><ChevronDown size={16}/></button>
          {expanded === s.name && <div className="rank-detail"><div className="row-between"><b>提及该技能的岗位</b><Button icon={known(s.name) ? Check : Circle} className={known(s.name) ? 'success' : ''} onClick={() => change(b => ({ ...b, mastered: hasSkill(b.mastered, s.name) ? b.mastered.filter(n => key(n) !== key(s.name)) : [...b.mastered, s.name] }))}>{known(s.name) ? '已掌握' : '标记为已掌握'}</Button></div>
            {s.jobs.map(j => <div key={j.id} className="compact-row"><div><b>{j.title}</b><small>{[j.company, j.salaryText || '薪资未知'].filter(Boolean).join(' · ')}</small></div><span className={`tag ${hasSkill(j.requiredSkills, s.name) ? 'blue' : 'teal'}`}>{hasSkill(j.requiredSkills, s.name) ? '必备' : '加分'}</span></div>)}</div>}
        </article>)}</div>}
    </section></>
}
export function Compare() {
  const { bank } = useRadar()
  const [dim, setDim] = useState<Dimension>('salary'), [preset, setPreset] = useState(1), [role, setRole] = useState(''), [more, setMore] = useState(false), [query, setQuery] = useState('')
  const jobs = useMemo(() => bank.jobs.filter(j => !role || j.roleTag === role), [role, bank.jobs])
  const data = useMemo(() => compare(jobs, dim, preset), [jobs, dim, preset]), { bins, rows, jumps } = data
  const filtered = rows.filter(r => key(r.name).includes(key(query)))
  return <><PageTitle title="薪资与年限对比" sub="比较各档岗位的技能出现率，找出下一档更常见的要求。" />
    <section className="surface controls"><div className="segments" aria-label="对比维度"><button aria-pressed={dim === 'salary'} onClick={() => setDim('salary')}><Coins size={18}/>按薪资区间</button><button aria-pressed={dim === 'experience'} onClick={() => setDim('experience')}><BriefcaseBusiness size={18}/>按经验年限</button></div>
      <div className="filters"><RoleSelect value={role} onChange={setRole}/>{dim === 'salary' && <Select label="薪资分档" value={String(preset)} onChange={s => setPreset(Number(s))}>{presets.map((p, i) => <option key={p.name} value={i}>{p.name} · {p.cuts.join(' / ')}K</option>)}</Select>}</div></section>
    <section className="insight"><div className="section-line"><h2><TrendingUp size={20}/>{dim === 'salary' ? '高薪跃迁' : '高年限跃迁'}</h2><span className="tag gold">出现率差值</span></div>
      <p>{data.available ? `${bins.at(-1)!.name}（${bins.at(-1)!.jobs.length} 个岗位）对比 ${bins[0].name}（${bins[0].jobs.length} 个岗位）` : '需要至少两个可对比的档位，且最高档、最低档均有样本。'}</p>
      {data.available && !jumps.length && <p>样本中没有出现率更高的技能。</p>}
      {jumps.slice(0, more ? undefined : 5).map(s => <div className="jump-row" key={s.name}><TrendingUp size={16}/><b>{s.name}</b><span className={`tag ${hasSkill(bank.mastered, s.name) ? 'green' : ''}`}>{hasSkill(bank.mastered, s.name) ? '已掌握' : '待学习'}</span><strong>+{Number((100*s.delta!).toFixed(1))}<small> 个百分点</small></strong></div>)}
      {jumps.length > 5 && <Button onClick={() => setMore(!more)} icon={ListFilter}>{more ? '收起' : `查看全部 ${jumps.length} 项`}</Button>}
    </section>
    <div className="section-line chart-title"><h2><GitCompareArrows size={20}/> 分组对比</h2><span className="quiet">{jobs.length - data.excluded} 个有效岗位</span></div>
    <p className="hint">{dim === 'salary' ? '按月薪中点分档，区间含下限、不含上限。' : '按规范化经验分档，空分组自动隐藏。'}未计入 {data.excluded} 条{dim === 'salary' ? '未知薪资' : '经验不限'}岗位。小样本差值仅供参考。</p>
    {rows.length > 0 && <label className="searchbox chart-search"><Search size={18}/><input aria-label="搜索对比技能" value={query} onChange={e => setQuery(e.target.value)} placeholder="搜索对比技能"/></label>}
    {!filtered.length ? <Empty icon={GitCompareArrows} title={rows.length ? '没有匹配的技能' : '暂无分组数据'} action={!bank.jobs.length && <SamplesButton/>}/> :
      <div className="charts">{filtered.map(r => <article className="chart" key={r.name}><h3>{r.name}</h3>{bins.map((g, i) => <div className={`chart-line line-${i}`} key={g.name}><div><span>{g.name}</span><small>{r.counts[i]}/{g.jobs.length} · {g.jobs.length ? percent(r.rates[i]) : '无样本'}</small></div><div className="meter"><i style={{ width: `${100*r.rates[i]}%` }}/></div></div>)}</article>)}</div>}
  </>
}
