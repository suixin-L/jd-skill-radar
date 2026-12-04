import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { uid } from './model'

async function base64(file: Blob) {
  const bytes = new Uint8Array(await file.arrayBuffer()), parts: string[] = []
  // Multiples of three avoid padding inside the concatenated base64 stream.
  const chunk = 3 * 8192
  for (let i = 0; i < bytes.length; i += chunk) {
    parts.push(btoa(String.fromCharCode(...bytes.subarray(i, i + chunk))))
  }
  return parts.join('')
}

async function cacheFile(folder: string, name: string, data: string, encoding?: Encoding) {
  const path = `jd-share/${folder}/${name.replace(/[/\\]/g, '_')}`
  await Filesystem.writeFile({ directory: Directory.Cache, path, data, recursive: true, ...(encoding ? { encoding } : {}) })
  const { uri } = await Filesystem.getUri({ directory: Directory.Cache, path })
  return uri
}

async function choose(title: string, dialogTitle: string, files: string[]) {
  try {
    await Share.share({ title, files, dialogTitle })
    return '已调用系统分享。'
  } catch (err) {
    const error = err as { name?: string; message?: string } | null
    const message = typeof err === 'string' ? err : error?.message ?? ''
    if (error?.name === 'AbortError' || /^(?:share |user )?cancel(?:l)?ed[.!]?$/i.test(message.trim())) return '已取消分享。'
    throw err
  }
}

export async function shareImages(files: File[]) {
  const folder = uid(), uris: string[] = []
  // Different exports never overwrite a file a receiving app may still be reading.
  for (const file of files) uris.push(await cacheFile(folder, file.name, await base64(file)))
  return choose('JD 编号拼图', '分享或保存 JD 拼图', uris)
}
export async function shareBackup(text: string, name: string) {
  const uri = await cacheFile(uid(), name, text, Encoding.UTF8)
  return choose(name, '保存或发送整库 JSON 备份', [uri])
}
