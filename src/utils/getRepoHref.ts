export { formatRepoHref }

function formatRepoHref(github: string, path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const viewMode = normalizedPath.endsWith('/') ? 'tree' : 'blob'
  return `${github}/${viewMode}/main${normalizedPath}`
}
