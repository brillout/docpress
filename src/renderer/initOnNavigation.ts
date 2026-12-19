export { initOnNavigation }

import { isBrowser } from '../utils/isBrowser.js'
import { closeMenuModal } from '../MenuModal/toggleMenuModal.js'

function onNavigation() {
  closeMenuModal()
}

function initOnNavigation() {
  if (!isBrowser()) return
  document.addEventListener('click', onLinkClick)
  // It's redundant as onLinkClick() should be enough, but just to be sure.
  addEventListener('hashchange', onNavigation)
}

function onLinkClick(ev: MouseEvent) {
  if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return
  // Clicks on document or non-element nodes cannot target an anchor element
  if (!(ev.target instanceof Element)) return
  const linkTag = ev.target.closest('a[href]')
  if (!linkTag) return
  const href = linkTag.getAttribute('href')
  if (href === null || (!href.startsWith('/') && !href.startsWith('#'))) return
  onNavigation()
}
