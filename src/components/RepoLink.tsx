export { RepoLink }

import React from 'react'
import { usePageContext } from '../utils/usePageContext.js'
import { formatRepoHref } from '../utils/getRepoHref.js'

function RepoLink({ path, text }: { path: string; text?: string | React.ReactNode }) {
  const { github } = usePageContext().globalContext.config.docpress
  return <a href={formatRepoHref(github, path)}>{text ?? path}</a>
}
