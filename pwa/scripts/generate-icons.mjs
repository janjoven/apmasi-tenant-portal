import sharp from 'sharp'

// Source artwork lives outside public/ so it is never shipped or precached —
// only the generated icons below are served.
const SRC = 'branding-src/logo.png'
const OUT_DIR = 'public/branding'

// Palette-quantized PNG keeps install icons small; the mark is flat-ish artwork
// so 256 colors is visually lossless here.
const PNG_OPTS = { compressionLevel: 9, palette: true, quality: 90, effort: 10 }

async function main() {
  // Standard icons: straight resize, no padding — used as-is by browsers/OS.
  await sharp(SRC).resize(192, 192, { fit: 'cover' }).png(PNG_OPTS).toFile(`${OUT_DIR}/icon-192.png`)
  await sharp(SRC).resize(512, 512, { fit: 'cover' }).png(PNG_OPTS).toFile(`${OUT_DIR}/icon-512.png`)

  // Maskable icon: composite onto a full-bleed canvas with the mark scaled to ~60%
  // so nothing important sits in the ~20% margin the OS mask (circle/squircle/
  // rounded-square) can crop away. The canvas matches logo.png's own opaque
  // off-white background — the source has no alpha, so a contrasting canvas colour
  // would show the artwork as a visible square floating on it.
  const canvasSize = 512
  const markSize = Math.round(canvasSize * 0.6)
  const mark = await sharp(SRC).resize(markSize, markSize, { fit: 'cover' }).png().toBuffer()

  await sharp({
    create: {
      width: canvasSize,
      height: canvasSize,
      channels: 4,
      background: { r: 0xe8, g: 0xe8, b: 0xe7, alpha: 1 },
    },
  })
    .composite([{ input: mark, gravity: 'center' }])
    .png(PNG_OPTS)
    .toFile(`${OUT_DIR}/icon-maskable.png`)

  // Apple touch icon: iOS applies its own corner rounding and never respects alpha
  // (transparent areas render solid black), so this needs the same opaque-canvas
  // treatment as the maskable icon, just at Apple's 180x180 size and with the mark
  // filling more of the frame since iOS doesn't crop as aggressively as Android's masks.
  const appleSize = 180
  const appleMarkSize = Math.round(appleSize * 0.8)
  const appleMark = await sharp(SRC).resize(appleMarkSize, appleMarkSize, { fit: 'cover' }).png().toBuffer()

  await sharp({
    create: {
      width: appleSize,
      height: appleSize,
      channels: 4,
      background: { r: 0xe8, g: 0xe8, b: 0xe7, alpha: 1 },
    },
  })
    .composite([{ input: appleMark, gravity: 'center' }])
    .png(PNG_OPTS)
    .toFile(`${OUT_DIR}/apple-touch-icon.png`)

  console.log('Generated icon-192.png, icon-512.png, icon-maskable.png, apple-touch-icon.png')
}

main()
