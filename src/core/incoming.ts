import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
type Item = { id: string; uri: string }
interface Receiver {
  list(): Promise<{items: Item[]}>
  ack(v: {id: string}): Promise<void>
  addListener(name:'incoming', cb:(event:{error?:string}) => void): Promise<PluginListenerHandle>
}
const receiver = registerPlugin<Receiver>('NotebookInbox')
// Listen first, then inspect the durable inbox: covers both cold launch and a warm ACTION_SEND.
export function receiveShares(has: (id:string) => boolean, save: (id:string, blob:Blob) => Promise<void>, warn:(s:string)=>void) {
  let live=true, working=false, again=false
  const drain = async () => {
    if (working) { again=true; return }
    working=true
    try {
      do {
        again=false
        for (const item of (await receiver.list()).items) {
          if (!live) return
          if (!has(item.id)) {
            try {
              const r=await fetch(Capacitor.convertFileSrc(item.uri))
              if (!r.ok) throw Error('无法读取分享图片。')
              await save(item.id, await r.blob())
            } catch { warn('分享截图尚未存好，请检查空间后重新打开；原件未删除。'); continue }
          }
          await receiver.ack({id:item.id})
        }
      } while (live && again)
    } catch { if (live) warn('暂时无法读取安卓分享收件箱。') }
    finally { working=false }
  }
  const handle=receiver.addListener('incoming', e => { if(e.error) warn(e.error); void drain() })
  void handle.then(() => { if(live) void drain() }).catch(() => { if(live) warn('无法连接安卓分享入口。') })
  return () => { live=false; void handle.then(h => h.remove()).catch(() => {}) }
}
