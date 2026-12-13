// Renders ad.html to a video you can post as a WhatsApp status.
//   node marketing/whatsapp-status/render.mjs            -> whatsapp-status.mp4 (or .webm if MP4 isn't supported)
//   node marketing/whatsapp-status/render.mjs --stills   -> a few PNG frames to check the design
import { chromium } from 'playwright'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const url = `${pathToFileURL(join(here, 'ad.html')).href}?still`
const stills = process.argv.includes('--stills')

// Uses the Microsoft Edge or Google Chrome installed on this computer
const channel = process.argv.includes('--chrome') ? 'chrome' : 'msedge'
const browser = await chromium.launch({ channel, headless: true })
const page = await browser.newPage({ viewport: { width: 540, height: 960 } })
await page.goto(url)
await page.waitForFunction(() => typeof window.draw === 'function')

if (stills) {
  const out = join(here, 'stills')
  mkdirSync(out, { recursive: true })
  for (const t of [0.5, 1.6, 2.6, 4.2, 5.4, 7.2, 8.4, 10.2, 11.2]) {
    await page.evaluate((time) => window.draw(time), t)
    await page.locator('#c').screenshot({ path: join(out, `t${String(t).replace('.', '_')}.png`) })
  }
  console.log('Stills written to', out)
  await browser.close()
  process.exit(0)
}

// Records the canvas in real time (about 12 seconds)
const result = await page.evaluate(async () => {
  const canvas = document.getElementById('c')
  const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
  const type = types.find((candidate) => MediaRecorder.isTypeSupported(candidate))
  if (!type) throw new Error('This browser cannot record video')
  const stream = canvas.captureStream(30)
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 })
  const chunks = []
  recorder.ondataavailable = (event) => event.data.size > 0 && chunks.push(event.data)
  const stopped = new Promise((resolve) => (recorder.onstop = resolve))
  recorder.start(250)
  const start = performance.now()
  await new Promise((resolve) => {
    const step = (now) => {
      const t = (now - start) / 1000
      window.draw(t)
      if (t < window.DURATION) requestAnimationFrame(step)
      else resolve()
    }
    requestAnimationFrame(step)
  })
  recorder.stop()
  await stopped
  const blob = new Blob(chunks, { type: type.split(';')[0] })
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return { type, base64: btoa(binary) }
})

const extension = result.type.startsWith('video/mp4') ? 'mp4' : 'webm'
const file = join(here, `whatsapp-status.${extension}`)
writeFileSync(file, Buffer.from(result.base64, 'base64'))
console.log(`Saved ${file} (${result.type})`)
await browser.close()
