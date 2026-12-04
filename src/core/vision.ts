import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { base64 } from './encoding'
import { object } from './model'
import { prompt, parseCards } from './parse'

export interface Vision { base: string; model: string; token: string }
export const blankVision = (): Vision => ({ base:'', model:'', token:'' })
export const zhipu = { base:'https://open.bigmodel.cn/api/paas/v4', model:'glm-4v-flash' }
const configKey = `jd-book:vision:${typeof document === 'undefined' ? '/' : new URL('./',document.baseURI).pathname}`
export function endpoint(base: string) {
  let url: URL
  try { url = new URL(base.trim()) } catch { throw Error('请输入模型服务的完整 HTTPS 地址。') }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw Error('服务地址必须是 HTTPS，且不能包含密码、参数或片段。')
  const path = url.pathname.replace(/\/+$/,'')
  url.pathname = path.endsWith('/chat/completions') ? path : `${path}/chat/completions`
  return url.href
}
export const configured = (v: Vision) => !!(v.base.trim() && v.model.trim() && v.token.trim())
export function loadVision(): Vision {
  try {
    const v = JSON.parse(localStorage.getItem(configKey) ?? 'null')
    if (object(v) && typeof v.base === 'string' && typeof v.model === 'string' && typeof v.token === 'string') return {base:v.base,model:v.model,token:v.token}
  } catch { /* An unavailable optional config must not prevent opening the book. */ }
  return blankVision()
}
export function saveVision(v: Vision) {
  if (v.base.trim()) endpoint(v.base)
  if (v.token.trim() && !configured(v)) throw Error('填写服务地址和模型名后再保存密钥。')
  if (v.base || v.model || v.token) localStorage.setItem(configKey, JSON.stringify(v))
  else localStorage.removeItem(configKey)
}
export function responseCards(data: unknown) {
  const content = object(data) && Array.isArray(data.choices) && object(data.choices[0]) && object(data.choices[0].message) ? data.choices[0].message.content : null
  const text = typeof content === 'string' ? content : Array.isArray(content) ? content.filter(p => object(p) && p.type === 'text' && typeof p.text === 'string').map(p => p.text).join('\n') : ''
  if (!text.trim()) throw Error('模型没有返回可读的岗位文字，可重试或直接粘贴。')
  return parseCards(text)
}
export async function recognize(v: Vision, image: Blob, signal: AbortSignal) {
  if (!configured(v)) throw Error('请先在设置里配置视觉模型。')
  const url = endpoint(v.base), headers = {Authorization:`Bearer ${v.token.trim()}`, 'Content-Type':'application/json'}
  const data = { model:v.model.trim(), messages:[{ role:'user', content:[
    {type:'text',text:prompt}, {type:'image_url',image_url:{url:`data:image/jpeg;base64,${await base64(image)}`}}
  ] }] }
  const controller = new AbortController(), cancel = () => controller.abort()
  signal.addEventListener('abort', cancel, {once:true})
  const timer = setTimeout(cancel, 35_000)
  try {
    if (signal.aborted) throw new DOMException('取消','AbortError')
    let status: number, payload: unknown
    if (Capacitor.isNativePlatform()) {
      const r = await CapacitorHttp.post({url,headers,data,disableRedirects:true,connectTimeout:10_000,readTimeout:30_000,responseType:'json'})
      status=r.status; payload=r.data
    } else {
      const r = await fetch(url,{method:'POST',headers,body:JSON.stringify(data),signal:controller.signal,redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'})
      status=r.status; payload=r.ok ? await r.json() : null
    }
    if (controller.signal.aborted) throw new DOMException('取消','AbortError')
    if (status < 200 || status >= 300) throw Error(status === 401 || status === 403 ? '模型拒绝授权，请检查 API Key 和模型权限。' : `识别服务返回 ${status}，截图仍在本机。`)
    return responseCards(payload)
  } catch (e) {
    if (signal.aborted) throw new DOMException('取消','AbortError')
    if (controller.signal.aborted) throw Error('识别超时，请稍后重试。')
    if (e instanceof TypeError) throw Error('无法连接模型，请检查网络；网页版还需服务允许跨域访问。')
    throw e
  } finally { clearTimeout(timer); signal.removeEventListener('abort',cancel) }
}
