export { CategoryTabs }
export { NavHeadCategory }

import React from 'react'
import { usePageContext } from './utils/usePageContext.js'
import { parseMarkdownMini } from './parseMarkdownMini.js'
import { bodyMaxWidth, barShadow } from './layoutConstants.js'
import { cls } from './utils/cls.js'
import './CategoryTabs.css'

// The categories (level-1 headings) as tabs below the top bar (desktop), each linking to its first page.
// The current page's category is underlined in its color. The left navigation lists the category's pages.
function CategoryTabs() {
  const { categories } = usePageContext().resolved
  return (
    <nav className="category-tabs" aria-label="Categories" style={{ boxShadow: barShadow }}>
      <div
        className="category-tabs-content"
        // In the frame, like the top bar's content, also on pages without left navigation (they aren't capped): the
        // first tab stays under the logo from page to page
        style={{ maxWidth: bodyMaxWidth, margin: '0 auto', boxSizing: 'border-box' }}
      >
        {categories.map(
          ({ title, titleIcon, color, pages, isCurrent }, i) =>
            pages[0] && (
              <a
                key={i}
                href={pages[0].url}
                className={cls(['category-tab', isCurrent && 'is-current'])}
                aria-current={isCurrent ? 'true' : undefined}
                style={{ '--color-category': color }}
              >
                {titleIcon !== undefined && titleIcon !== '' && (
                  <img src={titleIcon} alt="" className="category-tab-icon" />
                )}
                {parseMarkdownMini(title)}
              </a>
            ),
        )}
      </div>
    </nav>
  )
}

// The current category in the top bar, after the logo: shown while only the tabs are hidden (Layout.tsx)
function NavHeadCategory() {
  const category = usePageContext().resolved.categories.find((category) => category.isCurrent)
  // Detached pages and the landing page have no current category
  if (!category?.pages[0]) return null
  const { title, titleIcon, color, pages } = category
  return (
    <a href={pages[0].url} className="category-tab is-current nav-head-category" style={{ '--color-category': color }}>
      {titleIcon !== undefined && titleIcon !== '' && <img src={titleIcon} alt="" />}
      {parseMarkdownMini(title)}
    </a>
  )
}
