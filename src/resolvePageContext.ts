export { resolvePageContext }
export type Resolved = ReturnType<typeof resolvePageContext>

import type { Config } from './types/Config.js'
import type { NavItem } from './NavItemComponent.js'
import type { LinkData } from './components/index.js'
import type { PageContextServer } from 'vike/types'
import type { PageSection } from './parsePageSections.js'
import type {
  HeadingDefinition,
  HeadingDetachedDefinition,
  HeadingResolved,
  HeadingDetachedResolved,
  StringArray,
} from './types/Heading.js'
import { assert, assertUsage } from './utils/assert.js'
import { jsxToTextContent } from './utils/jsxToTextContent.js'
import pc from '@brillout/picocolors'
import { parseMarkdownMini } from './parseMarkdownMini.js'
import { determineNavItemsColumnLayout } from './determineNavItemsColumnLayout.js'
import { resolveChoices } from './code-blocks/utils/resolveChoices.js'

type PageSectionResolved = {
  url: string | null
  title: string
  titleInNav: string
  linkBreadcrumb: StringArray
  pageSectionLevel: number
}

function resolvePageContext(pageContext: PageContextServer) {
  const config = pageContext.globalContext.config.docpress
  const { urlPathname } = pageContext
  const pageSections = pageContext.config.pageSectionsExport ?? []

  assertHeadingsDefinition([...config.headings, ...config.headingsDetached])

  const ret = getHeadingsResolved(config)
  const { headingsDetachedResolved } = ret
  const { headingsResolved } = ret

  const { activeHeading, isDetachedPage, activeCategoryName } = getActiveHeading(
    headingsResolved,
    headingsDetachedResolved,
    urlPathname,
  )

  const { documentTitle, isLandingPage, pageTitle } = getTitles(activeHeading, urlPathname, config)

  const pageSectionsResolved = getPageSectionsResolved(pageSections, activeHeading)

  const linksGlobal: LinkData[] = [
    ...headingsResolved.map(headingToLinkData),
    ...headingsDetachedResolved.map(headingToLinkData),
  ]
  const linksPage: LinkData[] = pageSectionsResolved.map(pageSectionToLinkData)
  const linksAll = [...linksPage, ...linksGlobal]

  let navItemsAll: NavItem[]
  let navItemsDetached: NavItem[] | undefined
  {
    const navItemsPageSections = pageSectionsResolved
      .filter((pageSection) => pageSection.pageSectionLevel === 2)
      .map(pageSectionToNavItem)
    navItemsAll = headingsResolved.map(headingToNavItem)
    determineNavItemsColumnLayout(navItemsAll)
    if (isDetachedPage) {
      navItemsDetached = [headingToNavItem(activeHeading), ...navItemsPageSections]
    } else {
      const activeHeadingIndex = navItemsAll.findIndex((navItem) => navItem.url === urlPathname)
      assert(activeHeadingIndex >= 0)
      navItemsPageSections.forEach((navItem, i) => {
        navItemsAll.splice(activeHeadingIndex + 1 + i, 0, navItem)
      })
    }
  }

  // Don't show landing page in navigation
  navItemsAll = navItemsAll.filter((navItem) => navItem.url !== '/')

  const choices = config.choices && resolveChoices(config.choices)

  // "On this page": the page's `##` and `###` headings
  const tocItems: { id: string; title: string; level: number }[] = []
  for (const pageSection of pageSections) {
    if (pageSection.pageSectionId !== null && [2, 3].includes(pageSection.pageSectionLevel)) {
      tocItems.push({
        id: pageSection.pageSectionId,
        title: pageSection.pageSectionTitle,
        level: pageSection.pageSectionLevel,
      })
    }
  }

  const { categories, breadcrumb, pagePrev, pageNext } = getPageNavigation(headingsResolved, urlPathname)

  const resolved = {
    navItemsAll,
    navItemsDetached,
    pageDesign: activeHeading.pageDesign,
    linksAll,
    isLandingPage,
    pageTitle,
    documentTitle,
    activeCategoryName,
    choices,
    tocItems,
    categories,
    breadcrumb,
    pagePrev,
    pageNext,
  }
  return resolved
}

// The navigation's categories (level-1 headings) with their pages, and the page's place in it: its category and group
// (breadcrumb), and the pages before and after it
function getPageNavigation(headings: HeadingResolved[], urlPathname: string) {
  type PageLink = { url: string; title: string }
  const categories: {
    title: string
    titleIcon?: string
    color?: string
    description?: string
    pages: PageLink[]
    isCurrent: boolean
  }[] = []
  const pages: PageLink[] = []
  let breadcrumb: string[] = []
  let group: string | null = null
  for (const heading of headings) {
    if (heading.level === 1) {
      const { titleInNav: title, titleIcon, color, description } = heading
      categories.push({ title, titleIcon, color, description, pages: [], isCurrent: false })
      group = null
    }
    if (heading.level === 4) group = heading.titleInNav
    if (heading.level === 2 && typeof heading.url === 'string' && heading.url !== '' && heading.url !== '/') {
      const page = { url: heading.url, title: heading.titleInNav }
      const category = categories[categories.length - 1]
      category?.pages.push(page)
      if (heading.url === urlPathname) {
        breadcrumb = [category?.title ?? null, group].filter((title) => title !== null)
        if (category) category.isCurrent = true
      }
      pages.push(page)
    }
  }
  const index = pages.findIndex((page) => page.url === urlPathname)
  // Detached pages (not in the navigation) have neither
  const pagePrev: PageLink | null = index > 0 ? (pages[index - 1] ?? null) : null
  const pageNext: PageLink | null = index !== -1 ? (pages[index + 1] ?? null) : null
  return { categories, breadcrumb, pagePrev, pageNext }
}

function headingToNavItem(heading: HeadingResolved | HeadingDetachedResolved): NavItem {
  return {
    level: heading.level,
    url: heading.url,
    title: heading.title,
    titleInNav: heading.titleInNav,
    menuModalFullWidth: heading.menuModalFullWidth,
    color: heading.color,
    titleIcon: heading.titleIcon,
  }
}
function headingToLinkData(heading: HeadingResolved | HeadingDetachedResolved): LinkData {
  return {
    url: heading.url,
    title: heading.title,
    linkBreadcrumb: heading.linkBreadcrumb,
    sectionTitles: heading.sectionTitles,
  }
}
function pageSectionToNavItem(pageSection: PageSectionResolved): NavItem {
  return {
    level: pageSection.pageSectionLevel + 1,
    url: pageSection.url,
    title: pageSection.title,
    titleInNav: pageSection.titleInNav,
  }
}
function pageSectionToLinkData(pageSection: PageSectionResolved): LinkData {
  return {
    url: pageSection.url,
    title: pageSection.title,
    linkBreadcrumb: pageSection.linkBreadcrumb,
  }
}

function getTitles(activeHeading: HeadingResolved | HeadingDetachedResolved, urlPathname: string, config: Config) {
  const isLandingPage = urlPathname === '/'

  const { title } = activeHeading
  const pageTitle = isLandingPage ? null : title
  let documentTitle = activeHeading.titleDocument || jsxToTextContent(parseMarkdownMini(title))

  if (!isLandingPage) {
    documentTitle += ' | ' + config.name
  }

  return { documentTitle, isLandingPage, pageTitle }
}

function formatKnownUrls(
  headingsResolved: HeadingResolved[],
  headingsDetachedResolved: HeadingDetachedResolved[],
): string {
  return (
    '\n' +
    [...headingsResolved, ...headingsDetachedResolved]
      .map((h) => h.url)
      .filter((url): url is string => typeof url === 'string' && url !== '')
      .sort((a, b) => a.localeCompare(b))
      .map((url) => `  ${url}`)
      .join('\n')
  )
}

function getActiveHeading(
  headingsResolved: HeadingResolved[],
  headingsDetachedResolved: HeadingDetachedResolved[],
  urlPathname: string,
) {
  const URLs = formatKnownUrls(headingsResolved, headingsDetachedResolved)
  const errNotFound = `URL ${pc.bold(urlPathname)} not found in following URLs:${URLs}`
  const errFoundTwice = `URL ${pc.bold(urlPathname)} found twice in following URLs:${URLs}`
  let activeHeading: HeadingResolved | HeadingDetachedResolved | null = null
  let activeCategoryName = 'Miscellaneous'
  let headingCategory: string | undefined
  assert(urlPathname !== '')
  for (const heading of headingsResolved) {
    if (heading.level === 1) {
      headingCategory = heading.title
    }
    if (heading.url === urlPathname) {
      assertUsage(!activeHeading, errFoundTwice)
      activeHeading = heading
      assert(headingCategory !== undefined && headingCategory !== '')
      activeCategoryName = headingCategory
      assert(heading.level === 2, { pageUrl: urlPathname, heading })
      break
    }
  }
  const isDetachedPage = !activeHeading
  {
    const found = headingsDetachedResolved.filter(({ url }) => urlPathname === url)
    const [detached] = found
    if (detached) {
      assertUsage(found.length === 1, errFoundTwice)
      assertUsage(!activeHeading, errFoundTwice)
      activeHeading = detached
    }
  }
  assertUsage(activeHeading, errNotFound)
  if (activeHeading.category !== undefined && activeHeading.category !== '') activeCategoryName = activeHeading.category
  return { activeHeading, isDetachedPage, activeCategoryName }
}

function getPageSectionsResolved(
  pageSections: PageSection[],
  activeHeading: HeadingResolved | HeadingDetachedResolved,
): PageSectionResolved[] {
  const pageSectionsResolved = pageSections.map((pageSection) => {
    const { pageSectionTitle } = pageSection
    const url: null | string = pageSection.pageSectionId === null ? null : '#' + pageSection.pageSectionId
    const pageSectionResolved: PageSectionResolved = {
      url,
      title: pageSectionTitle,
      linkBreadcrumb: [activeHeading.title, ...(activeHeading.linkBreadcrumb ?? [])],
      titleInNav: pageSectionTitle,
      pageSectionLevel: pageSection.pageSectionLevel,
    }
    return pageSectionResolved
  })

  if (activeHeading?.sectionTitles) {
    activeHeading.sectionTitles.forEach((sectionTitle) => {
      const pageSectionTitles = pageSections.map((h) => h.pageSectionTitle)
      assert(pageSectionTitles.includes(sectionTitle), { pageHeadingTitles: pageSectionTitles, sectionTitle })
    })
  }

  return pageSectionsResolved
}

function getHeadingsResolved(config: {
  headings: HeadingDefinition[]
  headingsDetached: HeadingDetachedDefinition[]
}): {
  headingsResolved: HeadingResolved[]
  headingsDetachedResolved: HeadingDetachedResolved[]
} {
  const headingsResolved: HeadingResolved[] = []
  for (const heading of config.headings) {
    const titleInNav = heading.titleInNav || heading.title
    const headingResolved: Omit<HeadingResolved, 'linkBreadcrumb'> = {
      ...heading,
      titleInNav,
    }
    headingsResolved.push({
      ...headingResolved,
      linkBreadcrumb: getHeadingsBreadcrumb(headingResolved, headingsResolved),
    })
  }

  const headingsDetachedResolved = config.headingsDetached.map((headingsDetached) => {
    const { url } = headingsDetached
    assert(
      headingsResolved.find((heading) => heading.url === url) === undefined,
      `remove ${headingsDetached.url} from headingsDetached`,
    )
    return {
      ...headingsDetached,
      level: 2 as const,
      titleInNav: headingsDetached.title,
      linkBreadcrumb: null,
    }
  })

  return { headingsResolved, headingsDetachedResolved }
}

function getHeadingsBreadcrumb(heading: Omit<HeadingResolved, 'linkBreadcrumb'>, headings: HeadingResolved[]) {
  const linkBreadcrumb: string[] = []
  let levelCurrent = heading.level
  headings
    .slice()
    .reverse()
    .forEach((parentCandidate) => {
      const isParent = parentCandidate.level < levelCurrent
      if (isParent) {
        levelCurrent = parentCandidate.level
        linkBreadcrumb.push(parentCandidate.title)
      }
    })
  return linkBreadcrumb
}

function assertHeadingsDefinition(headings: { url?: null | string }[]) {
  headings.forEach((heading) => {
    if (heading.url) {
      const { url } = heading
      assert(url.startsWith('/'))
    }
  })
}
