// Renders ad.html to a looping animated GIF (no extra packages needed).
//   node marketing/whatsapp-status/render-gif.mjs
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const OUT_W = 360
const OUT_H = 640
const DELAY_CS = 8 // hundredths of a second per frame: 12.5 frames a second
const FPS = 100 / DELAY_CS

const here = dirname(fileURLToPath(import.meta.url))
const url = `${pathToFileURL(join(here, 'ad.html')).href}?still`
const browser = await chromium.launch({ channel: process.argv.includes('--chrome') ? 'chrome' : 'msedge', headless: true })
const page = await browser.newPage({ viewport: { width: 540, height: 960 } })
await page.goto(url)
await page.waitForFunction(() => typeof window.draw === 'function')
const duration = await page.evaluate(() => window.DURATION)
const count = Math.round(duration * FPS)

// Pixels of the frame at time t, scaled down, as RGBA bytes
async function grab(t) {
  const base64 = await page.evaluate(
    ([time, w, h]) => {
      window.draw(time, { loop: true })
      const small = document.createElement('canvas')
      small.width = w
      small.height = h
      const sctx = small.getContext('2d')
      sctx.imageSmoothingQuality = 'high'
      sctx.drawImage(document.getElementById('c'), 0, 0, w, h)
      const data = sctx.getImageData(0, 0, w, h).data
      let binary = ''
      for (let i = 0; i < data.length; i += 0x8000) binary += String.fromCharCode(...data.subarray(i, i + 0x8000))
      return btoa(binary)
    },
    [t, OUT_W, OUT_H],
  )
  return Buffer.from(base64, 'base64')
}

const frames = []
for (let i = 0; i < count; i += 1) frames.push(await grab(i / FPS))
await browser.close()

// ---- One palette for the whole GIF: the 255 most common colours, plus white ----
const key12 = (r, g, b) => ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
const buckets = new Map()
for (let f = 0; f < frames.length; f += 4) {
  const px = frames[f]
  for (let p = 0; p < px.length; p += 8) {
    const k = key12(px[p], px[p + 1], px[p + 2])
    const b = buckets.get(k) ?? [0, 0, 0, 0]
    b[0] += 1; b[1] += px[p]; b[2] += px[p + 1]; b[3] += px[p + 2]
    buckets.set(k, b)
  }
}
const top = [...buckets.values()].sort((a, b) => b[0] - a[0]).slice(0, 255)
const palette = top.map(([n, r, g, b]) => [Math.round(r / n), Math.round(g / n), Math.round(b / n)])
palette.push([255, 255, 255])
while (palette.length < 256) palette.push([0, 0, 0])

const cache = new Map()
function nearest(r, g, b) {
  const k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
  const hit = cache.get(k)
  if (hit !== undefined) return hit
  let best = 0
  let bestDistance = Infinity
  for (let i = 0; i < 256; i += 1) {
    const [pr, pg, pb] = palette[i]
    const d = (pr - r) ** 2 + (pg - g) ** 2 + (pb - b) ** 2
    if (d < bestDistance) { bestDistance = d; best = i }
  }
  cache.set(k, best)
  return best
}

// ---- GIF writing ----
function lzw(indices) {
  const MIN = 8
  const CLEAR = 1 << MIN
  const EOI = CLEAR + 1
  const bytes = []
  let acc = 0
  let nbits = 0
  let size = MIN + 1
  let next = EOI + 1
  let dict = new Map()
  const emit = (code) => {
    acc |= code << nbits
    nbits += size
    while (nbits >= 8) { bytes.push(acc & 255); acc >>>= 8; nbits -= 8 }
  }
  emit(CLEAR)
  let prefix = indices[0]
  for (let i = 1; i < indices.length; i += 1) {
    const k = indices[i]
    const key = prefix * 256 + k
    const found = dict.get(key)
    if (found !== undefined) { prefix = found; continue }
    emit(prefix)
    if (next === 4096) {
      emit(CLEAR)
      dict = new Map()
      next = EOI + 1
      size = MIN + 1
    } else {
      if (next >= 1 << size) size += 1
      dict.set(key, next)
      next += 1
    }
    prefix = k
  }
  emit(prefix)
  emit(EOI)
  if (nbits > 0) bytes.push(acc & 255)
  return bytes
}

const out = []
const u16 = (n) => out.push(n & 255, (n >> 8) & 255)
out.push(...Buffer.from('GIF89a'))
u16(OUT_W); u16(OUT_H)
out.push(0xf7, 0, 0)
for (const [r, g, b] of palette) out.push(r, g, b)
// Loop forever
out.push(0x21, 0xff, 0x0b, ...Buffer.from('NETSCAPE2.0'), 0x03, 0x01, 0x00, 0x00, 0x00)

for (const px of frames) {
  const indices = new Uint8Array(OUT_W * OUT_H)
  for (let i = 0, p = 0; i < indices.length; i += 1, p += 4) indices[i] = nearest(px[p], px[p + 1], px[p + 2])
  out.push(0x21, 0xf9, 0x04, 0x00)
  u16(DELAY_CS)
  out.push(0x00, 0x00)
  out.push(0x2c); u16(0); u16(0); u16(OUT_W); u16(OUT_H); out.push(0x00)
  out.push(8)
  const data = lzw(indices)
  for (let i = 0; i < data.length; i += 255) {
    const chunk = data.slice(i, i + 255)
    out.push(chunk.length, ...chunk)
  }
  out.push(0)
}
out.push(0x3b)

const file = join(here, 'whatsapp-status.gif')
writeFileSync(file, Buffer.from(out))
console.log(`Saved ${file}: ${frames.length} frames, ${(out.length / 1048576).toFixed(1)} MB`)
