export { autoScrollNav }
export { autoScrollNav_SSR }

// - WARNING: `autoScrollNav` is serialized via `.toString()` for SSR inline execution, so keep it self-contained with
//   no TypeScript annotations and no `{}` blocks (server and client transpile blocks differently).
// - Not `scrollIntoView()`: it also scrolls the main view, and it moves the starting point of the keyboard's Tab navigation
//   (the first Tab would skip the top nav).
const autoScrollNav_SSR = `autoScrollNav();${autoScrollNav.toString()}`
// `isClientNavigation`: the current link may be the one the user just clicked, it must not move under the pointer
function autoScrollNav(isClientNavigation = false) {
  const nav = document.querySelector('#nav-left .navigation-content')
  const navLink = nav?.querySelector(`a[href="${window.location.pathname}"]`)
  const container = nav?.closest('#navigation-container')
  // Pages without a left-nav link or #navigation-container (e.g. landing page or hidden nav)
  if (!navLink || !container) return
  const linkRect = navLink.getBoundingClientRect()
  const containerRect = container.getBoundingClientRect()
  // 20px: the container's fading edges; on client nav the clicked link stays still even at the edge
  const edge = 20
  const pad = isClientNavigation ? 0 : edge
  if (linkRect.top >= containerRect.top + pad && linkRect.bottom <= containerRect.bottom - pad) return
  const isPartlyVisible =
    isClientNavigation && linkRect.bottom > containerRect.top && linkRect.top < containerRect.bottom
  const below = linkRect.bottom - (containerRect.bottom - edge)
  const nudge = below > 0 ? below : -(containerRect.top + edge - linkRect.top)
  const center = linkRect.top - containerRect.top - (container.clientHeight - linkRect.height) / 2
  container.scrollTop += isPartlyVisible ? nudge : center
}
