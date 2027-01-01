export { initScrollDirection }
export { refreshScrollDirection }

// Top 0..--nav-hideable rides scroll 1:1 in CSS; past it, scrolling up/down toggles a 220ms reveal/hide.
const scrollDeadzone = 1

let onPageRender: (() => void) | null = null

function refreshScrollDirection(): void {
  onPageRender?.()
}

function readHideable(): number {
  const page = document.querySelector<HTMLElement>('.doc-page, .landing-page')
  if (!page) return 0
  const parsed = parseFloat(getComputedStyle(page).getPropertyValue('--nav-hideable'))
  return Number.isFinite(parsed) ? parsed : 0
}

function initScrollDirection(): void {
  const state = {
    anchorY: window.scrollY,
    isRevealed: false,
    hideable: readHideable(),
    suppressCount: 0,
  }

  const syncClasses = (scrollY: number) => {
    const root = document.documentElement
    const pastTop = state.hideable > 0 && scrollY >= state.hideable
    const hidden = pastTop && !state.isRevealed
    root.classList.toggle('nav-at-top', scrollY <= 0)
    root.classList.toggle('nav-past-top', pastTop)
    root.classList.toggle('nav-revealed', state.isRevealed)
    root.classList.toggle('nav-hidden', hidden)
  }

  const resetToTop = () => {
    state.anchorY = 0
    state.isRevealed = false
    syncClasses(0)
  }

  const handleHiddenScroll = (scrollY: number) => {
    if (scrollY > state.anchorY) {
      state.anchorY = scrollY
    } else if (state.anchorY - scrollY >= scrollDeadzone) {
      state.isRevealed = true
      state.anchorY = scrollY
    }
  }

  const handleRevealedScroll = (scrollY: number) => {
    if (scrollY < state.anchorY) {
      state.anchorY = scrollY
    } else if (scrollY - state.anchorY >= scrollDeadzone) {
      state.isRevealed = false
      state.anchorY = scrollY
    }
  }

  const syncHideable = () => {
    state.hideable = readHideable()
    if (state.hideable <= 0) {
      state.isRevealed = false
      syncClasses(window.scrollY)
      return
    }
    if (window.scrollY <= 0) {
      resetToTop()
      return
    }
    syncClasses(window.scrollY)
  }

  onPageRender = () => {
    state.anchorY = window.scrollY
    syncHideable()
  }

  const onScroll = () => {
    const { scrollY } = window
    const { scrollHeight, clientHeight } = document.documentElement
    if (scrollY < 0 || scrollY > Math.max(0, scrollHeight - clientHeight)) return
    if (scrollY <= 0) {
      resetToTop()
      return
    }
    if (state.suppressCount > 0 || state.hideable <= 0) {
      state.anchorY = scrollY
      if (state.hideable <= 0) state.isRevealed = false
      syncClasses(scrollY)
      return
    }
    if (state.isRevealed) {
      handleRevealedScroll(scrollY)
    } else if (scrollY > state.hideable) {
      handleHiddenScroll(scrollY)
    } else {
      state.anchorY = scrollY
    }
    syncClasses(scrollY)
  }

  const onSuppress = () => {
    state.suppressCount++
    state.anchorY = window.scrollY
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        state.suppressCount = Math.max(0, state.suppressCount - 1)
      })
    })
  }

  syncClasses(state.anchorY)
  window.addEventListener('resize', syncHideable, { passive: true })
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('dp:scroll-suppress', onSuppress)
}
