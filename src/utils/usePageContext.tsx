export { PageContextProvider }
export { usePageContext }

import React, { useContext } from 'react'
import type { PageContext } from 'vike/types'
import { assert } from './assert.js'
import { getGlobalObject } from './getGlobalObject.js'

const globalObject = getGlobalObject('usePageContext.ts', {
  Ctx: React.createContext<PageContext | undefined>(undefined),
})

function usePageContext(): PageContext {
  const pageContext = useContext(globalObject.Ctx)
  assert(pageContext !== undefined)
  return pageContext
}

function PageContextProvider({
  pageContext,
  children,
}: {
  pageContext: PageContext
  children: React.ReactNode
}) {
  const { Ctx } = globalObject
  return <Ctx.Provider value={pageContext}>{children}</Ctx.Provider>
}
