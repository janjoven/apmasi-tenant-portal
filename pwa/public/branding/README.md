# Branding assets (generated — do not edit by hand)

`icon-192.png`, `icon-512.png`, `icon-maskable.png`, and `apple-touch-icon.png` are generated from
the source artwork at `pwa/branding-src/logo.png` by `pwa/scripts/generate-icons.mjs`.

To change the brand mark: replace `branding-src/logo.png`, then run `node scripts/generate-icons.mjs`
from the `pwa/` directory.

Notes:
- The source artwork deliberately lives **outside** `public/` so it is never shipped or precached —
  only the generated icons are served. The UI (`AppShell.tsx`, `Login.tsx`) displays
  `icon-192.png`, which is already precached as a PWA manifest icon and costs no extra download.
- `icon-maskable.png` composites the mark at ~60% scale onto a canvas matching the artwork's own
  off-white background, so it survives OS icon-mask cropping (circle/squircle/rounded-square)
  without showing a visible square edge.
- `apple-touch-icon.png` uses the same opaque-canvas treatment at Apple's 180x180 size (iOS ignores
  alpha and paints transparent pixels black), with the mark filling ~80% of the frame since iOS
  rounds the corners itself rather than cropping via an OS mask. It's linked directly in
  `index.html` — iOS Safari doesn't read icons from the web manifest.
- There is no lockup (icon+wordmark) image — the "APMASI TENANT PORTAL" wordmark is live text
  styled in `AppShell.tsx`/`Login.tsx`.
