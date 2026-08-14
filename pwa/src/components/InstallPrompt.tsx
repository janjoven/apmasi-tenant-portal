import { useEffect, useState } from 'react'
import { Download, Share, X } from 'lucide-react'

// Not in lib.dom.d.ts — this event is Chromium-only (Android Chrome, desktop
// Chrome/Edge). Safari and Firefox never fire it.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'appmasi-install-dismissed-at'
const DISMISS_DAYS = 14

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function isIos() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent)
}

function recentlyDismissed() {
  const raw = localStorage.getItem(DISMISS_KEY)
  const dismissedAt = raw ? Number(raw) : NaN
  return !Number.isNaN(dismissedAt) && Date.now() - dismissedAt < DISMISS_DAYS * 24 * 60 * 60 * 1000
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  // Safari never fires beforeinstallprompt, so iOS gets a static "how to" hint instead
  // of a real install action — there is no API that triggers Add to Home Screen for us.
  const [showIosHint, setShowIosHint] = useState(false)
  const [dismissed, setDismissed] = useState(true)

  useEffect(() => {
    if (isStandalone() || recentlyDismissed()) return
    setDismissed(false)

    if (isIos()) {
      setShowIosHint(true)
      return
    }

    function onBeforeInstallPrompt(e: Event) {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
  }, [])

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
    setDismissed(true)
  }

  async function install() {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    await deferredPrompt.userChoice
    setDeferredPrompt(null)
    dismiss()
  }

  if (dismissed || (!deferredPrompt && !showIosHint)) return null

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 flex justify-center sm:inset-x-auto sm:right-4 sm:bottom-4 sm:justify-end">
      <div className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-lg">
        <span className="shrink-0 rounded-lg bg-brand-orange/10 p-2 text-brand-orange">
          <Download className="h-5 w-5" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-900">Install APPMASI</p>
          {deferredPrompt ? (
            <>
              <p className="mt-0.5 text-xs text-gray-500">Add it to your home screen for quick, full-screen access.</p>
              <button
                onClick={install}
                className="mt-2 rounded-lg bg-brand-orange px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-orange-dark"
              >
                Install
              </button>
            </>
          ) : (
            <p className="mt-0.5 text-xs text-gray-500">
              Tap <Share className="inline h-3.5 w-3.5 -translate-y-px" strokeWidth={2} /> in Safari, then{' '}
              <span className="font-medium text-gray-700">Add to Home Screen</span>.
            </p>
          )}
        </div>
        <button onClick={dismiss} aria-label="Dismiss" className="shrink-0 rounded p-0.5 text-gray-400 hover:bg-gray-100">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
