export { blockMargin }
export { mainViewPadding }
export { mainViewWidthMaxInner }
export { mainViewWidthMax }
export { navLeftWidthMin }
export { navLeftWidthMax }
export { viewMobile }
export { viewTablet }
export { viewDesktop }
export { viewDesktopLarge }
export { sideWidthMin }
export { mainViewWidthMinBesideRail }
export { viewTocRail }
export { bodyMaxWidth }
export { barShadowSides }
export { barShadow }

// Hairline between the top nav, the left nav and the page
const blockMargin = 1
const mainViewPadding = 20
// About 75 characters per line
const mainViewWidthMaxInner = 720
const mainViewWidthMax = mainViewWidthMaxInner + mainViewPadding * 2 // 760 = 720 + 20 * 2
const navLeftWidthMin = 300
const navLeftWidthMax = 370
const viewMobile = 450
const viewTablet = 1016
const viewDesktop = mainViewWidthMax + navLeftWidthMin + blockMargin // 1061 = 760 + 300 + 1
const viewDesktopLarge = mainViewWidthMax + navLeftWidthMax + blockMargin // 1131 = 760 + 370 + 1
// The left navigation and the "On this page" rail beside it: as wide as each other (the content is in the middle), and at least this wide
const sideWidthMin = 260
// The page content's minimum width beside the rail
const mainViewWidthMinBesideRail = 640
// Three columns: left navigation + page content + "On this page", at their minimum width (the hairlines are inside the side columns)
const viewTocRail = 2 * sideWidthMin + mainViewWidthMinBesideRail // 1160 = 2 * 260 + 640
// The frame: left navigation + page content + "On this page", and not wider (the eye doesn't travel far)
const bodyMaxWidth = 1340
// Extend the top nav and category tab backgrounds and bottom hairline past `bodyMaxWidth` across wide viewports
const barShadowSides = `-${bodyMaxWidth}px 0 0 var(--dp-color-bg), ${bodyMaxWidth}px 0 0 var(--dp-color-bg)`
const barShadow = [
  `0 ${blockMargin}px 0 var(--dp-color-border)`,
  barShadowSides,
  `-${bodyMaxWidth}px ${blockMargin}px 0 var(--dp-color-border)`,
  `${bodyMaxWidth}px ${blockMargin}px 0 var(--dp-color-border)`,
].join(', ')
