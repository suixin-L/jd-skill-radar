import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { uid } from './model'
import { base64 } from './encoding'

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
  return choose('岗位截图', '分享或保存岗位截图', uris)
}
export async function shareBackup(text: string, name: string) {
  const uri = await cacheFile(uid(), name, text, Encoding.UTF8)
  return choose(name, '保存或发送整库 JSON 备份', [uri])
}
