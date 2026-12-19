export { initScrollDirection }

// Top 0..--nav-hideable rides scroll 1:1 in CSS; past it, scrolling up/down toggles a 220ms reveal/hide.
const scrollDeadzone = 1
const wheelGestureGapMs = 200
const naturalTopIdleMs = 180
const smoothLookaheadPx = 100

function readHideable(): number {
  const page = document.querySelector<HTMLElement>('.doc-page, .landing-page')
  if (!page) return 0
  const parsed = parseFloat(getComputedStyle(page).getPropertyValue('--nav-hideable'))
  return Number.isFinite(parsed) ? parsed : 0
}

function wheelDeltaPx(ev: WheelEvent): number {
  if (ev.deltaMode === 1) return ev.deltaY * 33
  if (ev.deltaMode === 2) return ev.deltaY * window.innerHeight * 0.85
  return ev.deltaY
}

function initScrollDirection(): () => void {
  const controller = new AbortController()
  const { signal } = controller
  const state: {
    anchorY: number
    isRevealed: boolean
    hideable: number
    suppressCount: number
    naturalTopPending: boolean
    naturalTopTimer: number | null
    projectedUpY: number
    lastUpWheelAt: number
  } = {
    anchorY: window.scrollY,
    isRevealed: false,
    hideable: readHideable(),
    suppressCount: 0,
    naturalTopPending: false,
    naturalTopTimer: null,
    projectedUpY: Infinity,
    lastUpWheelAt: 0,
  }

  const clearNaturalTopTimer = () => {
    if (state.naturalTopTimer !== null) {
      clearTimeout(state.naturalTopTimer)
      state.naturalTopTimer = null
    }
  }

  const syncClasses = (scrollY: number) => {
    const root = document.documentElement
    const hidden = state.hideable > 0 && scrollY >= state.hideable && !state.isRevealed
    root.classList.toggle('nav-at-top', scrollY <= 0)
    root.classList.toggle('nav-revealed', state.isRevealed)
    root.classList.toggle('nav-hidden', hidden)
    root.classList.toggle('scrolled-down', hidden)
  }

  const settleScrollClasses = (scrollY: number) => {
    state.naturalTopPending = false
    clearNaturalTopTimer()
    syncClasses(scrollY)
  }

  const resetToTop = () => {
    state.anchorY = 0
    state.isRevealed = false
    state.projectedUpY = Infinity
    settleScrollClasses(0)
  }

  const scheduleNaturalTopFallback = () => {
    clearNaturalTopTimer()
    state.naturalTopTimer = window.setTimeout(() => {
      state.naturalTopTimer = null
      if (!state.naturalTopPending || state.isRevealed || window.scrollY < state.hideable) return
      state.naturalTopPending = false
      state.isRevealed = true
      state.anchorY = window.scrollY
      syncClasses(window.scrollY)
    }, naturalTopIdleMs)
  }

  const handleHiddenScroll = (scrollY: number) => {
    if (scrollY > state.anchorY) {
      state.anchorY = scrollY
      state.naturalTopPending = false
      clearNaturalTopTimer()
      return
    }
    if (state.anchorY - scrollY < scrollDeadzone) return
    state.anchorY = scrollY
    if (state.naturalTopPending) {
      scheduleNaturalTopFallback()
    } else {
      state.isRevealed = true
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

  const onWheel = (ev: WheelEvent) => {
    if (state.hideable <= 0) state.hideable = readHideable()
    if (state.hideable <= 0 || state.isRevealed) return
    if (ev.deltaY > 0) {
      state.naturalTopPending = false
      state.projectedUpY = Infinity
      clearNaturalTopTimer()
      return
    }
    if (ev.deltaY >= 0) return
    const now = performance.now()
    const base =
      now - state.lastUpWheelAt <= wheelGestureGapMs ? Math.min(state.projectedUpY, window.scrollY) : window.scrollY
    state.projectedUpY = Math.max(0, base + wheelDeltaPx(ev))
    state.lastUpWheelAt = now
    const lookahead = ev.deltaMode === 0 && Math.abs(ev.deltaY) < 40 ? smoothLookaheadPx : 0
    state.naturalTopPending = state.projectedUpY - lookahead < state.hideable
  }

  const onKeyDown = (ev: KeyboardEvent) => {
    if (state.hideable <= 0) state.hideable = readHideable()
    if (state.hideable <= 0 || state.isRevealed) return
    if (ev.key === 'Home') {
      state.naturalTopPending = true
    } else if (ev.key === 'PageUp' || (ev.key === ' ' && ev.shiftKey)) {
      state.naturalTopPending = window.scrollY - window.innerHeight * 0.85 < state.hideable
    } else if (ev.key === 'ArrowUp') {
      state.naturalTopPending = window.scrollY - 40 < state.hideable
    } else if (ev.key === 'End' || ev.key === 'PageDown' || ev.key === 'ArrowDown' || ev.key === ' ') {
      state.naturalTopPending = false
      clearNaturalTopTimer()
    }
  }

  const onResize = () => {
    state.hideable = readHideable()
    if (state.hideable <= 0) {
      state.isRevealed = false
      settleScrollClasses(window.scrollY)
      return
    }
    syncClasses(window.scrollY)
  }

  const onScroll = () => {
    const { scrollY } = window
    const { scrollHeight, clientHeight } = document.documentElement
    if (scrollY < 0 || scrollY > Math.max(0, scrollHeight - clientHeight)) return
    if (state.hideable <= 0) state.hideable = readHideable()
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
      settleScrollClasses(scrollY)
      return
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

  const onScrollToTop = () => {
    state.naturalTopPending = true
    clearNaturalTopTimer()
  }

  syncClasses(state.anchorY)
  window.addEventListener('wheel', onWheel, { passive: true, signal })
  window.addEventListener('keydown', onKeyDown, { passive: true, signal })
  window.addEventListener('resize', onResize, { passive: true, signal })
  window.addEventListener('scroll', onScroll, { passive: true, signal })
  window.addEventListener('dp:scroll-suppress', onSuppress, { signal })
  window.addEventListener('dp:scroll-to-top', onScrollToTop, { signal })

  return () => {
    clearNaturalTopTimer()
    controller.abort()
  }
}
