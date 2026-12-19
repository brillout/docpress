export { onRenderClient }

import React, { useEffect } from 'react'
import type { PageContextClient } from 'vike/types'
import ReactDOM from 'react-dom/client'
import { getPageElement } from './getPageElement.js'
import { closeMenuModal } from '../MenuModal/toggleMenuModal.js'
import '../css/index.css'
import { autoScrollNav } from '../autoScrollNav.js'
import { installSectionUrlHashs } from '../installSectionUrlHashs.js'
import { getGlobalObject } from '../utils/client.js'
import { genPromise } from '../utils/genPromise.js'
import { initKeyBindings } from '../initKeyBindings.js'
import { initOnNavigation } from './initOnNavigation.js'
import { setHydrationIsFinished } from './getHydrationPromise.js'
import { addScript } from '../utils/addScript.js'
import { initThemeListener } from '../theme/applyTheme.js'
import { viewTablet } from '../layoutConstants.js'
import { initTooltipGroup } from '../tooltips.js'
import { initScrollDirection } from '../initScrollDirection.js'

const globalObject = getGlobalObject<{
  root?: ReactDOM.Root
  isNotFirstRender?: true
}>('onRenderClient.ts', {})

addEcosystemStamp()
initKeyBindings()
initInputModality()
initOnNavigation()
initDocsearchFocusReturn()
initTooltipGroup()
initMenuModalCloseListeners()
initScrollDirection()

async function onRenderClient(pageContext: PageContextClient) {
  onRenderStart()

  const { promise: renderPromise, resolve: renderPromiseResolve } = genPromise()
  let page = getPageElement(pageContext)
  page = <OnRenderDoneHook renderPromiseResolve={renderPromiseResolve}>{page}</OnRenderDoneHook>

  const container = document.getElementById('page-view')!
  if (pageContext.isHydration) {
    globalObject.root = ReactDOM.hydrateRoot(container, page)
  } else {
    startNavSwitching()
    if (!globalObject.root) {
      globalObject.root = ReactDOM.createRoot(container)
    }
    globalObject.root.render(page)
    applyHead(pageContext)
  }
  // Created upon hydration, empty: a live region announces changes, not its creation
  const announcer = getAnnouncer()

  await renderPromise
  if (!pageContext.isHydration) {
    endNavSwitching()
    announcer.textContent = document.title
  }

  autoScrollNav(!pageContext.isHydration)
  installSectionUrlHashs()
  setHydrationIsFinished()
  initGoogleAnalytics(pageContext)
  initUmami(pageContext)
  if (pageContext.config.docpress.darkMode) initThemeListener()

  globalObject.isNotFirstRender = true
}

function applyHead(pageContext: PageContextClient) {
  document.title = pageContext.resolved.documentTitle
}

// The current page's mark in the navigation swaps at once (NavItemComponent.css)
function startNavSwitching() {
  document.documentElement.classList.add('dp-nav-switching')
}
// After a frame painted with the new current page
function endNavSwitching() {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => document.documentElement.classList.remove('dp-nav-switching')),
  )
}

// Client-side navigation: screen readers announce the new page (outside React: nothing to hydrate)
function getAnnouncer() {
  let announcer = document.getElementById('dp-route-announcer')
  if (!announcer) {
    announcer = document.createElement('div')
    announcer.id = 'dp-route-announcer'
    announcer.className = 'sr-only'
    announcer.setAttribute('aria-live', 'polite')
    document.body.appendChild(announcer)
  }
  return announcer
}

function onRenderStart() {
  // It's redundant (and onLinkClick() is enough), but just to be sure.
  closeMenuModal()
}

// `<html data-input="keyboard">` while the keyboard is used: disclosures then open and close without animating (a11y.css)
function initInputModality(): () => void {
  const controller = new AbortController()
  const { signal } = controller
  const { dataset } = document.documentElement
  window.addEventListener('keydown', () => (dataset.input = 'keyboard'), { capture: true, passive: true, signal })
  const onPointer = () => {
    if (dataset.input !== 'pointer') dataset.input = 'pointer'
  }
  window.addEventListener('pointerdown', onPointer, { capture: true, passive: true, signal })
  // Before `mouseenter` (which opens the top nav's menus)
  window.addEventListener('pointerover', onPointer, { capture: true, passive: true, signal })
  return () => controller.abort()
}

// Closing the search modal returns the focus where it was (DocSearch's own button, which it would focus, is hidden)
function initDocsearchFocusReturn(): () => void {
  const controller = new AbortController()
  let focusedBefore: HTMLElement | null = null
  document.addEventListener(
    'focusin',
    (ev) => {
      // SVG or window focus events aren't HTMLElements and aren't restorable modal triggers
      if (!(ev.target instanceof HTMLElement)) return
      if (!ev.target.closest('.DocSearch-Container')) focusedBefore = ev.target
    },
    { signal: controller.signal },
  )
  let isOpen = false
  const observer = new MutationObserver(() => {
    const isOpenNow = document.body.classList.contains('DocSearch--active')
    if (isOpen && !isOpenNow) {
      const { activeElement } = document
      const isFocusLost = !activeElement || activeElement === document.body
      if (isFocusLost && focusedBefore) {
        const target =
          focusedBefore.isConnected && focusedBefore.checkVisibility({ visibilityProperty: true })
            ? focusedBefore
            : focusedBefore.closest('#menu-modal-wrapper')
              ? document.querySelector<HTMLElement>('.nav-head-menu-toggle, .menu-toggle')
              : null
        if (target?.checkVisibility({ visibilityProperty: true })) target.focus({ preventScroll: true })
      }
    }
    isOpen = isOpenNow
  })
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] })
  return () => {
    observer.disconnect()
    controller.abort()
  }
}

function initMenuModalCloseListeners(): () => void {
  const controller = new AbortController()
  const { signal } = controller
  window.addEventListener('scroll', closeMenuModal, { passive: true, signal })
  // Crossing the tablet breakpoint: it's another menu (a full-screen dialog, a dropdown)
  window.matchMedia(`(width <= ${viewTablet}px)`).addEventListener('change', closeMenuModal, { signal })
  // Keyboard focus leaving the top nav and the menu closes the menu (it would cover the focused element)
  document.addEventListener(
    'focusin',
    (ev) => {
      if (ev.target instanceof Element && !ev.target.closest('.nav-head, #menu-modal-wrapper')) closeMenuModal()
    },
    { signal },
  )
  return () => controller.abort()
}

function OnRenderDoneHook({
  renderPromiseResolve,
  children,
}: { renderPromiseResolve: () => void; children: React.ReactNode }) {
  useEffect(() => {
    renderPromiseResolve()
  })
  return children
}

// Used by:
// - https://github.com/vikejs/vike/blob/87cca54f30b3c7e71867763d5723493d7eef37ab/vike/client/client-routing-runtime/prefetch.ts#L309-L312
function addEcosystemStamp() {
  ;(window as any)._isBrilloutDocpress = true
}

async function initGoogleAnalytics(pageContext: PageContextClient) {
  const isFirstRender = !globalObject.isNotFirstRender
  const id = pageContext.config.docpress.googleAnalytics

  if (!id) return
  if (isFirstRender) await installGoogleAnalytics(id)
}
async function installGoogleAnalytics(id: string) {
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() {
    window.dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  window.gtag('config', id)

  await addScript(`https://www.googletagmanager.com/gtag/js?id=${id}`)
}
declare global {
  interface Window {
    dataLayer: any[]
    gtag: (...args: any[]) => void
  }
}

async function initUmami(pageContext: PageContextClient) {
  // Only add script tag on first render
  if (globalObject.isNotFirstRender) {
    return
  }

  // Simple way to plug in umami
  const umamiId = pageContext.config.docpress.umamiId
  if (!umamiId) {
    return
  }

  try {
    await addScript('https://cloud.umami.is/script.js', {
      'data-website-id': umamiId,
    })
  } catch {
    // Umami analytics unavailable
  }
}

/** https://umami.is/docs/tracker-functions */
type Umami = {
  track: {
    (): void
    (eventName: string): void
    (data: object): void
    (eventName: string, data: object): void
  }
  identify: {
    (uniqueId: string): void
    (data: object): string
    (uniqueId: string, data: object): void
  }
}

declare global {
  interface Window {
    /** Script load is not guaranteed */
    umami?: Umami
  }
}
