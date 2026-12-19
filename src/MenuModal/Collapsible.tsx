export { Collapsible }

import React, { useId, useRef, useState } from 'react'
import { cls } from '../utils/cls.js'
import './Collapsible.css'

function Collapsible({
  head,
  children,
  disabled = false,
  collapsedInit,
  marginBottomOnExpand,
}: {
  head: React.ReactNode
  children: React.ReactNode
  disabled: boolean
  collapsedInit: boolean
  marginBottomOnExpand?: number
}) {
  const [collapsed, setCollapsed] = useState(collapsedInit)
  const id = useId()
  const [isAnimating, setIsAnimating] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)

  const onClick = () => {
    setIsAnimating(true)
    const el = contentRef.current
    if (!collapsed && el) {
      // If collapsing, set height to current scroll height before animation
      el.style.height = `${el.scrollHeight}px`
      // Force a reflow
      el.offsetHeight
    }
    setCollapsed((prev) => !prev)
  }

  const onTransitionEnd = () => {
    setIsAnimating(false)
  }

  const showContent = disabled ? true : !collapsed
  const contentStyle = getCollapsibleContentStyle({
    showContent,
    isAnimating,
    scrollHeight: contentRef.current?.scrollHeight ?? 0,
    marginBottomOnExpand,
  })

  return (
    <div
      className={cls(['collapsible', !disabled && (showContent ? 'collapsible-expanded' : 'collapsible-collapsed')])}
    >
      {disabled ? (
        head
      ) : (
        <button
          type="button"
          className="collapsible-head scale-on-press-subtle"
          aria-expanded={showContent}
          aria-controls={id}
          onClick={onClick}
        >
          {head}
        </button>
      )}
      <div id={id} ref={contentRef} onTransitionEnd={onTransitionEnd} style={contentStyle}>
        {children}
      </div>
    </div>
  )
}

function getCollapsibleContentStyle({
  showContent,
  isAnimating,
  scrollHeight,
  marginBottomOnExpand,
}: {
  showContent: boolean
  isAnimating: boolean
  scrollHeight: number
  marginBottomOnExpand?: number
}): React.CSSProperties {
  return {
    height: !showContent ? 0 : isAnimating ? scrollHeight : 'auto',
    // Clipped only while collapsed or animating (focus rings of the items aren't cut)
    overflow: !showContent || isAnimating ? 'hidden' : undefined,
    // Collapsed: out of the tab order, once the animation is done
    visibility: !showContent && !isAnimating ? 'hidden' : undefined,
    marginBottom: showContent ? marginBottomOnExpand : undefined,
  }
}
