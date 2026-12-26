export { toggleMenuModal }
export { closeMenuModal }
export { closeMenuModalAndFocusToggle }
export { initMenuModalCloseListeners }
// Hover handling
export { ignoreHoverBriefly }
export { openMenuModalOnMouseEnter }
export { keepMenuModalOpenOnMouseOver }
export { closeMenuModalOnMouseLeave }
export { closeMenuModalOnMouseLeaveToggle }

import { viewTablet } from '../layoutConstants.js'
import { getHydrationPromise } from '../renderer/getHydrationPromise.js'
import { assert, getGlobalObject } from '../utils/client.js'

const menuModalShowClass = 'menu-modal-show'
const modalState = getGlobalObject<{
  heightObserver?: ResizeObserver
}>('toggleMenuModal.ts', {})

async function open(menuNavigationId?: number) {
  if (toggleLock) {
    if (menuNavigationId === undefined) {
      clearTimeout(toggleLock?.timeoutAction)
      toggleLock = undefined
    } else {
      // Register open() operation to be applied later, after the lock has resolved.
      toggleLock.idToOpen = menuNavigationId
    }
    return
  }
  const hasScrollbar = window.innerWidth > document.documentElement.clientWidth
  const { classList } = document.documentElement
  if (classList.contains('menu-modal-display-only-one')) {
    classList.remove('menu-modal-display-only-one')
  } else if (!classList.contains(menuModalShowClass)) {
    enableDisplayOnlyOne()
  }
  if (isMobileNav() && hasScrollbar) document.documentElement.style.scrollbarGutter = 'stable'
  classList.add(menuModalShowClass)
  updateAriaExpanded()
  if (isMobileNav()) openDialog()
  if (menuNavigationId !== undefined) {
    // Also when reopening it: the toggle may have moved since (e.g. the window was resized)
    setMenuAnchor(menuNavigationId)
    // Opened with the keyboard: its first link gets the focus (on mobile, openDialog() focuses the close button)
    if (!isMobileNav() && document.documentElement.dataset.input === 'keyboard') focusFirstLink(menuNavigationId)
    const currentModalId = getCurrentMenuId()
    if (currentModalId === menuNavigationId) return
    if (currentModalId !== null) {
      classList.remove(`menu-modal-show-${currentModalId}`)
    }
    classList.add(`menu-modal-show-${menuNavigationId}`)
    updateAriaExpanded()
    await getHydrationPromise()
    followHeight(menuNavigationId)
  }
}
// Because all `.menu-navigation-content` are `position: absolute` we have to propagate the content height ourselves
// (`--menu-height`): the current menu's, also when it changes (e.g. while the panel's width glides from the previous
// menu's)
function followHeight(menuId: number) {
  modalState.heightObserver ??= new ResizeObserver(([entry]) => {
    const container = document.getElementById('menu-navigation-container')
    // ResizeObserver can fire as the menu unmounts or with an empty entry list
    if (!container || !entry) return
    container.style.setProperty('--menu-height', window.getComputedStyle(entry.target).height)
  })
  modalState.heightObserver.disconnect()
  const menuEl = document.getElementById(`menu-navigation-${menuId}`)
  if (menuEl) modalState.heightObserver.observe(menuEl)
}
function closeMenuModal() {
  // A pending switch to another menu (closeMenuModalOnMouseLeaveToggle()) would reopen it
  clearTimeout(toggleLock?.timeoutAction)
  toggleLock = undefined
  const { classList } = document.documentElement
  if (classList.contains(menuModalShowClass)) {
    enableDisplayOnlyOne()
    classList.remove(menuModalShowClass)
    updateAriaExpanded()
    closeDialog()
  }
}
// Keyboard (Escape, close button): the focused element is being hidden, focus the menu's toggle instead
function closeMenuModalAndFocusToggle() {
  const toggle = getToggle(getCurrentMenuId())
  const wrapper = document.getElementById('menu-modal-wrapper')
  assert(wrapper)
  const hasFocus = wrapper.contains(document.activeElement)
  closeMenuModal()
  if (hasFocus) toggle?.focus()
}

// Once the dropdown is visible (its `visibility` transitions), unless it closed or another one opened
function focusFirstLink(menuId: number) {
  requestAnimationFrame(() => {
    if (!document.documentElement.classList.contains(menuModalShowClass) || getCurrentMenuId() !== menuId) return
    const panel = document.getElementById(`menu-navigation-${menuId}`)
    // A menu panel can be unmounted before the frame fires
    if (!panel) return
    if (!panel.checkVisibility({ visibilityProperty: true })) {
      focusFirstLink(menuId)
      return
    }
    const target =
      Array.from(panel.querySelectorAll<HTMLElement>('a[href]')).find((el) =>
        el.checkVisibility({ visibilityProperty: true }),
      ) ??
      Array.from(panel.querySelectorAll<HTMLElement>('button')).find((el) =>
        el.checkVisibility({ visibilityProperty: true }),
      )
    target?.focus()
  })
}

// Mobile: the menu is a full-screen dialog, keyboard focus stays inside it
function openDialog() {
  const wrapper = document.getElementById('menu-modal-wrapper')
  assert(wrapper)
  // On non-sticky headers (e.g. landing page scrolled down), align the dialog with the viewport top
  const headerTop = wrapper.parentElement?.getBoundingClientRect().top ?? 0
  wrapper.style.top = headerTop < 0 ? `${-headerTop}px` : ''
  wrapper.setAttribute('role', 'dialog')
  wrapper.setAttribute('aria-modal', 'true')
  wrapper.setAttribute('aria-label', 'Menu')
  wrapper.addEventListener('keydown', trapFocus)
  const closeButton = wrapper.querySelector<HTMLElement>('.menu-modal-close')
  assert(closeButton)
  // Apply the styles (the menu is now visible) before focusing
  getComputedStyle(closeButton).visibility
  closeButton.focus({ preventScroll: true })
}
function closeDialog() {
  const wrapper = document.getElementById('menu-modal-wrapper')
  assert(wrapper)
  wrapper.style.top = ''
  document.documentElement.style.scrollbarGutter = ''
  wrapper.removeAttribute('role')
  wrapper.removeAttribute('aria-modal')
  wrapper.removeAttribute('aria-label')
  wrapper.removeEventListener('keydown', trapFocus)
}
function trapFocus(ev: KeyboardEvent) {
  if (ev.key !== 'Tab' || !(ev.currentTarget instanceof HTMLElement)) return
  const wrapper = ev.currentTarget
  const focusables = Array.from(wrapper.querySelectorAll<HTMLElement>('a[href], button')).filter((el) =>
    el.checkVisibility({ visibilityProperty: true }),
  )
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  // Dialog may briefly have no visible focusables while hidden or transitioning
  if (!first || !last) return
  if (ev.shiftKey && document.activeElement === first) {
    ev.preventDefault()
    last.focus()
  } else if (!ev.shiftKey && document.activeElement === last) {
    ev.preventDefault()
    first.focus()
  }
}
function updateAriaExpanded() {
  const isOpen = document.documentElement.classList.contains(menuModalShowClass)
  const currentMenuId = getCurrentMenuId()
  document.querySelectorAll('.menu-toggle').forEach((toggle) => {
    const isCurrent = toggle.classList.contains(`menu-toggle-${currentMenuId}`)
    toggle.setAttribute('aria-expanded', String(isOpen && isCurrent))
  })
}
let timeoutModalAnimation: NodeJS.Timeout | undefined
function enableDisplayOnlyOne() {
  const { classList } = document.documentElement
  classList.add('menu-modal-display-only-one')
  clearTimeout(timeoutModalAnimation)
  timeoutModalAnimation = setTimeout(() => {
    classList.remove('menu-modal-display-only-one')
  }, 430)
}

let toggleLock:
  | {
      idCurrent: number
      idToOpen: number | undefined
      timeoutAction: NodeJS.Timeout
    }
  | undefined
function applyPendingMenuToggle() {
  if (!toggleLock) return
  const { idCurrent, idToOpen: idNext } = toggleLock
  toggleLock = undefined
  if (idNext === idCurrent) return
  if (idNext === undefined) {
    closeMenuModal()
  } else {
    void open(idNext)
  }
}
function closeMenuModalOnMouseLeaveToggle(menuId: number) {
  // Already closed (e.g. with Escape, the pointer resting on the panel): no lock, it would swallow the next opening
  if (ignoreHover() || !document.documentElement.classList.contains(menuModalShowClass)) return
  clearTimeout(toggleLock?.timeoutAction)
  const timeoutAction = setTimeout(applyPendingMenuToggle, 100)
  toggleLock = {
    idCurrent: menuId,
    idToOpen: undefined,
    timeoutAction,
  }
}
function getCurrentMenuId(): null | number {
  const { classList } = document.documentElement
  const prefix = 'menu-modal-show-'
  const cls = Array.from(classList).find((cls) => cls.startsWith(prefix))
  if (!cls) return null
  return parseInt(cls.slice(prefix.length), 10)
}

function initMenuModalCloseListeners(): void {
  window.addEventListener('scroll', closeMenuModal, { passive: true })
  // Crossing the tablet breakpoint: it's another menu (a full-screen dialog, a dropdown)
  window.matchMedia(`(width <= ${viewTablet}px)`).addEventListener('change', closeMenuModal)
  // Keyboard focus leaving the top nav and the menu closes the menu (it would cover the focused element)
  document.addEventListener('focusin', (ev) => {
    if (ev.target instanceof Element && !ev.target.closest('.nav-head, #menu-modal-wrapper')) closeMenuModal()
  })
}

function toggleMenuModal(menuId: number) {
  const { classList } = document.documentElement
  if (classList.contains(menuModalShowClass) && classList.contains(`menu-modal-show-${menuId}`)) {
    closeMenuModal()
  } else {
    void open(menuId)
    if (isMobileNav()) autoScroll()
  }
}

function autoScroll() {
  const nav = document.querySelector('#menu-modal-wrapper .navigation-content')
  assert(nav)
  const href = window.location.pathname
  const navLink = nav.querySelector(`a[href="${href}"]`)
  if (!navLink) return
  // None of the following seems to be working: https://stackoverflow.com/questions/19669786/check-if-element-is-visible-in-dom
  const collapsible = navLink.closest('.collapsible')
  assert(collapsible)
  if (collapsible.classList.contains('collapsible-collapsed')) return
  // Centered in the menu. Not `scrollIntoView()`: it also scrolls the page, and a scroll of the page closes the menu.
  const container = document.getElementById('menu-modal-scroll-container')
  assert(container)
  const linkRect = navLink.getBoundingClientRect()
  container.scrollTop +=
    linkRect.top - container.getBoundingClientRect().top - (container.clientHeight - linkRect.height) / 2
}

function closeMenuModalOnMouseLeave() {
  if (ignoreHover()) return
  const menuId = getCurrentMenuId()
  if (menuId === null) {
    closeMenuModal()
    return
  }
  // Like leaving a toggle, not at once: the pointer may be on its way to a toggle (across the top nav's hairline)
  closeMenuModalOnMouseLeaveToggle(menuId)
}
function keepMenuModalOpenOnMouseOver() {
  if (ignoreHover()) return
  void open()
}

let isHoverIgnored: ReturnType<typeof setTimeout> | undefined
function ignoreHoverBriefly() {
  isHoverIgnored = setTimeout(() => {
    isHoverIgnored = undefined
  }, 1000)
}
function openMenuModalOnMouseEnter(menuId: number) {
  if (ignoreHover()) return
  void open(menuId)
}
function ignoreHover() {
  return isHoverIgnored || isMobileNav()
}
function isMobileNav() {
  // The same query as the CSS (@media, which counts the scrollbar and fractional widths): they never disagree
  return window.matchMedia(`(width <= ${viewTablet}px)`).matches
}

// The landing page has two for the "Docs" menu: the "Docs" link (desktop) and the "Menu" toggle (mobile)
function getToggle(menuId: number | null) {
  return Array.from(document.querySelectorAll<HTMLElement>(`.menu-toggle-${menuId}`)).find((el) => el.checkVisibility())
}

// Desktop: the menu's panel is centered on its toggle (MenuModal.tsx)
function setMenuAnchor(menuId: number) {
  const toggle = getToggle(menuId)
  const wrapper = document.getElementById('menu-modal-wrapper')
  const container = wrapper?.offsetParent
  // Absent if the toggle or wrapper is hidden/unmounted (e.g. mobile dialog without desktop anchor)
  if (!toggle || !wrapper || !container) return
  const toggleRect = toggle.getBoundingClientRect()
  const anchor = toggleRect.left + toggleRect.width / 2 - container.getBoundingClientRect().left
  wrapper.style.setProperty('--menu-anchor', `${anchor}px`)
}
