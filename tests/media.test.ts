import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeSheets, shareSheets, type Sheet } from '../src/core/media'

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('编号拼图的实际画布', () => {
  it.each([
    { count:1, batch:4, widths:[1004] },
    { count:3, batch:2, widths:[1996,1004] },
    { count:3, batch:4, widths:[1996] },
    { count:5, batch:4, widths:[1996,1004] },
    { count:4, batch:2, widths:[1996,1996] }
  ])('$count 张 / 每批 $batch：仅独图批次用一列', async ({count,batch,widths}) => {
    const actual:number[]=[], labels:string[]=[]
    vi.stubGlobal('Image',class { naturalWidth=100; naturalHeight=100; async decode() {} removeAttribute() {} })
    const ctx={scale:vi.fn(),fillRect:vi.fn(),drawImage:vi.fn(),fillText:(label:string)=>labels.push(label)}
    vi.stubGlobal('document',{createElement:()=>({
      width:0,height:0,getContext:()=>ctx,
      toBlob(this:{width:number},cb:(blob:Blob)=>void){actual.push(this.width);cb(new Blob([],{type:'image/jpeg'}))}
    })})
    const shots=Array.from({length:count},(_,i)=>({id:String(i),url:`blob:shot${i}`,name:`${i}.png`}))
    const result=await makeSheets(shots,batch,0,0,()=>{})
    try {
      expect(actual).toEqual(widths)
      expect(labels).toEqual(shots.map((_,i)=>`JD #${i+1}`))
      expect(result.at(-1)?.to).toBe(count)
    } finally { result.forEach(s=>URL.revokeObjectURL(s.url)) }
  })
})

describe('分享与下载',()=>{
  const sheets:Sheet[]=Array.from({length:3},(_,i)=>({from:i+1,to:i+1,url:`blob:${i}`,file:new File([],`JD-${i+1}.jpg`,{type:'image/jpeg'})}))
  it('降级立即下载第一张，后续每隔 180ms，保持原顺序',async()=>{
    vi.useFakeTimers()
    const clicks:string[]=[]
    vi.stubGlobal('navigator',{})
    vi.stubGlobal('document',{body:{appendChild:vi.fn()},createElement:()=>({
      download:'',click(this:{download:string}){clicks.push(this.download)},remove:vi.fn()
    })})
    const result=shareSheets(sheets)
    expect(clicks).toEqual(['JD-1.jpg'])
    await vi.advanceTimersByTimeAsync(179);expect(clicks).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1);expect(clicks).toEqual(['JD-1.jpg','JD-2.jpg'])
    await vi.advanceTimersByTimeAsync(180);expect(clicks).toEqual(['JD-1.jpg','JD-2.jpg','JD-3.jpg'])
    await expect(result).resolves.toMatch(/下载/)
  })
  it('原生分享成功或用户取消时均不会再触发下载',async()=>{
    const share=vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new DOMException('取消','AbortError'))
    vi.stubGlobal('navigator',{canShare:()=>true,share})
    await expect(shareSheets(sheets)).resolves.toBe('已分享拼图。')
    expect(share.mock.calls[0][0].files).toEqual(sheets.map(s=>s.file))
    await expect(shareSheets(sheets)).resolves.toBe('已取消分享。')
  })
})
