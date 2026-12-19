export { formatRepoHref }

function formatRepoHref(github: string, path: string, editMode = false): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const viewMode = normalizedPath.endsWith('/') && !editMode ? 'tree' : 'blob'
  const baseHref = `${github}/${viewMode}/main${normalizedPath}`
  return editMode ? `${baseHref}?plain=1` : baseHref
}
