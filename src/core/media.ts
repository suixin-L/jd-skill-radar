import { Capacitor } from '@capacitor/core'

export interface Shot { id: string; url: string; name: string }
export interface Sheet { url: string; file: File; from: number; to: number }
export function cropRect(w: number, h: number, top: number, bottom: number) {
  const portrait = h > w
  const y = portrait ? Math.round(h * Math.min(30, Math.max(0, top)) / 100) : 0
  const end = portrait ? Math.round(h * Math.min(30, Math.max(0, bottom)) / 100) : 0
  return { y, height: Math.max(1, h - y - end) }
}
async function image(url: string) {
  const img = new Image()
  img.src = url
  await img.decode()
  return img
}
export async function makeSheets(shots: Shot[], batch: number, top: number, bottom: number, onProgress: (i: number) => void) {
  const sheets: Sheet[] = []
  try {
    for (let start = 0; start < shots.length; start += batch) {
      const slice = shots.slice(start, start + batch), cells = []
      for (const s of slice) {
        const img = await image(s.url), w = img.naturalWidth, h = img.naturalHeight
        cells.push({ w, ...cropRect(w, h, top, bottom), url: s.url })
        img.removeAttribute('src')
      }
      const cell = 980, gap = 12, header = 58, cols = Math.min(2, cells.length)
      const rowHeight: number[] = []
      cells.forEach((c, i) => {
        const r = Math.floor(i / cols)
        rowHeight[r] = Math.max(rowHeight[r] ?? 0, header + Math.min(3300, Math.round(cell * c.height / c.w)))
      })
      const w = cell * cols + gap * (cols + 1), h = rowHeight.reduce((a, b) => a + b, gap * (rowHeight.length + 1))
      const scale = Math.min(1, 7500 / h, Math.sqrt(13_000_000 / (w * h)))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale)
      const ctx = canvas.getContext('2d')
      if (!ctx) throw Error('浏览器无法创建画布。')
      ctx.scale(scale, scale); ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, 0, w, h)
      ctx.imageSmoothingQuality = 'high'
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i], row = Math.floor(i / cols), x = gap + (i % cols) * (cell + gap)
        const y = gap + rowHeight.slice(0, row).reduce((a, b) => a + b + gap, 0), available = rowHeight[row] - header
        const zoom = Math.min(cell / c.w, available / c.height), width = c.w * zoom
        ctx.fillStyle = '#fff'; ctx.fillRect(x, y, cell, rowHeight[row])
        ctx.fillStyle = '#102d58'; ctx.fillRect(x, y, cell, header)
        ctx.fillStyle = '#fff'; ctx.font = 'bold 38px sans-serif'; ctx.textBaseline = 'middle'
        ctx.fillText(`JD #${start + i + 1}`, x + 20, y + header / 2)
        const img = await image(c.url)
        ctx.drawImage(img, 0, c.y, c.w, c.height, x + (cell - width) / 2, y + header, width, c.height * zoom)
        img.removeAttribute('src')
      }
      const blob = await new Promise<Blob>((res, rej) => canvas.toBlob(v => v ? res(v) : rej(Error('拼图导出失败')), 'image/jpeg', .93))
      canvas.width = canvas.height = 1
      const to = start + slice.length, file = new File([blob], `JD-${start + 1}-${to}.jpg`, { type: 'image/jpeg' })
      sheets.push({ url: URL.createObjectURL(file), file, from: start + 1, to }); onProgress(to)
    }
    return sheets
  } catch (e) { sheets.forEach(s => URL.revokeObjectURL(s.url)); throw e }
}
export function download(url: string, filename: string) {
  const a = document.createElement('a'); a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
}
export async function jsonDownload(value: unknown, filename: string) {
  const text = JSON.stringify(value, null, 2)
  if (Capacitor.isNativePlatform()) return (await import('./native-export')).shareBackup(text, filename)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  download(url, filename); setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return '已请求下载整库 JSON 备份。'
}
export async function exportSheet(sheet: Sheet) {
  if (Capacitor.isNativePlatform()) return (await import('./native-export')).shareImages([sheet.file])
  download(sheet.url, sheet.file.name)
  return '已请求下载拼图。'
}
export async function shareSheets(sheets: Sheet[]) {
  const files = sheets.map(s => s.file)
  if (Capacitor.isNativePlatform()) return (await import('./native-export')).shareImages(files)
  try {
    if (navigator.share && navigator.canShare?.({ files })) {
      await navigator.share({ files, title: 'JD 编号拼图' })
      return '已分享拼图。'
    }
  } catch (e) { if ((e as Error).name === 'AbortError') return '已取消分享。' }
  for (const [index, sheet] of sheets.entries()) {
    if (index) await new Promise<void>(resolve => setTimeout(resolve, 180))
    download(sheet.url, sheet.file.name)
  }
  return '已请求下载；若浏览器限制多文件，可逐张下载。'
}
export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true } catch {
    const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'
    document.body.appendChild(t); t.select()
    try { return document.execCommand('copy') } catch { return false } finally { t.remove() }
  }
}
