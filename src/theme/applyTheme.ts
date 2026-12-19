export { applyTheme_SSR }
export { toggleTheme }
export { initThemeListener }

import { getGlobalObject } from '../utils/client.js'

// Stored in localStorage `docpress:theme`; absent => follow the OS
type ThemePreference = 'light' | 'dark' | 'system'

const themeState = getGlobalObject<{
  preferenceInMemory?: ThemePreference
  controller?: AbortController
}>('applyTheme.ts', {})

// Inlined in <head> (`applyTheme_SSR`), so that the page is painted with the right appearance: no flash of the wrong theme.
// - WARNING: We cannot use TypeScript here because we serialize the function.
// - The toggle's icon is picked by CSS from the `dark` class, so the server-rendered HTML doesn't depend on the theme (no hydration mismatch).
const applyTheme_SSR = `applyTheme();${applyTheme.toString()}`
// `preferenceInMemory`: the user's pick when it couldn't be persisted (e.g. storage disabled or full)
function applyTheme(preferenceInMemory?: ThemePreference) {
  let preference: string
  try {
    preference = preferenceInMemory ?? localStorage.getItem('docpress:theme') ?? 'system'
  } catch (err) {
    if (!(err instanceof DOMException)) throw err
    preference = preferenceInMemory ?? 'system'
  }
  const isDark =
    preference === 'dark' || (preference !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', isDark)
}

// Switches to the other appearance; switching back to the OS's appearance follows the OS again
function toggleTheme() {
  const isDark = !document.documentElement.classList.contains('dark')
  const isDarkOs = window.matchMedia('(prefers-color-scheme: dark)').matches
  setThemePreference(isDark === isDarkOs ? 'system' : isDark ? 'dark' : 'light')
}

function setThemePreference(preference: ThemePreference) {
  themeState.preferenceInMemory = preference
  try {
    if (preference === 'system') localStorage.removeItem('docpress:theme')
    else localStorage.setItem('docpress:theme', preference)
    themeState.preferenceInMemory = undefined
  } catch (err) {
    if (!(err instanceof DOMException)) throw err
  }
  switchTheme()
}

// A crossfade of the whole page: every color changes together (no element lags behind with its own hover
// transition), smoothly. Instant with reduced motion, or without View Transitions support.
function switchTheme() {
  const { classList } = document.documentElement
  classList.add('dp-theme-switching')
  const done = () => requestAnimationFrame(() => requestAnimationFrame(() => classList.remove('dp-theme-switching')))
  const apply = () => applyTheme(themeState.preferenceInMemory)
  const isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (typeof document.startViewTransition !== 'function' || isReducedMotion) {
    apply()
    done()
    return
  }
  void document.startViewTransition(apply).finished.finally(done)
}

function initThemeListener(): () => void {
  if (themeState.controller) return () => themeState.controller?.abort()
  const controller = new AbortController()
  themeState.controller = controller
  const { signal } = controller
  // Follow the OS while the preference is `system`
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', switchTheme, { signal })
  // Keep other tabs in sync (`key === null` => the storage was cleared)
  window.addEventListener(
    'storage',
    (ev) => {
      if (ev.key === 'docpress:theme' || ev.key === null) switchTheme()
    },
    { signal },
  )
  return () => {
    controller.abort()
    themeState.controller = undefined
  }
}
