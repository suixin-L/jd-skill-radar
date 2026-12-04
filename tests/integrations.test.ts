import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const m=vi.hoisted(()=>({native:vi.fn(),post:vi.fn(),write:vi.fn(),uri:vi.fn(),share:vi.fn(),list:vi.fn(),ack:vi.fn(),listen:vi.fn()}))
vi.mock('@capacitor/core',()=>({Capacitor:{isNativePlatform:m.native,convertFileSrc:(s:string)=>s},CapacitorHttp:{post:m.post},registerPlugin:()=>({list:m.list,ack:m.ack,addListener:m.listen})}))
vi.mock('@capacitor/filesystem',()=>({Directory:{Cache:'CACHE'},Encoding:{UTF8:'utf8'},Filesystem:{writeFile:m.write,getUri:m.uri}}))
vi.mock('@capacitor/share',()=>({Share:{share:m.share}}))
import { dimensions, jsonDownload, sharePhoto } from '../src/core/media'
import { receiveShares } from '../src/core/incoming'
import { blankVision, endpoint, recognize, responseCards, zhipu } from '../src/core/vision'
const blob=new Blob(['screenshot'],{type:'image/jpeg'})
const body={choices:[{message:{content:'岗位：前端\n薪资：25K\n干嘛的：搭页面。\n要学：TS'}}]}
const config={...zhipu,token:'local-test-key'}
beforeEach(()=>{vi.resetAllMocks();m.native.mockReturnValue(true);m.uri.mockResolvedValue({uri:'file:///cache/item'});m.share.mockResolvedValue({})})
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers()})
describe('截图及文字导出',()=>{
  it.each([[3000,2000,[1280,853]],[720,3000,[307,1280]],[120,80,[120,80]]] as const)('bounds JPEG %s x %s',(w,h,want)=>expect(dimensions(w,h)).toEqual(want))
  it('writes UTF8 backup to cache and shares the filesystem URI',async()=>{
    await jsonDownload({岗位:'本地'},'备份.json')
    expect(m.write).toHaveBeenCalledWith(expect.objectContaining({directory:'CACHE',encoding:'utf8',data:JSON.stringify({岗位:'本地'},null,2)}))
    expect(m.uri).toHaveBeenCalledWith({directory:'CACHE',path:m.write.mock.calls[0][0].path})
    expect(m.share).toHaveBeenCalledWith({files:['file:///cache/item'],title:'备份.json',dialogTitle:'保存或发送整库 JSON 备份'})
  })
  it('shares the screenshot itself as a real JPEG attachment',async()=>{
    await sharePhoto(blob);expect(m.write.mock.calls[0][0].data).toBe(btoa('screenshot'));expect(m.write.mock.calls[0][0]).not.toHaveProperty('encoding')
    expect(m.share.mock.calls[0][0].files).toEqual(['file:///cache/item'])
  })
  it('treats system cancellation as normal',async()=>{m.share.mockRejectedValue(Error('Share canceled'));expect(await sharePhoto(blob)).toMatch(/取消/)})
  it('does not share after a failed write',async()=>{m.write.mockRejectedValue(Error('full'));await expect(jsonDownload({},'b.json')).rejects.toThrow('full');expect(m.share).not.toHaveBeenCalled()})
  it('surfaces an actual share failure',async()=>{m.share.mockRejectedValue(Error('unavailable'));await expect(sharePhoto(blob)).rejects.toThrow('unavailable')})
  it('web downloads a Blob, without touching native storage',async()=>{
    m.native.mockReturnValue(false);vi.useFakeTimers()
    const anchor={click:vi.fn(),remove:vi.fn(),href:'',download:''};vi.stubGlobal('document',{createElement:()=>anchor,body:{append:vi.fn()}})
    await jsonDownload({},'b.json');expect(anchor.click).toHaveBeenCalledOnce();expect(anchor.download).toBe('b.json');expect(m.write).not.toHaveBeenCalled();vi.runAllTimers()
  })
})
describe('可选模型直连',()=>{
  it.each(['http://example.test','https://name:pass@example.test/v1','https://example.test/v1?token=x','file:///test','not a URL'])('rejects unsafe service address %s',s=>expect(()=>endpoint(s)).toThrow())
  it('accepts base URLs and already complete endpoints',()=>expect(endpoint('https://example.test/v1/')).toBe(endpoint('https://example.test/v1/chat/completions')))
  it('understands text parts or ordinary strings',()=>{expect(responseCards(body)[0].skills).toEqual(['TypeScript']);expect(responseCards({choices:[{message:{content:[{type:'text',text:body.choices[0].message.content}]}}]})).toEqual(responseCards(body))})
  it.each([{},null,{choices:[]},{choices:[{message:{content:'不是岗位'}}]}])('rejects unusable model replies',v=>expect(()=>responseCards(v)).toThrow())
  it('never makes an HTTP call with incomplete configuration',async()=>{const f=vi.fn();vi.stubGlobal('fetch',f);await expect(recognize(blankVision(),blob,new AbortController().signal)).rejects.toThrow();expect(m.post).not.toHaveBeenCalled();expect(f).not.toHaveBeenCalled()})
  it('native sends directly to the configured HTTPS origin with compressed image bytes and no redirects',async()=>{
    m.post.mockResolvedValue({status:200,data:body});expect((await recognize(config,blob,new AbortController().signal))[0].title).toBe('前端')
    const req=m.post.mock.calls[0][0];expect(req.url).toBe(endpoint(config.base));expect(req.headers.Authorization).toBe('Bearer local-test-key');expect(req.disableRedirects).toBe(true)
    expect(req.data.messages[0].content[1].image_url.url.split(',')).toEqual(['data:'+'image/jpeg;base64',btoa('screenshot')])
  })
  it('web uses fetch without cookies, redirects or proxy',async()=>{m.native.mockReturnValue(false);const f=vi.fn().mockResolvedValue(Response.json(body));vi.stubGlobal('fetch',f)
    await recognize(config,blob,new AbortController().signal);expect(f).toHaveBeenCalledWith(endpoint(config.base),expect.objectContaining({credentials:'omit',redirect:'error',method:'POST'}));expect(m.post).not.toHaveBeenCalled()})
  it('reports auth failures without echoing a key or server body',async()=>{m.post.mockResolvedValue({status:401,data:'sensitive'});await expect(recognize(config,blob,new AbortController().signal)).rejects.toThrow(/拒绝授权/)})
  it('does not dispatch an already cancelled request',async()=>{const c=new AbortController();c.abort();await expect(recognize(config,blob,c.signal)).rejects.toMatchObject({name:'AbortError'});expect(m.post).not.toHaveBeenCalled()})
})
describe('安卓收件箱交接',()=>{
  const item={id:'image-a',uri:'https://localhost/local-image'}
  it('drains cold and warm shares, acknowledges only after durable saving',async()=>{
    const remove=vi.fn(), saved=new Set<string>(), sequence:string[]=[]
    m.listen.mockResolvedValue({remove});m.list.mockResolvedValue({items:[item]});m.ack.mockImplementation(async()=>{sequence.push('ack')})
    vi.stubGlobal('fetch',vi.fn().mockImplementation(()=>Promise.resolve(new Response(blob))))
    const stop=receiveShares(id=>saved.has(id),async(id)=>{sequence.push('save');saved.add(id)},vi.fn())
    await vi.waitFor(()=>expect(sequence).toEqual(['save','ack']))
    m.list.mockResolvedValue({items:[item,{...item,id:'image-b'}]});m.listen.mock.calls[0][1]({})
    await vi.waitFor(()=>expect(sequence).toEqual(['save','ack','ack','save','ack']))
    stop();await vi.waitFor(()=>expect(remove).toHaveBeenCalled())
  })
  it('does not remove the native original if storage is full',async()=>{
    m.listen.mockResolvedValue({remove:vi.fn()});m.list.mockResolvedValue({items:[item]});vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(blob)))
    const warn=vi.fn(), stop=receiveShares(()=>false,async()=>{throw Error('full')},warn)
    await vi.waitFor(()=>expect(warn).toHaveBeenCalled());expect(m.ack).not.toHaveBeenCalled();stop()
  })
})
