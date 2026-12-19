export { RepoLink }

import React from 'react'
import { usePageContext } from '../utils/usePageContext.js'
import { formatRepoHref } from '../utils/getRepoHref.js'

function RepoLink({ path, text }: { path: string; text?: string | React.ReactNode }) {
  const label = text ?? path
  const href = getRepoHref(path)
  return <a href={href}>{label}</a>
}

function getRepoHref(path: string, editMode = false) {
  const pageContext = usePageContext()
  const { github } = pageContext.globalContext.config.docpress
  return formatRepoHref(github, path, editMode)
}
