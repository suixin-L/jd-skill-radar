import type { Bank, Experience, Job, Phase, Plan, Priority, Project, Topic } from '../core/model'
import { duplicateKey, salary, skillPair } from '../core/normalize'

type JobSeed = [
  title: string, company: string, city: string, salaryText: string, experience: Experience,
  companySize: string, required: string[], bonus: string[], highlight: string, education?: string
]
const makeJobs = (slug: string, roleTag: string, seeds: JobSeed[]): Job[] =>
  seeds.map(([title, company, city, salaryText, experience, companySize, required, bonus, highlight, education], i) => ({
    id: `sample-${slug}-jd-${String(i + 1).padStart(2, '0')}`, isSample: true,
    createdAt: `2026-01-${String(i + 1).padStart(2, '0')}T08:00:00.000Z`,
    title, company, city, salaryText, experience, companySize, education: education ?? '本科', roleTag,
    source: '虚构演示 JD', ...salary(salaryText), ...skillPair(required, bonus, {}), highlights: [highlight]
  }))

const frontend = makeJobs('frontend', '前端开发', [
  ['Web 前端实习生', '青笺课堂', '武汉', '220-300元/天', '在校/应届', '20-99人', ['HTML', 'CSS', 'JavaScript', 'Git'], ['Vue 3', 'TypeScript'], '跟随导师开发选课页，能定位移动端布局问题。'],
  ['初级前端开发', '岚序工单', '成都', '7-11K', '1年以内', '20-99人', ['JavaScript', 'CSS', 'Vue 3', 'Git'], ['TypeScript', 'Vitest'], '维护售后工单的表单校验和空状态。', '大专'],
  ['H5 前端工程师', '柚核零售', '广州', '10-15K·13薪', '1-3年', '100-499人', ['JavaScript', 'CSS', 'Vue 3', '移动端适配'], ['TypeScript', '性能优化'], '负责会员券活动页，处理键盘遮挡与图片首屏加载。'],
  ['后台产品前端开发', '循墨仓储', '合肥', '12-17K', '1-3年', '100-499人', ['TypeScript', 'Vue 3', 'Git', '组件设计'], ['ECharts', 'Vitest'], '完成入库明细、批量编辑和多条件筛选。'],
  ['React 前端工程师', '汐尺智造', '苏州', '15-21K·14薪', '1-3年', '100-499人', ['TypeScript', 'React', 'CSS', 'Git'], ['组件设计', 'Playwright'], '为工厂排班实现可编辑看板与冲突提示。'],
  ['数据可视化前端', '图湾数策', '南京', '1.6-2.4万', '3-5年', '20-99人', ['TypeScript', 'Vue 3', 'ECharts', '性能优化'], ['WebGL', '组件设计'], '将多源指标映射为可联动、可下钻的图表。'],
  ['企业服务前端工程师', '叶梭企服', '杭州', '18-26K·13薪', '3-5年', '500-999人', ['TypeScript', 'React', '组件设计', 'Vitest'], ['CI/CD', 'Node.js'], '负责客户工作台与跨产品组件包的发布。'],
  ['前端性能工程师', '泊棱出行', '上海', '23-33K·15薪', '3-5年', '1000-9999人', ['TypeScript', 'React', '性能优化', '前端监控'], ['Playwright', 'Node.js'], '排查弱网列表的长任务，给出可复现的对照指标。'],
  ['低代码平台高级前端', '简域表单', '深圳', '26-36K·14薪', '5-10年', '500-999人', ['TypeScript', 'Vue 3', '组件设计', '性能优化', '前端工程化'], ['微前端', 'JSON Schema'], '主导动态表单渲染器，治理配置升级与兼容。'],
  ['高级前端工程师', '穹页协作', '北京', '30-42K·16薪', '5-10年', '1000-9999人', ['TypeScript', 'React', '前端工程化', '性能优化'], ['Web Worker', '前端监控'], '拆解多人编辑器的渲染瓶颈并维护灰度发布流程。'],
  ['前端基础架构工程师', '翎格云工坊', '杭州', '35-50K·15薪', '5-10年', '500-999人', ['TypeScript', 'Node.js', '前端工程化', '组件设计', '性能优化'], ['CI/CD', '微前端'], '为多个产品组维护组件兼容矩阵与构建预算。'],
  ['前端架构负责人', '栖望协同', '上海', '42-60K·16薪', '10年以上', '1000-9999人', ['TypeScript', '前端工程化', '性能优化', '前端监控', '组件设计'], ['微前端', 'React'], '设计跨业务架构演进方案，按指标验证迁移收益。']
])

const java = makeJobs('java', 'Java后端', [
  ['Java 研发实习生', '绢桥票务', '西安', '200-280元/天', '在校/应届', '20-99人', ['Java', 'SQL', 'Git'], ['Spring Boot', 'JUnit'], '维护排期查询接口，为边界日期补充单元测试。'],
  ['初级 Java 开发', '白栈商贸', '长沙', '6-10K·13薪', '1年以内', '20-99人', ['Java', 'Spring Boot', 'MySQL'], ['Git', 'Redis'], '处理商户资料录入及合同导出。', '大专'],
  ['Java 后台开发工程师', '泉叙门店', '厦门', '10-15K', '1-3年', '100-499人', ['Java', 'Spring Boot', 'MySQL', 'MyBatis'], ['Redis', 'JUnit'], '维护进销存 API，核对分页与库存查询口径。'],
  ['会员平台后端开发', '沐梧会员', '成都', '12-18K·13薪', '1-3年', '100-499人', ['Java', 'Spring Boot', 'MySQL', 'Redis'], ['Kafka', 'Docker'], '实现会员积分流水，处理重复提交。'],
  ['物流 Java 工程师', '序岚货运', '武汉', '15-20K·14薪', '1-3年', '500-999人', ['Java', 'Spring Boot', 'MySQL', 'Redis'], ['RabbitMQ', '索引优化'], '对接物流回调并核对异常运单。'],
  ['交易系统研发工程师', '镜榆订货', '杭州', '18-27K·14薪', '3-5年', '100-499人', ['Java', 'Spring Boot', 'MySQL', 'Redis', '消息队列'], ['幂等设计', 'Docker'], '负责订单状态流转、超时关单与重复消息处理。'],
  ['支付对账后端工程师', '原点清分工坊', '深圳', '20-30K·15薪', '3-5年', '500-999人', ['Java', 'MySQL', '幂等设计', '索引优化'], ['Kafka', '链路追踪'], '处理日终核对、异常差错和重跑一致性。'],
  ['微服务平台研发', '禾隅云件', '南京', '23-33K·14薪', '3-5年', '500-999人', ['Java', 'Spring Boot', 'Spring Cloud', '分布式系统', 'Redis'], ['Kubernetes', '链路追踪'], '建设服务配置及降级机制，跟踪调用链延迟。'],
  ['资深交易后端工程师', '朔舟供应链', '上海', '27-39K·15薪', '5-10年', '1000-9999人', ['Java', '分布式系统', '幂等设计', 'MySQL', 'Kafka'], ['JVM 调优', '链路追踪'], '拆解跨仓订单的事件边界，验证重放安全性。'],
  ['Java 性能工程师', '厘川数仓', '北京', '31-45K·16薪', '5-10年', '1000-9999人', ['Java', '分布式系统', 'JVM 调优', '索引优化', 'Redis'], ['Kafka', '容量规划'], '为高峰查询建压测基线，定位 GC 与数据库瓶颈。'],
  ['库存架构工程师', '云桨集配', '杭州', '35-48K·15薪', '5-10年', '500-999人', ['Java', '分布式系统', '幂等设计', 'Redis', '消息队列'], ['容量规划', 'Spring Cloud'], '负责跨库库存预占与补偿，演练下游延迟。'],
  ['后端架构负责人', '松陌算网', '上海', '45-65K·16薪', '10年以上', '1000-9999人', ['Java', '分布式系统', 'JVM 调优', '容量规划', '链路追踪'], ['幂等设计', 'Kubernetes'], '制定容量模型、隔离策略与架构演进验收基线。']
])

const ai = makeJobs('ai', 'AI应用开发', [
  ['AI 应用开发实习生', '莓丘笔记', '南京', '250-350元/天', '在校/应届', '20-99人', ['Python', '提示词设计', 'Git'], ['FastAPI', 'RAG'], '整理问答样本，记录不同提示词的输出差异。'],
  ['知识工具初级研发', '笺帆文库', '合肥', '8-11K', '1年以内', '20-99人', ['Python', 'SQL', '提示词设计'], ['LangChain', '文档解析'], '实现文档抽取与摘要，保留原文定位。'],
  ['智能客服应用开发', '棱沐客服', '成都', '12-17K·13薪', '1-3年', '100-499人', ['Python', 'FastAPI', '提示词设计'], ['RAG', 'Docker'], '接入人工转接，处理意图不明确的咨询。'],
  ['知识库研发工程师', '屿航知识社', '武汉', '14-20K', '1-3年', '100-499人', ['Python', 'RAG', '向量检索', '文档解析'], ['LangChain', '检索评测'], '把操作手册切分入库，回答中附引用段落。'],
  ['AI 工作流开发', '方楹流程', '广州', '16-23K·14薪', '1-3年', '20-99人', ['Python', 'FastAPI', '工具调用', '提示词设计'], ['Docker', '模型评测'], '将表单分类和工单创建串为可重试任务。'],
  ['搜索增强应用研发', '卷荷检索', '杭州', '19-28K·14薪', '3-5年', '100-499人', ['Python', 'RAG', '向量检索', '检索评测'], ['混合检索', '重排序'], '对齐多种召回策略的命中率及查询耗时。'],
  ['文档智能研发工程师', '竹屏文研', '苏州', '21-30K·14薪', '3-5年', '100-499人', ['Python', 'RAG', '文档解析', '模型评测'], ['向量检索', 'OCR'], '对表格和跨页证据做结构化提取与评估。'],
  ['模型应用平台工程师', '砚泊算台', '深圳', '24-34K·15薪', '3-5年', '500-999人', ['Python', 'FastAPI', '模型评测', '服务可观测性'], ['Kubernetes', '推理优化'], '统一应用追踪，记录令牌消耗及响应分位数。'],
  ['高级 RAG 工程师', '蓝棹问答', '北京', '28-40K·15薪', '5-10年', '500-999人', ['Python', 'RAG', '检索评测', '混合检索', '重排序'], ['服务可观测性', '模型评测'], '针对多版本手册建立难例集并评估重排收益。'],
  ['智能体平台高级研发', '杉阔协作', '上海', '32-46K·16薪', '5-10年', '500-999人', ['Python', '工具调用', '模型评测', '服务可观测性'], ['RAG', '异步任务编排'], '为工具调用提供超时回退、权限确认与回放。'],
  ['推理服务架构工程师', '雾垣算坊', '杭州', '36-50K·15薪', '5-10年', '1000-9999人', ['Python', '推理优化', '模型评测', '服务可观测性', 'Kubernetes'], ['容量规划', '模型量化'], '权衡并发吞吐与首字延迟，按业务负载验证。'],
  ['AI 应用架构负责人', '樾章智研', '北京', '45-62K·16薪', '10年以上', '1000-9999人', ['Python', 'RAG', '模型评测', '检索评测', '服务可观测性'], ['推理优化', '混合检索'], '定义跨应用上线门槛，串联离线评测与线上复盘。', '硕士']
])

const topic = (skill: string, priority: Priority, description: string, keyPoints: string[], resources: string[]): Topic =>
  ({ skill, priority, description, keyPoints, resources })
const project = (name: string, difficulty: Project['difficulty'], description: string, skillsCovered: string[], deliverables: string[], resumeHighlight: string): Project =>
  ({ name, difficulty, description, skillsCovered, deliverables, resumeHighlight })
const phase = (name: string, duration: string, goal: string, topics: Topic[], projects: Project[]): Phase =>
  ({ name, duration, goal, topics, projects })
const plan = (slug: string, title: string, targetRole: string, targetSalary: string, summary: string, phases: Phase[]): Plan =>
  ({ id: `sample-${slug}-plan`, title, targetRole, targetSalary, summary, phases, isSample: true, done: [] })

const frontendPlan = plan('frontend', '前端进阶：从类型到性能', '前端开发', '20-30K',
  '用同一个工单工作台串起类型建模、组件测试和性能诊断。', [
    phase('类型与交互', '第 1-2 周', '让异步状态和表单输入可以被类型检查。', [
      topic('TypeScript', 'core', '围绕真实页面状态建模，并在接口边界处理未知输入。', ['可辨识联合', '类型守卫', '泛型分页结果'], ['TypeScript Handbook：Narrowing', '搜索：表单状态机 类型建模'])
    ], [project('工单状态面板', '入门', '构建能筛选、重试和标注异常的工单列表。', ['TypeScript', 'Vue 3'], ['展示加载、空、错误和成功四态', '为非法输入与重试补充测试'], '说明状态建模避免了哪类页面异常，用失败用例演示效果。')]),
    phase('组件边界与测试', '第 3-4 周', '让多处表单共用校验、错误提示和保存逻辑。', [
      topic('组件设计', 'core', '拆分渲染与状态契约，确保替换控件不会破坏业务规则。', ['插槽与受控输入', '组件事件契约', '键盘可访问性'], ['Vue 官方指南：组件基础', 'Vitest 指南：Mocking']),
      topic('Vitest', 'important', '用行为测试覆盖失败路径。', ['参数化测试', '模拟异步校验'], ['搜索：Vue Test Utils 表单交互'])
    ], [project('可复用审批表单', '进阶', '让两种工单复用一套表单渲染。', ['组件设计', 'Vitest'], ['覆盖必填、远程错误与重复提交', '仅用键盘完成填写与提交'], '展示一次组件契约变更，以及回归测试如何暴露兼容问题。')]),
    phase('性能复盘', '第 5-6 周', '把长列表卡顿变成可复测的工程问题。', [
      topic('性能优化', 'core', '在固定设备配置下比较交互耗时。', ['Performance 时间线', '长任务分解', '虚拟列表'], ['Chrome DevTools：Performance', '搜索：列表虚拟化 实测'])
    ], [project('一万条工单流畅滚动', '高薪亮点', '优化同一批模拟数据的筛选与滚动。', ['TypeScript', '性能优化', '前端工程化'], ['保留优化前后的时间线', '记录相同条件下五次筛选的中位耗时'], '用自己的测量值描述变化，并说明虚拟滚动的取舍。')])
  ])

const javaPlan = plan('java', 'Java 交易服务实战', 'Java后端', '25-35K',
  '从下单接口走到库存、幂等与容量复盘，保留每一步的测试证据。', [
    phase('接口与数据', '第 1-2 周', '构建可重复测试的订单服务。', [
      topic('Spring Boot', 'core', '让参数校验、状态码和异常响应保持统一。', ['分层与 DTO', '事务边界', '集成测试'], ['Spring Guides：Building a RESTful Web Service', 'JUnit 用户指南'])
    ], [project('订单 API', '入门', '建立订单及明细表，提供下单与取消接口。', ['Java', 'Spring Boot', 'MySQL'], ['提交表结构与接口用例', '证明取消失败不会写入半条数据'], '用一个失败请求解释事务边界如何保护订单状态。')]),
    phase('可靠消息', '第 3-5 周', '让回调重放和消息重复时不产生重复扣减。', [
      topic('幂等设计', 'core', '为同步请求和异步消费分别定义幂等键。', ['唯一索引', '消费去重', '状态机校验'], ['MySQL 手册：InnoDB 事务', '搜索：事务发件箱 模式']),
      topic('消息队列', 'important', '记录重放过程及失败补偿。', ['确认机制', '退避重试', '死信审查'], ['RabbitMQ 教程：Work Queues'])
    ], [project('库存预占与补偿', '进阶', '把库存预占接到订单流转，保留事件轨迹。', ['幂等设计', 'MySQL', '消息队列'], ['重复投递十次仅扣减一次', '模拟消费中断并验证恢复后的库存'], '通过重放日志说明幂等键的作用范围与失效边界。')]),
    phase('压力与定位', '第 6-8 周', '比较不同并发量下的服务瓶颈。', [
      topic('分布式系统', 'core', '建立容量基线并区分数据库和应用延迟。', ['分位数延迟', '连接池', '慢查询执行计划'], ['MySQL 手册：EXPLAIN', '搜索：JFR 数据库连接池 火焰图'])
    ], [project('交易链路压测档案', '高薪亮点', '对同一订单服务做渐进压测并留存对照实验。', ['分布式系统', '索引优化', 'JVM 调优'], ['记录三档并发的吞吐、P95 和错误率', '只改变一个参数再测并解释差异'], '写清环境、负载与实际观测值，不把本地结果描述为线上规模。')])
  ])

const aiPlan = plan('ai', '把知识库做成可评测的应用', 'AI应用开发', '25-40K',
  '以本地文档问答为主线，逐步加上引用、对照评测和故障记录。', [
    phase('文档到回答', '第 1-2 周', '构建能返回原文引用的最小问答流程。', [
      topic('Python', 'core', '实现可复用的解析与数据清洗步骤。', ['文本编码', '文档分块', '数据类与单测'], ['Python 教程：数据结构', '搜索：文档分块 overlap']),
      topic('RAG', 'core', '检索时保留来源与段落，证据不足时拒答。', ['文档 ID', '检索上下文', '引用和拒答'], ['搜索：检索增强生成 引用溯源'])
    ], [project('可溯源手册问答', '入门', '使用自有公开手册准备问答样本，允许模拟生成器。', ['Python', 'RAG', '文档解析'], ['返回文件名与段落号', '为无依据的问题返回未找到'], '演示一条正常引用和一条拒答案例，说明如何避免编造来源。')]),
    phase('检索的对照实验', '第 3-4 周', '用标注数据判断召回与重排是否真的改善。', [
      topic('检索评测', 'core', '把相关段落标到问题上，比较检索策略。', ['Recall@5', '按问题类别分桶', '难例分析'], ['搜索：信息检索 Recall@K MRR', '搜索：稀疏检索 密集检索 混合']),
      topic('重排序', 'bonus', '观察二阶段排序对质量和延迟的影响。', ['候选集大小', '重排延迟'], ['搜索：cross encoder 重排序'])
    ], [project('召回回归基线', '进阶', '用人工标注的问题集比较关键词检索与混合检索。', ['检索评测', '混合检索', '重排序'], ['至少标注二十个问题的相关段落', '给出相同比较条件下的指标和三个失败样例'], '写清样本规模、指标变化与未改善的问题类型。')]),
    phase('应用质量与上线门槛', '第 5-7 周', '让延迟、失败和引用质量都可追查。', [
      topic('模型评测', 'core', '拆分引用正确率、事实支撑与端到端延迟。', ['人工评分口径', '版本对照', '样本泄漏检查'], ['搜索：RAG 评估 忠实度 人工标注']),
      topic('服务可观测性', 'important', '在不记录私密原文的前提下定位故障。', ['请求标识', '分段耗时', '超时与降级'], ['OpenTelemetry：Signals', 'FastAPI 教程：错误处理'])
    ], [project('问答质量周报', '高薪亮点', '把评测结果、请求轨迹与超时降级录成可回放报告。', ['FastAPI', '模型评测', '服务可观测性'], ['展示两个版本的质量与耗时对照', '模拟检索超时并记录降级结果'], '用真实的离线评测结果解释选择某个模型或检索策略的原因。')])
  ])

export const sampleSets: { role: string; jobs: Job[]; plan: Plan }[] = [
  { role: '前端开发', jobs: frontend, plan: frontendPlan },
  { role: 'Java后端', jobs: java, plan: javaPlan },
  { role: 'AI应用开发', jobs: ai, plan: aiPlan }
]

export function loadSample(bank: Bank, role: string): Bank {
  const set = sampleSets.find(s => s.role === role)
  if (!set) return bank
  const ids = new Set(bank.jobs.map(j => j.id)), fingerprints = new Set(bank.jobs.map(duplicateKey))
  const added = set.jobs.filter(j => {
    const fingerprint = duplicateKey(j)
    if (ids.has(j.id) || fingerprints.has(fingerprint)) return false
    ids.add(j.id); fingerprints.add(fingerprint)
    return true
  }).map(j => ({ ...j, highlights: [...j.highlights], ...skillPair(j.requiredSkills, j.bonusSkills, bank.aliases) }))
  const matchingPlan = bank.plans.find(p => p.id === set.plan.id || (p.title === set.plan.title && p.targetRole === set.plan.targetRole))
  const newPlan = matchingPlan ?? structuredClone(set.plan)
  const activePlan = bank.plans.some(p => p.id === bank.activePlan) ? bank.activePlan : newPlan.id
  if (!added.length && matchingPlan && activePlan === bank.activePlan) return bank
  return { ...bank, jobs: [...bank.jobs, ...added], plans: matchingPlan ? bank.plans : [...bank.plans, newPlan], activePlan }
}

export function clearSamples(bank: Bank): Bank {
  const plans = bank.plans.filter(p => !p.isSample)
  return { ...bank, jobs: bank.jobs.filter(j => !j.isSample), plans,
    activePlan: plans.some(p => p.id === bank.activePlan) ? bank.activePlan : plans[0]?.id ?? null }
}
