import { Capacitor } from '@capacitor/core'
import { uid, type Photo } from './model'

export function dimensions(w: number, h: number, max = 1280) {
  if (!w || !h) throw Error('图片尺寸无效。')
  const scale = Math.min(1, max / Math.max(w, h))
  return [Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))] as const
}
export async function compress(blob: Blob, id: string = uid()): Promise<Photo> {
  if (!blob.size || blob.size > 24 * 1024 * 1024 || /svg/i.test(blob.type)) throw Error('请选择一张 24 MB 以内的普通截图。')
  const url = URL.createObjectURL(blob), img = new Image()
  try {
    img.src = url; await img.decode()
    async function render(max: number) {
      const [w,h] = dimensions(img.naturalWidth, img.naturalHeight, max), canvas = document.createElement('canvas')
      canvas.width=w; canvas.height=h
      const ctx=canvas.getContext('2d'); if (!ctx) throw Error('无法读取图片。')
      ctx.fillStyle='#fff'; ctx.fillRect(0,0,w,h); ctx.drawImage(img,0,0,w,h)
      try { return await new Promise<Blob>((res,rej) => canvas.toBlob(b => b ? res(b) : rej(Error('图片压缩失败。')), 'image/jpeg', .78)) }
      finally { canvas.width=canvas.height=1 }
    }
    return { id, full:await render(1280), thumb:await render(160) }
  } finally { URL.revokeObjectURL(url) }
}
function download(blob: Blob, name: string) {
  const url=URL.createObjectURL(blob), a=document.createElement('a')
  a.href=url; a.download=name; document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
export async function jsonDownload(value: unknown, filename: string) {
  const text = JSON.stringify(value, null, 2)
  if (Capacitor.isNativePlatform()) return (await import('./native-export')).shareBackup(text, filename)
  download(new Blob([text],{type:'application/json'}),filename); return '已下载文字备份。'
}
export async function sharePhoto(blob: Blob) {
  const file = new File([blob], '岗位截图.jpg', { type:'image/jpeg' })
  if (Capacitor.isNativePlatform()) return (await import('./native-export')).shareImages([file])
  if (navigator.canShare?.({files:[file]})) {
    try { await navigator.share({files:[file],title:'岗位截图'}); return '已分享截图。' }
    catch (e) { if ((e as Error).name === 'AbortError') return '已取消分享。' }
  }
  download(blob,file.name); return '已下载截图。'
}
export async function copyText(value: string) {
  try { await navigator.clipboard.writeText(value); return true } catch {
    const el=document.createElement('textarea'); el.value=value
    el.style.cssText='position:fixed;opacity:0'
    const parent=document.querySelector('dialog[open]:last-of-type') ?? document.body
    parent.append(el); el.select()
    try { return document.execCommand('copy') } finally { el.remove() }
  }
}
