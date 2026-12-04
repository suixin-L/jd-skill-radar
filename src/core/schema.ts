export const priorities = ['core', 'important', 'bonus'] as const
export const difficulties = ['入门', '进阶', '高薪亮点'] as const
const text = { type: 'string' }, nonempty = { type: 'string', minLength: 1 }
const array = (items: object) => ({ type: 'array', items })
const strings = array(text)
const record = (properties: Record<string, object>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
const topic = record({ skill: nonempty, priority: { enum: priorities }, description: nonempty, keyPoints: strings, resources: strings })
const project = record({ name: nonempty, difficulty: { enum: difficulties }, description: nonempty, skillsCovered: strings, deliverables: strings, resumeHighlight: nonempty })
const phase = { ...record({ name: nonempty, duration: nonempty, goal: nonempty, topics: array(topic), projects: array(project) }),
  anyOf: [{ properties: { topics: { minItems: 1 } } }, { properties: { projects: { minItems: 1 } } }] }
export const planSchema = record({ title: nonempty, targetRole: text, targetSalary: text, summary: nonempty, phases: { ...array(phase), minItems: 1 } })
