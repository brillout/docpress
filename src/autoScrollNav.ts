export { autoScrollNav }
export { autoScrollNav_SSR }

// - WARNING: We cannot use TypeScript in `autoScrollNavInitial` because we serialize the function.
// - Not `scrollIntoView()`: it also scrolls the main view, and it moves the starting point of the keyboard's Tab navigation
//   (the first Tab would skip the top nav).
const autoScrollNav_SSR = `autoScrollNavInitial();${autoScrollNavInitial.toString()}`
function autoScrollNavInitial() {
  const nav = document.querySelector('#nav-left .navigation-content')
  const navLink = nav?.querySelector(`a[href="${window.location.pathname}"]`)
  const container = nav?.closest('#navigation-container')
  // Pages without a left-nav link or #navigation-container (e.g. landing page or hidden nav)
  if (!navLink || !container) return
  const linkRect = navLink.getBoundingClientRect()
  const containerRect = container.getBoundingClientRect()
  // (Single statements, no `{}` blocks: the server and the client transpile blocks differently, see the WARNING above)
  // 20px: the container's fading edges; center only if outside them
  if (linkRect.top >= containerRect.top + 20 && linkRect.bottom <= containerRect.bottom - 20) return
  container.scrollTop += linkRect.top - containerRect.top - (container.clientHeight - linkRect.height) / 2
}

// `isClientNavigation`: the current link may be the one the user just clicked, it must not move under the pointer
function autoScrollNav(isClientNavigation = false) {
  if (!isClientNavigation) {
    autoScrollNavInitial()
    return
  }
  const nav = document.querySelector('#nav-left .navigation-content')
  const navLink = nav?.querySelector(`a[href="${window.location.pathname}"]`)
  const container = nav?.closest('#navigation-container')
  // Pages without a left-nav link or #navigation-container (e.g. landing page or hidden nav)
  if (!navLink || !container) return
  const linkRect = navLink.getBoundingClientRect()
  const containerRect = container.getBoundingClientRect()
  if (linkRect.top >= containerRect.top && linkRect.bottom <= containerRect.bottom) return
  const edge = 20
  const isPartlyVisible = linkRect.bottom > containerRect.top && linkRect.top < containerRect.bottom
  if (isPartlyVisible) {
    const below = linkRect.bottom - (containerRect.bottom - edge)
    container.scrollTop += below > 0 ? below : -(containerRect.top + edge - linkRect.top)
    return
  }
  container.scrollTop += linkRect.top - containerRect.top - (container.clientHeight - linkRect.height) / 2
}
