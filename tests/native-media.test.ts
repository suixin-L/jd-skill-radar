import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { exportSheet, jsonDownload, shareSheets, type Sheet } from '../src/core/media'

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: vi.fn() } }))
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' }, Encoding: { UTF8: 'utf8' }, Filesystem: { writeFile: vi.fn(), getUri: vi.fn() }
}))
vi.mock('@capacitor/share', () => ({ Share: { share: vi.fn() } }))
const native = vi.mocked(Capacitor.isNativePlatform), write = vi.mocked(Filesystem.writeFile)
const getUri = vi.mocked(Filesystem.getUri), share = vi.mocked(Share.share)
const data = Uint8Array.from({length: 52_001}, (_, i) => i % 256)
const sheets: Sheet[] = [1, 2].map((n) => ({
  url: `blob:preview-${n}`, file: new File([n === 1 ? data : Uint8Array.of(255,216,255)], `JD-${n}.jpg`, {type:'image/jpeg'}), from:n, to:n
}))
const bank = { version:1, note:'包含中文、换行\n和引号"', jobs:[] }, filename = 'jd-skill-radar-2026-12-01.json'
const uri = (path: string) => `file:///data/user/0/io.github.jdskillradar.app/cache/${path}`
beforeEach(() => {
  vi.resetAllMocks()
  native.mockReturnValue(true)
  write.mockResolvedValue({uri: 'unused-write-result'})
  getUri.mockImplementation(async ({path}) => ({uri:uri(path)}))
  share.mockResolvedValue({})
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('APK 导出', () => {
  it('多图顺序写入 Cache，获取真实 URI 后共享；大文件的 base64 跨块不失真', async () => {
    await expect(shareSheets(sheets)).resolves.toMatch(/系统分享/)
    const saved = write.mock.calls.map(([options]) => options)
    expect(saved).toHaveLength(2)
    expect(saved.map(s => s.data)).toEqual([Buffer.from(data).toString('base64'), '/9j/'])
    const paths = saved.map(s=>s.path)
    for (const [i, s] of saved.entries()) {
      expect(s).toMatchObject({directory:Directory.Cache, recursive:true})
      expect(s).not.toHaveProperty('encoding')
      expect(s.path).toMatch(new RegExp(`^jd-share/[^/]+/JD-${i+1}\\.jpg$`))
      expect(getUri).toHaveBeenNthCalledWith(i+1,{path:s.path, directory:Directory.Cache})
    }
    expect(share).toHaveBeenCalledExactlyOnceWith({title:'JD 编号拼图',dialogTitle:'分享或保存 JD 拼图',files:paths.map(uri)})
  })
  it('单图也用原生分享，同一文件名再次导出不会覆盖前次分享的文件',async()=>{
    await exportSheet(sheets[0]);await exportSheet(sheets[0])
    expect(write.mock.calls[0][0].path).not.toBe(write.mock.calls[1][0].path)
    expect(share.mock.calls[0][0].files).toEqual([uri(getUri.mock.calls[0][0].path)])
  })
  it('备份按 UTF-8 写入缓存，以原 JSON 文件名分享，不编码为 base64',async()=>{
    await expect(jsonDownload(bank,filename)).resolves.toMatch(/系统分享/)
    const opts=write.mock.calls[0][0]
    expect(opts).toMatchObject({directory:Directory.Cache, encoding:Encoding.UTF8, data:JSON.stringify(bank,null,2),recursive:true})
    expect(opts.path.endsWith('/'+filename)).toBe(true)
    expect(getUri).toHaveBeenCalledExactlyOnceWith({directory:Directory.Cache,path:opts.path})
    expect(share).toHaveBeenCalledExactlyOnceWith({title:filename,files:[uri(opts.path)],dialogTitle:'保存或发送整库 JSON 备份'})
  })
  const operations=[['拼图',()=>shareSheets(sheets)],['单图',()=>exportSheet(sheets[0])],['备份',()=>jsonDownload(bank,filename)]] as const
  it.each(operations)('%s：取消不是错误，不回退网页下载',async(_,run)=>{
    share.mockRejectedValueOnce(new Error('Share canceled'));await expect(run()).resolves.toBe('已取消分享。')
  })
  it.each(operations)('%s：写入或 URI 失败时不会打开空的分享面板',async(_,run)=>{
    write.mockRejectedValueOnce(new Error('no space'));await expect(run()).rejects.toThrow('no space')
    expect(getUri).not.toHaveBeenCalled();expect(share).not.toHaveBeenCalled()
    getUri.mockRejectedValueOnce(new Error('invalid URI'));await expect(run()).rejects.toThrow('invalid URI')
    expect(share).not.toHaveBeenCalled()
  })
  it('第二张失败时不分享半批，系统错误也不会被伪装成取消', async()=>{
    write.mockResolvedValueOnce({uri:'unused'}).mockRejectedValueOnce(new Error('partial write'))
    await expect(shareSheets(sheets)).rejects.toThrow('partial write');expect(share).not.toHaveBeenCalled()
    share.mockRejectedValueOnce(new Error('no activity available'));await expect(exportSheet(sheets[0])).rejects.toThrow('no activity available')
  })
})
describe('Web/PWA 导出',()=>{
  it('单图和 JSON 保持浏览器下载，JSON Blob 内容正确，不调用原生插件',async()=>{
    native.mockReturnValue(false);vi.useFakeTimers()
    const clicked: [string,string][] = []
    vi.stubGlobal('document',{body:{appendChild:vi.fn()},createElement:()=>({
      href:'',download:'',click(this:{href:string;download:string}){clicked.push([this.href,this.download])},remove:vi.fn()
    })})
    const create=vi.spyOn(URL,'createObjectURL').mockReturnValue('blob:backup'),revoke=vi.spyOn(URL,'revokeObjectURL')
    await expect(exportSheet(sheets[0])).resolves.toMatch(/下载/);await expect(jsonDownload(bank,filename)).resolves.toMatch(/下载/)
    expect(clicked).toEqual([[sheets[0].url,sheets[0].file.name],['blob:backup',filename]])
    expect(JSON.parse(await (create.mock.calls[0][0] as Blob).text())).toEqual(bank)
    await vi.advanceTimersByTimeAsync(60_000);expect(revoke).toHaveBeenCalledWith('blob:backup')
    expect(write).not.toHaveBeenCalled();expect(getUri).not.toHaveBeenCalled();expect(share).not.toHaveBeenCalled()
  })
})
