export { initKeyBindings }

import { closeDocsearchModal } from './docsearch/toggleDocsearchModal.js'
import { closeMenuModal, closeMenuModalAndFocusToggle } from './MenuModal/toggleMenuModal.js'

function initKeyBindings(): () => void {
  const controller = new AbortController()
  window.addEventListener(
    'keydown',
    (ev) => {
      const key = (ev.key || '').toLowerCase()

      if (key === 'escape') {
        closeDocsearchModal()
        closeMenuModalAndFocusToggle()
      }

      // Replicates docsearch keybinding
      // https://github.com/algolia/docsearch/blob/90f3c6aabbc324fe49e9a1dfe0906fcd4d90f27b/packages/docsearch-react/src/useDocSearchKeyboardEvents.ts#L45-L49
      if ((key === 'k' && (ev.ctrlKey || ev.metaKey)) || (key === '/' && !isEditingContent(ev))) {
        closeMenuModal()
      }
    },
    { passive: true, signal: controller.signal },
  )
  return () => controller.abort()
}
function isEditingContent(event: KeyboardEvent): boolean {
  const element = event.target as HTMLElement
  const tagName = element.tagName

  return element.isContentEditable || tagName === 'INPUT' || tagName === 'SELECT' || tagName === 'TEXTAREA'
}
