const { chromium } = require('playwright-core')
const path = require('path')
const OUT = 'C:/Users/dev/AppData/Local/Temp/iosicons'
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' })
  const errors = []
  try {
    // 1) composite SVG rendered by Chrome, transparent background, 8x
    const p = await b.newPage({ viewport: { width: 263, height: 45 }, deviceScaleFactor: 8 })
    p.on('pageerror', (e) => errors.push('svg:' + e))
    await p.goto('http://127.0.0.1:8765/assets/ios-status/statusbar-right.svg')
    await p.waitForTimeout(300)
    await p.screenshot({ path: path.join(OUT, 'chrome-composite.png'), omitBackground: true })
    await p.close()

    // 2) preview page
    const q = await b.newPage({ viewport: { width: 1280, height: 1400 }, deviceScaleFactor: 2 })
    q.on('pageerror', (e) => errors.push('preview:' + e))
    q.on('console', (m) => { if (m.type() === 'error') errors.push('console:' + m.text()) })
    await q.goto('http://127.0.0.1:8765/assets/ios-status/preview.html')
    await q.waitForTimeout(900)
    await q.screenshot({ path: path.join(OUT, 'preview-full.png'), fullPage: true })

    // 3) canvas module: font-digit variant for comparison
    await q.selectOption('#digits', 'font')
    await q.waitForTimeout(200)
    const cv = await q.$('#cv')
    await cv.screenshot({ path: path.join(OUT, 'canvas-font.png') })
    await q.selectOption('#digits', 'auto')
    await q.waitForTimeout(200)
    await cv.screenshot({ path: path.join(OUT, 'canvas-auto.png') })
    await q.close()
  } finally { await b.close() }
  console.log(JSON.stringify({ errors }))
})()
