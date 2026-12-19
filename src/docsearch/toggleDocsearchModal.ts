export { closeDocsearchModal }
export { openDocsearchModal }
export { initDocsearchFocusReturn }

import { assert } from '../utils/client.js'

function closeDocsearchModal() {
  if (isClosed()) return
  toggle()
}

function openDocsearchModal() {
  if (!isClosed()) return
  toggle()
}

// There doesn't seem be an official API to open/close the DocSearch modal:
// - https://github.com/algolia/docsearch/issues/2321
// - https://github.com/algolia/docsearch/blob/90f3c6aabbc324fe49e9a1dfe0906fcd4d90f27b/packages/docsearch-react/src/DocSearch.tsx#L52
function toggle() {
  // Trigger https://github.com/algolia/docsearch/blob/90f3c6aabbc324fe49e9a1dfe0906fcd4d90f27b/packages/docsearch-react/src/useDocSearchKeyboardEvents.ts#L71
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
}

function isClosed() {
  const test1 = !document.body.classList.contains('DocSearch--active')
  const test2 = document.getElementsByClassName('DocSearch-Modal').length === 0
  assert(test1 === test2)
  return test1 || test2
}

// Closing the search modal returns the focus where it was (DocSearch's own button, which it would focus, is hidden)
function initDocsearchFocusReturn(): void {
  let focusedBefore: HTMLElement | null = null
  document.addEventListener('focusin', (ev) => {
    // SVG or window focus events aren't HTMLElements and aren't restorable modal triggers
    if (!(ev.target instanceof HTMLElement)) return
    if (!ev.target.closest('.DocSearch-Container')) focusedBefore = ev.target
  })
  let isOpen = false
  const observer = new MutationObserver(() => {
    const isOpenNow = document.body.classList.contains('DocSearch--active')
    if (isOpen && !isOpenNow) {
      const { activeElement } = document
      const isFocusLost = !activeElement || activeElement === document.body
      if (isFocusLost && focusedBefore) {
        const isInMenu = Boolean(focusedBefore.closest('#menu-modal-wrapper'))
        const isInClosedMenu = isInMenu && !document.documentElement.classList.contains('menu-modal-show')
        if (
          !isInClosedMenu &&
          focusedBefore.isConnected &&
          focusedBefore.checkVisibility({ visibilityProperty: true })
        ) {
          focusedBefore.focus({ preventScroll: true })
        } else if (isInMenu) {
          const toggleEl = Array.from(
            document.querySelectorAll<HTMLElement>('.nav-head-menu-toggle, .menu-toggle'),
          ).find((el) => el.checkVisibility({ visibilityProperty: true }))
          toggleEl?.focus({ preventScroll: true })
        }
      }
    }
    isOpen = isOpenNow
  })
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] })
}
