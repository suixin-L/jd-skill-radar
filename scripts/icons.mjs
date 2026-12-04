import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'

const publicDir = new URL('../public/', import.meta.url)
mkdirSync(publicDir, { recursive: true })

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = (n & 1) ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n >>> 0
})

function chunk(name, data) {
  const type = Buffer.from(name, 'ascii')
  const header = Buffer.alloc(8)
  header.writeUInt32BE(data.length)
  type.copy(header, 4)
  let crc = 0xffffffff
  for (const byte of Buffer.concat([type, data])) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8)
  const tail = Buffer.alloc(4)
  tail.writeUInt32BE((crc ^ 0xffffffff) >>> 0)
  return Buffer.concat([header, data, tail])
}

const colors = {
  blue: [37, 91, 223], sweep: [54, 121, 231], pale: [151, 209, 255],
  white: [250, 253, 255], dot: [110, 240, 213]
}

// All significant geometry lies within the central 80%-diameter maskable safe zone.
function sample(x, y) {
  const dx = x - 64, dy = y - 64
  const r = Math.sqrt(dx * dx + dy * dy)
  let c = colors.blue
  if (r <= 40 && dx >= 0 && dy <= 0 && dy >= -dx) c = colors.sweep
  if (Math.abs(r - 39) <= 2.6) c = colors.white
  if (Math.abs(r - 24) <= 1.8) c = colors.pale
  if (Math.abs(r - 11) <= 1.4) c = colors.pale
  const projection = (dx - dy) / 2
  if (projection >= 0 && projection <= 28 && Math.abs(dx + dy) <= 3.3) c = colors.white
  if ((x - 91.8) ** 2 + (y - 36.2) ** 2 <= 4.2 ** 2) c = colors.white
  if ((x - 43) ** 2 + (y - 75.5) ** 2 <= 4.5 ** 2) c = colors.blue
  if ((x - 43) ** 2 + (y - 75.5) ** 2 <= 3.2 ** 2) c = colors.dot
  if (r < 4.2) c = colors.white
  return c
}

function render(size, layer = 'full') {
  const alpha = layer !== 'full', channels = alpha ? 4 : 3
  const pixels = Buffer.alloc(size * (size * channels + 1))
  const samples = 4, step = 128 / size
  for (let y = 0; y < size; y++) {
    let offset = y * (channels * size + 1) + 1
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, covered = 0
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const px = (x + (sx + 0.5) / samples) * step, py = (y + (sy + 0.5) / samples) * step
          if (layer === 'round' && (px - 64) ** 2 + (py - 64) ** 2 > 64 ** 2) continue
          const color = layer === 'foreground' ? sample(64 + (px - 64) / .83, 64 + (py - 64) / .83) : sample(px, py)
          if (layer === 'foreground' && color === colors.blue) continue
          r += color[0]; g += color[1]; b += color[2]; covered++
        }
      }
      pixels[offset++] = Math.round(r / (covered || 1))
      pixels[offset++] = Math.round(g / (covered || 1))
      pixels[offset++] = Math.round(b / (covered || 1))
      if (alpha) pixels[offset++] = Math.round(255 * covered / (samples * samples))
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = alpha ? 6 : 2
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(pixels, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

for (const size of [192, 512]) {
  const target = new URL(`icon-${size}.png`, publicDir)
  writeFileSync(target, render(size))
  console.log(`${fileURLToPath(target)} (${size} x ${size})`)
}

const res = new URL('../android/app/src/main/res/', import.meta.url)
if (existsSync(res)) {
  for (const [density, scale] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
    const dir = new URL(`mipmap-${density}/`, res)
    mkdirSync(dir, {recursive: true})
    for (const [name, dp, layer] of [['ic_launcher', 48, 'full'], ['ic_launcher_round', 48, 'round'], ['ic_launcher_foreground', 108, 'foreground']]) {
      writeFileSync(new URL(`${name}.png`, dir), render(dp * scale, layer))
    }
  }
  // The template also ships density/orientation-specific Capacitor splash bitmaps.
  const mark = render(256, 'foreground')
  for (const dir of readdirSync(res).filter(name => name.startsWith('drawable'))) {
    const path = new URL(`${dir}/splash.png`, res)
    if (existsSync(path)) writeFileSync(path, mark)
  }
  console.log('Android launcher: 5 densities, round and adaptive variants; splash updated.')
}
