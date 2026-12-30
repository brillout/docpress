export { ChoiceGroup, ChoiceGroupContainer }
export { getStyleChoices }

import type { ChoiceGroup as TChoiceGroup, ChoiceGroupWithParent } from '../types.js'
import React, { useEffect, useId, useRef, useState } from 'react'
import { usePageContext } from '../../utils/usePageContext.js'
import { useCurrentSelection } from '../hooks/useCurrentSelection.js'
import { useRestoreScroll } from '../hooks/useRestoreScroll.js'
import { getAvailableChoice } from '../utils/getAvailableChoice.js'
import { cls } from '../../utils/cls.js'
import { css } from '../../utils/css.js'
import { assert } from '../../utils/assert.js'
import './ChoiceGroup.css'

function ChoiceGroupContainer({
  children,
  choiceGroupAll,
}: { children: React.ReactNode; choiceGroupAll: ChoiceGroupWithParent[] }) {
  const renderCustomSelect = choiceGroupAll.some((choiceGroup) => choiceGroup.lvl === 0 && !choiceGroup.hidden)
  const alwaysShow = choiceGroupAll.some((choiceGroup) => renderCustomSelect && !!choiceGroup.alwaysShow)

  return (
    <div className={cls(['choice-group-container', alwaysShow && 'always-show'])}>
      {children}
      {renderCustomSelect && (
        <div className={`choice-group__selects`}>
          {choiceGroupAll.map((choiceGroup) => (
            <CustomSelect key={choiceGroup.name} choiceGroup={choiceGroup} />
          ))}
        </div>
      )}
    </div>
  )
}

function ChoiceGroup({ children, choiceGroup }: { children: React.ReactNode; choiceGroup: TChoiceGroup }) {
  const { name: groupName, choices, default: defaultChoice, emptyChoices, absentChoices } = choiceGroup
  const [selectedChoiceStored] = useCurrentSelection(groupName, defaultChoice)
  const selectedChoice = getAvailableChoice(selectedChoiceStored, choices, absentChoices, defaultChoice)

  return (
    <div className="choice-group">
      {/* Hidden select used to control choice visibility via CSS */}
      <select data-choice-group={groupName} value={selectedChoice} hidden disabled>
        {choices.map(({ name: choice }) => (
          // data-absent is read by the initializeChoiceGroup SSR script (useCurrentSelection.ts)
          // data-empty is read by ChoiceGroup.css
          <option
            key={choice}
            value={choice}
            data-absent={absentChoices.includes(choice) ? '' : undefined}
            data-empty={emptyChoices.includes(choice) ? '' : undefined}
          >
            {choice}
          </option>
        ))}
      </select>
      {children}
    </div>
  )
}

// In CSS, so that the first paint has the stored choice (initializeChoiceGroup() selects it before hydration)
function getStyleChoices(numberOfChoices: number) {
  return Array.from({ length: numberOfChoices }, (_, i) => {
    const nth = `nth-of-type(${i + 1})`
    return css`
.choice-group > select:has(option:${nth}:not(:checked)) ~ .choice:${nth} {
  display: none;
}
.choice-group-container .choice-select__list:has(.choice-select__option:${nth} .choice-select__radio:checked) {
  --choice-index: ${i};
}`
  }).join('')
}

const OPTION_HEIGHT = 26
function CustomSelect({ choiceGroup }: { choiceGroup: ChoiceGroupWithParent }) {
  const radioId = useId()
  const choicesAll = usePageContext().resolved.choices
  const {
    name: groupName,
    emptyChoices,
    absentChoices,
    default: defaultChoice,
    hidden,
    parentChoiceGroup,
    isBuiltIn,
  } = choiceGroup
  const choiceDef = isBuiltIn ? choiceGroup : choicesAll?.[groupName]
  assert(choiceDef)
  const { choices } = choiceDef
  const [selectedChoiceStored, setSelectedChoice] = useCurrentSelection(groupName, defaultChoice)
  const selectedChoice = getAvailableChoice(selectedChoiceStored, choices, absentChoices, defaultChoice)
  const [expanded, setExpanded] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const lastPointerType = useRef<React.PointerEvent['pointerType']>('mouse')

  useEffect(() => {
    if (!expanded) return undefined
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [expanded])

  let [parentSelectedChoice] = useCurrentSelection(parentChoiceGroup?.name ?? '', parentChoiceGroup?.default ?? '')
  let isHidden = hidden
  const setPrevPosition = useRestoreScroll([selectedChoice])

  if (parentChoiceGroup) {
    parentSelectedChoice = getAvailableChoice(
      parentSelectedChoice,
      parentChoiceGroup.choices,
      parentChoiceGroup.absentChoices,
      parentChoiceGroup.default,
    )
    isHidden = !parentChoiceGroup.choices.includes(parentSelectedChoice)
  }
  const isEmptyChoice = (choice: string) => emptyChoices.includes(choice)
  const filteredChoices = choices.filter((choice) => !isEmptyChoice(choice.name))
  const selectedIndex = filteredChoices.findIndex((choice) => choice.name === selectedChoice)

  return (
    <div
      aria-expanded={expanded}
      role="radiogroup"
      className={cls([
        'choice-select__list',
        (isHidden || isEmptyChoice(selectedChoice)) && 'hidden',
        isHovered && 'hovered',
      ])}
      style={{ '--option-height': `${OPTION_HEIGHT}px`, '--choice-count': filteredChoices.length }}
      onPointerDownCapture={(e) => (lastPointerType.current = e.pointerType)}
      onPointerEnter={(e) => {
        lastPointerType.current = e.pointerType
        if (lastPointerType.current !== 'mouse') return
        setExpanded(true)
        setIsHovered(true)
      }}
      onMouseLeave={() => setExpanded(false)}
      onTransitionEnd={() => {
        if (!expanded) setIsHovered(false)
      }}
      onClick={() => {
        if (lastPointerType.current === 'mouse' && !expanded) next()
      }}
      data-choice-group={groupName}
    >
      {filteredChoices.map(({ name: choice, icon, iconMono, iconStyle, iconStyleDropdown }) => (
        <label
          id={`choice-${choice}`}
          key={choice}
          className={`choice-select__option`}
          onClick={(e) => handleOnClick(e, choice)}
        >
          <input
            type="radio"
            className="choice-select__radio sr-only"
            name={`radio-${radioId}`}
            value={choice}
            checked={selectedChoice === choice}
            // Keyboard: arrow keys move the checked radio. The native activation must not reach the label's click
            // handler, which cancels it (mouse cycling).
            onChange={(e) => {
              // Like the mouse path: keep the code block in place while the page's other blocks switch too
              const label = e.currentTarget.closest('label')
              if (label) setPrevPosition(label)
              setSelectedChoice(choice)
            }}
            onClick={(e) => e.stopPropagation()}
          />
          <span className="choice-select__option-content">
            <span className={cls(['choice-select__option-icon', iconMono === true && 'dp-icon-mono'])}>
              {icon !== undefined && icon !== '' && (
                <img src={icon} alt="" aria-hidden="true" style={{ ...iconStyle, ...iconStyleDropdown }} />
              )}
            </span>
            <span className="choice-select__option-label" data-label={choice}>
              {choice}
            </span>
          </span>
        </label>
      ))}
      {/* One outline (8% alpha: stacked copies would darken it), positioned on the selected option (ChoiceGroup.css) */}
      <div className="choice-select__border" />
    </div>
  )

  function next() {
    const nextIndex = (selectedIndex + 1) % filteredChoices.length
    const nextChoice = filteredChoices[nextIndex]
    if (nextChoice) setSelectedChoice(nextChoice.name)
  }
  function handleOnClick(e: React.MouseEvent<HTMLLabelElement, MouseEvent>, choice: string) {
    e.preventDefault()

    if (!expanded) {
      setExpanded(true)
      setIsHovered(true)
      return
    }

    const el = e.currentTarget
    setPrevPosition(el)
    const isSame = selectedChoice === choice
    if (isSame) {
      next()
    } else {
      setSelectedChoice(choice)
    }

    if (lastPointerType.current !== 'mouse') setExpanded(false)
  }
}
