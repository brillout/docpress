export { TocRail }

import React, { useEffect, useRef, useState } from 'react'
import { usePageContext } from './utils/usePageContext.js'
import { parseMarkdownMini } from './parseMarkdownMini.js'
import { cls } from './utils/cls.js'
import './TocRail.css'

// The right-hand "On this page" rail. Server-rendered from the page's `##`/`###` headings; the active item (and the
// reading progress) is set after hydration: no active item in the HTML => no hydration mismatch.
// A thumb on the rail's track marks where the reader is: the active section, or (`tocProgress`) where in it.
function TocRail() {
  const pageContext = usePageContext()
  const { tocItems } = pageContext.resolved
  const { tocProgress } = pageContext.globalContext.config.docpress
  const { activeIndex, jumpToIndex } = useActiveSection(tocItems, !!tocProgress)
  // Empty, the column is still reserved: the page content doesn't shift between pages with and without sections
  if (tocItems.length === 0) return <div id="toc-rail" />
  const seenIds = new Map<string, number>()
  const occurrences = tocItems.map((item) => {
    const count = seenIds.get(item.id) ?? 0
    seenIds.set(item.id, count + 1)
    return count
  })
  return (
    <div id="toc-rail">
      <nav
        className={cls(['toc-rail-sticky', 'scroll-fade', tocProgress && 'toc-progress'])}
        aria-labelledby="toc-rail-title"
      >
        <div id="toc-rail-title" className="toc-rail-title">
          On this page
        </div>
        <div className="toc-list">
          <ul>
            {tocItems.map((item, i) => {
              const occurrence = occurrences[i] ?? 0
              return (
                // A page can repeat a heading (same id)
                <li key={i}>
                  <a
                    href={`#${item.id}`}
                    className={cls([
                      'toc-item',
                      `toc-item-level-${item.level}`,
                      i === activeIndex && 'toc-item-active',
                    ])}
                    aria-current={i === activeIndex ? 'location' : undefined}
                    onClick={
                      occurrence > 0
                        ? (ev) => {
                            ev.preventDefault()
                            const target = document.querySelectorAll(`[id="${CSS.escape(item.id)}"]`)[occurrence]
                            target?.scrollIntoView()
                            history.replaceState(null, '', `#${item.id}`)
                            jumpToIndex(i)
                          }
                        : undefined
                    }
                  >
                    {parseMarkdownMini(item.title)}
                  </a>
                </li>
              )
            })}
          </ul>
          <div className="toc-thumb" aria-hidden="true" />
        </div>
        <BackToTop withProgress={!!tocProgress} />
      </nav>
    </div>
  )
}

// With `tocProgress`, a ring shows how much of the page has been read (`--page-progress`, set by useActiveSection())
function BackToTop({ withProgress }: { withProgress: boolean }) {
  return (
    <button
      type="button"
      className="toc-back-to-top"
      onClick={() => {
        const isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        window.dispatchEvent(new Event('dp:scroll-to-top'))
        window.scrollTo({ top: 0, behavior: isReducedMotion ? 'auto' : 'smooth' })
      }}
    >
      {withProgress ? (
        <svg className="toc-progress-ring" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" pathLength={1} className="toc-progress-ring-track" />
          <circle cx="8" cy="8" r="6.25" pathLength={1} className="toc-progress-ring-fill" />
        </svg>
      ) : (
        <svg className="toc-back-to-top-icon" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 12.5v-9M4 7.5l4-4 4 4" />
        </svg>
      )}
      Back to top
    </button>
  )
}

// The active section is the last heading scrolled past the reading line (see measurePage()), or the section just jumped
// to. With `withProgress`, the thumb is the part of the page on screen (see getProgressThumb()).
function useActiveSection(tocItems: { id: string }[], withProgress: boolean) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const jumpToIndexRef = useRef<(index: number) => void>(() => {})
  const { urlPathname } = usePageContext()
  const ids = tocItems.map((item) => item.id)
  const idsKey = ids.join(' ')
  useEffect(() => {
    if (ids.length === 0) return undefined
    let frame: number | null = null
    let jump: { index: number; scrollY: number } | null = null
    // With progress: the thumb painted, gliding towards its target (see glide())
    let painted: Thumb | null = null
    let paintedAt = 0
    const onScroll = () => {
      frame ??= requestAnimationFrame(update)
    }
    const onJump = () => {
      const id = decodeHash(window.location.hash)
      const index = id !== '' ? ids.indexOf(id) : -1
      jump = index !== -1 ? { index, scrollY: window.scrollY } : null
      onScroll()
    }
    jumpToIndexRef.current = (index: number) => {
      jump = { index, scrollY: window.scrollY }
      onScroll()
    }
    const onHeaderFocus = (ev: FocusEvent) => {
      if (ev.target instanceof Element && ev.target.closest('.top-nav-sticky')) onScroll()
    }
    const updateProgress = ({
      rail,
      list,
      items,
      listTop,
      page,
    }: {
      rail: HTMLElement
      list: HTMLElement
      items: HTMLElement[]
      listTop: number
      page: Page
    }) => {
      // All measurements before the first write (a write followed by a read forces a layout)
      const rows = items.map((item) => {
        const rect = item.getBoundingClientRect()
        return { top: rect.top - listTop, height: rect.height }
      })
      const scrollable = document.documentElement.scrollHeight - window.innerHeight
      const pageProgress = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 1
      const now = performance.now()
      const { thumb, isSettled } = glide(painted ?? readThumb(list), getProgressThumb(page, rows), now - paintedAt)
      paintedAt = now
      painted = thumb
      // Attributes (not classes): React re-renders the class names
      items.forEach((item, i) => item.toggleAttribute('data-visible', (page.sections[i]?.onScreen ?? 0) > 0))
      paintThumb(list, thumb)
      rail.style.setProperty('--page-progress', String(pageProgress))
      if (!isSettled) onScroll()
    }
    const update = () => {
      frame = null
      const rail = document.querySelector<HTMLElement>('#toc-rail .toc-rail-sticky')
      const list = rail?.querySelector<HTMLElement>('.toc-list')
      // Hidden (narrow screens): nothing to show
      if (!rail || !list || rail.getClientRects().length === 0) return
      // Just jumped to a section (e.g. a click on the rail): it's the active one until the reader scrolls away
      if (jump && Math.abs(window.scrollY - jump.scrollY) >= 8) jump = null
      const jumpedTo = jump ? jump.index : -1
      const page = measurePage(ids, rail, jumpedTo)
      const nextActive = findActiveSectionIndex(page, jumpedTo)
      setActiveIndex(nextActive)
      const items = Array.from(list.querySelectorAll<HTMLElement>('.toc-item'))
      const listTop = list.getBoundingClientRect().top
      if (withProgress) {
        updateProgress({ rail, list, items, listTop, page })
      } else {
        const rect = items[nextActive]?.getBoundingClientRect()
        paintThumb(list, { top: rect ? rect.top - listTop : 0, height: rect?.height ?? 0 })
      }
      rail.toggleAttribute('data-scrolled', window.scrollY > 200)
    }
    onJump()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    window.addEventListener('hashchange', onJump)
    // Keyboard focus entering/leaving the sticky header can change `--nav-head-shown-height` without scrolling
    document.addEventListener('focusin', onHeaderFocus)
    document.addEventListener('focusout', onHeaderFocus)
    // Sections change length (images load, a choice is switched)
    const resizeObserver = new ResizeObserver(onScroll)
    const pageContent = document.querySelector('.page-content')
    if (pageContent) resizeObserver.observe(pageContent)
    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      window.removeEventListener('hashchange', onJump)
      document.removeEventListener('focusin', onHeaderFocus)
      document.removeEventListener('focusout', onHeaderFocus)
      if (frame !== null) cancelAnimationFrame(frame)
    }
    // Also re-measure upon navigation: two pages can have the same headings
  }, [idsKey, urlPathname, withProgress])
  return { activeIndex, jumpToIndex: (index: number) => jumpToIndexRef.current(index) }
}

type Page = ReturnType<typeof measurePage>
type Section = { start: number; end: number; onScreen: number }
type Thumb = { top: number; height: number }

function decodeHash(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1))
  } catch (err) {
    if (err instanceof URIError) return ''
    throw err
  }
}

function findActiveSectionIndex(page: Page, jumpedTo: number): number {
  if (jumpedTo !== -1) return jumpedTo
  let activeIndex = 0
  page.sections.forEach((section, i) => {
    if (section && section.start <= page.line) activeIndex = i
  })
  return activeIndex
}

// The sections (null: not rendered, e.g. an unselected choice), the part of the page on screen, and the reading line
function measurePage(ids: string[], rail: HTMLElement, jumpedTo: number) {
  // The n-th element with the n-th occurrence of an id (a page can repeat a heading)
  const occurrences = new Map<string, number>()
  const headings = ids.map((id) => {
    const occurrence = (occurrences.get(id) ?? -1) + 1
    occurrences.set(id, occurrence)
    const heading = document.querySelectorAll(`[id="${CSS.escape(id)}"]`)[occurrence]
    return heading && heading.getClientRects().length > 0 ? heading : null
  })
  const tops = headings.map((heading) => (heading ? heading.getBoundingClientRect().top : null))
  // Below the top nav as shown (+17: a jumped-to heading's 16px gap and a px); after a jump, below where the heading landed
  const jumpedToHeading = headings[jumpedTo]
  const viewTop = jumpedToHeading
    ? parseFloat(getComputedStyle(jumpedToHeading).scrollMarginTop) + 1
    : parseFloat(getComputedStyle(rail).getPropertyValue('--nav-head-shown-height')) + 17
  const viewBottom = window.innerHeight
  // A section ends where the next rendered one starts
  const sections: (Section | null)[] = []
  let end = document.querySelector('.page-content')?.getBoundingClientRect().bottom ?? 0
  for (let i = tops.length - 1; i >= 0; i--) {
    const start = tops[i]
    if (start === null || start === undefined) {
      sections[i] = null
      continue
    }
    sections[i] = { start, end, onScreen: Math.max(0, Math.min(end, viewBottom) - Math.max(start, viewTop)) }
    end = start
  }
  // A heading scrolled above the line is read. Within the last viewport of scrolling, the line moves down to the
  // viewport's bottom: the last sections, too short to ever reach the top, also get their turn.
  const lineTop = viewTop + 80
  const scrollRemaining = document.documentElement.scrollHeight - window.innerHeight - window.scrollY
  const line = lineTop + (window.innerHeight - lineTop) * Math.max(0, 1 - scrollRemaining / window.innerHeight)
  return { sections, viewTop, viewBottom, line }
}

// The thumb (px, from the list's top): the part of the page on screen, on the rows (each section spans its item's row)
function getProgressThumb(page: Page, rows: { top: number; height: number }[]): Thumb {
  let thumbTop: number | null = null
  let thumbBottom = 0
  page.sections.forEach((section, i) => {
    const row = rows[i]
    if (row && section && section.onScreen > 0) {
      const length = Math.max(1, section.end - section.start)
      thumbTop ??= row.top + ((Math.max(section.start, page.viewTop) - section.start) / length) * row.height
      thumbBottom = row.top + ((Math.min(section.end, page.viewBottom) - section.start) / length) * row.height
    }
  })
  // Not in the introduction (nothing on screen is on the rail): collapsed at the list's top
  if (thumbTop === null) return { top: 0, height: 0 }
  const height = thumbBottom - thumbTop
  if (height >= thumbMin) return { top: thumbTop, height }
  // Never a sliver (e.g. in a long section): over the part on screen, sliding down the list like a scrollbar's thumb.
  // Both edges only move down as the page does: the thumb moves with every scroll, never back, and stays in the list.
  const lastRow = rows[rows.length - 1]
  if (!lastRow) return { top: thumbTop, height: thumbMin }
  const listHeight = lastRow.top + lastRow.height
  const top = Math.max(thumbBottom - thumbMin, (thumbTop * (listHeight - thumbMin)) / listHeight)
  return { top, height: thumbMin }
}
const thumbMin = 16

// Every frame, the thumb goes the same share of the way to its target (an exponential ease-out): it responds at once,
// flows over the wheel's steps, and changes course without a jolt.
function glide(from: Thumb, to: Thumb, frameTime: number): { thumb: Thumb; isSettled: boolean } {
  const isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // After a pause: a frame's worth
  const k = isReducedMotion ? 1 : 1 - Math.exp(-(frameTime > 50 ? 1000 / 60 : frameTime) / glideTime)
  const lerp = (a: number, b: number) => a + (b - a) * k
  const thumb = { top: lerp(from.top, to.top), height: lerp(from.height, to.height) }
  const isNear = (a: number, b: number) => Math.abs(a - b) < 0.1
  if (isNear(thumb.top, to.top) && isNear(thumb.height, to.height)) return { thumb: to, isSettled: true }
  return { thumb, isSettled: false }
}
// The glide's time constant (ms): 90% of the way in about 2.3x as long
const glideTime = 60

// What's painted, e.g. by the previous page (upon client-side navigation, the list is reused)
function parsePx(value: string): number {
  const parsed = parseFloat(value)
  return Number.isFinite(parsed) ? parsed : 0
}
function readThumb(list: HTMLElement): Thumb {
  return {
    top: parsePx(list.style.getPropertyValue('--thumb-top')),
    height: parsePx(list.style.getPropertyValue('--thumb-height')),
  }
}

function paintThumb(list: HTMLElement, thumb: Thumb) {
  list.style.setProperty('--thumb-top', `${thumb.top}px`)
  list.style.setProperty('--thumb-height', `${thumb.height}px`)
}
