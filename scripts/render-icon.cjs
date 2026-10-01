// Renders build/icon.svg to build/icon.png (1024×1024, transparent) using Electron.
// Run: npm run icon   (electron-builder turns icon.png into the Windows .ico)
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')

const SIZE = 1024
const root = path.join(__dirname, '..')
const svg = fs.readFileSync(path.join(root, 'build/icon.svg'), 'utf8')
const html = `<html><body style="margin:0;background:transparent">
<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="${SIZE}" height="${SIZE}">
</body></html>`

app.disableHardwareAcceleration()
app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: SIZE,
    height: SIZE,
    show: false,
    transparent: true,
    frame: false,
    useContentSize: true,
    enableLargerThanScreen: true,
    webPreferences: { offscreen: true }
  })
  win.setContentSize(SIZE, SIZE)
  win.webContents.once('did-finish-load', async () => {
    // Give the SVG a moment to decode and paint
    await new Promise((r) => setTimeout(r, 600))
    const image = await win.webContents.capturePage({ x: 0, y: 0, width: SIZE, height: SIZE })
    fs.writeFileSync(path.join(root, 'build/icon.png'), image.toPNG())
    console.log('Wrote build/icon.png', image.getSize())
    app.exit(0)
  })
  win.loadURL('data:text/html;base64,' + Buffer.from(html).toString('base64'))
})
