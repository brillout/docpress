export { DocsOverview }

import React from 'react'
import { usePageContext } from '../utils/usePageContext.js'
import { parseMarkdownMini } from '../parseMarkdownMini.js'
import { SearchLink } from '../docsearch/SearchLink.js'
import { assert } from '../utils/assert.js'
import './DocsOverview.css'

const pagesPerCategory = 5

type StartLink = {
  href: string
  /** Default: the page's title */
  title?: string
  description?: string
}

// A docs home: a hero (title, lead, search), the pages to start with, and the categories (level-1 headings) as cards,
// with their icon, color, description (the headings' `description`), and first pages. Meant for a wide page without
// title, e.g. with `pageDesign: { hideTitle: true, contentMaxWidth: 1120 }`, which the landing page's "Docs" link goes
// to (`docsUrl`).
function DocsOverview({
  title,
  children,
  start = [],
}: {
  /** The hero's title. Without it, no hero: only the cards. */
  title?: string
  /** The hero's lead */
  children?: React.ReactNode
  /** The pages to start with, as large cards. A category whose pages are all here isn't repeated below. */
  start?: StartLink[]
}) {
  const pageContext = usePageContext()
  const { algolia } = pageContext.globalContext.config.docpress
  const categories = pageContext.resolved.categories.filter((category) => category.pages.length > 0)
  const findPage = (href: string) => {
    for (const category of categories) {
      const page = category.pages.find((page) => page.url === href)
      if (page) return { page, category }
    }
    return null
  }
  const startHrefs = new Set(start.map((link) => link.href))
  const browse = categories.filter((category) => !category.pages.every((page) => startHrefs.has(page.url)))
  const hasTitle = title !== undefined && title !== ''
  return (
    <div className="docs-overview">
      {hasTitle && (
        <header className="docs-overview-hero">
          <h1>{title}</h1>
          {children !== undefined && children !== null && <div className="docs-overview-lead">{children}</div>}
          {algolia && <SearchLink className="docs-overview-search" label="Search the docs" />}
        </header>
      )}
      {start.length > 0 && (
        <section className="docs-overview-section">
          {/* No `id`: not one of the page's sections */}
          <h2 className="docs-overview-heading">Start here</h2>
          <div className="docs-overview-start">
            {start.map((link) => {
              const found = findPage(link.href)
              const startIcon = found?.category.titleIcon
              return (
                <a
                  key={link.href}
                  href={link.href}
                  className="docs-overview-link docs-overview-start-card scale-on-press-subtle"
                  style={{ '--color-category': found?.category.color }}
                >
                  {startIcon !== undefined && startIcon !== '' && <CategoryIcon src={startIcon} />}
                  <span className="docs-overview-start-text">
                    <span className="docs-overview-start-title">
                      {link.title ?? parseMarkdownMini(found?.page.title ?? link.href)}
                    </span>
                    {link.description !== undefined && link.description !== '' && (
                      <span className="docs-overview-description">{link.description}</span>
                    )}
                  </span>
                  <ArrowIcon />
                </a>
              )
            })}
          </div>
        </section>
      )}
      <section className="docs-overview-section">
        {hasTitle && <h2 className="docs-overview-heading">Browse the docs</h2>}
        <div className="docs-overview-grid">
          {browse.map(({ title, titleIcon, color, description, pages }, i) => {
            const firstPage = pages[0]
            assert(firstPage)
            return (
              <div key={i} className="docs-overview-card" style={{ '--color-category': color }}>
                <a href={firstPage.url} className="docs-overview-link docs-overview-card-head">
                  {titleIcon !== undefined && titleIcon !== '' && <CategoryIcon src={titleIcon} />}
                  <span className="docs-overview-card-title">{parseMarkdownMini(title)}</span>
                </a>
                {description !== undefined && description !== '' && (
                  <p className="docs-overview-description">{description}</p>
                )}
                <ul>
                  {pages.slice(0, pagesPerCategory).map((page) => (
                    <li key={page.url}>
                      <a href={page.url} className="docs-overview-link">
                        {parseMarkdownMini(page.title)}
                      </a>
                    </li>
                  ))}
                </ul>
                {pages.length > pagesPerCategory && (
                  <a href={firstPage.url} className="docs-overview-link docs-overview-all">
                    All {pages.length} pages
                    <ArrowIcon />
                  </a>
                )}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

// The category's icon on a tile tinted with its color
function CategoryIcon({ src }: { src: string }) {
  return (
    <span className="docs-overview-icon" aria-hidden="true">
      <img src={src} alt="" />
    </span>
  )
}

function ArrowIcon() {
  return (
    <svg
      className="docs-overview-arrow"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 8h9M8.5 4l4 4-4 4" />
    </svg>
  )
}
