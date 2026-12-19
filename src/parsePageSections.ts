export { parsePageSections }
export { extractPageSections }
export type { PageSection }

import type { PluginOption } from 'vite'
import { assert } from './utils/assert.js'
import { determineSectionUrlHash } from './utils/determineSectionUrlHash.js'
import os from 'os'

type PageSection = {
  pageSectionTitle: string
  pageSectionId: string | null
  pageSectionLevel: number
}

function parsePageSections(): PluginOption {
  return {
    name: '@brillout/docpress:parsePageSections',
    enforce: 'pre',
    transform: async (code: string, id: string) => {
      if (!id.endsWith('+Page.mdx')) {
        return
      }
      const codeNew = transform(code)
      return codeNew
    },
  }
}

function transform(code: string) {
  const { codeNew, pageSections } = extractPageSections(code)
  return `${codeNew}\n\nexport const pageSectionsExport = ${JSON.stringify(pageSections)};\n`
}

/** Replaces the Markdown headings with HTML headings (with their `id`) and returns them as page sections — also used by `$ docpress lint` */
function extractPageSections(code: string) {
  const pageSections: PageSection[] = []
  let isCodeBlock = false
  const entries: (string | ParsedHeadingLine)[] = []
  const usedIds = new Set<string>()

  for (const line of code.split('\n')) {
    // Skip code blocks, e.g.
    // ~~~md
    // # Markdown Example
    // Bla
    // ~~~
    if (line.startsWith('~~~') || line.startsWith('```')) {
      isCodeBlock = !isCodeBlock
      entries.push(line)
      continue
    }
    if (
      isCodeBlock ||
      !line.startsWith('#')
      /* TO-DO/eventually: implement.
      && !line.startsWith('<h2')
      */
    ) {
      entries.push(line)
      continue
    }
    const parsed = parseHeadingLine(line)
    if (parsed.customAnchor !== null) {
      const customId = determineSectionUrlHash(parsed.customAnchor)
      if (customId !== null) usedIds.add(customId)
    }
    entries.push(parsed)
  }

  const codeNew = entries
    .map((entry) => {
      if (typeof entry === 'string') return entry
      const { pageSectionId, pageSectionLevel, pageSectionTitle, headingHtml } = buildPageSection(entry, usedIds)
      pageSections.push({ pageSectionId, pageSectionLevel, pageSectionTitle })
      return headingHtml
    })
    .join('\n')
  return { codeNew, pageSections }
}

type ParsedHeadingLine = {
  pageSectionLevel: number
  pageSectionTitle: string
  customAnchor: string | null
}

function parseHeadingLine(line: string): ParsedHeadingLine {
  const [lineBegin, ...lineWords] = line.split(' ')
  assert(lineBegin!.split('#').join('') === '', { line, lineWords })
  const pageSectionLevel = lineBegin!.length

  const titleMdx = lineWords.join(' ')
  assert(!titleMdx.startsWith(' '), { line, lineWords })
  assert(titleMdx, { line, lineWords })

  // Support custom anchor: `## Some Title{#custom-anchor}`
  const customAnchor = /(?<={#).*(?=})/g.exec(titleMdx)?.[0] ?? null
  const pageSectionTitle = customAnchor !== null ? titleMdx.replace(/{#.*}/g, '') : titleMdx
  return { pageSectionLevel, pageSectionTitle, customAnchor }
}

function buildPageSection(
  { pageSectionLevel, pageSectionTitle, customAnchor }: ParsedHeadingLine,
  usedIds: Set<string>,
): PageSection & { headingHtml: string } {
  const baseId = determineSectionUrlHash(customAnchor ?? pageSectionTitle)
  let pageSectionId: string | null
  if (baseId === null) {
    pageSectionId = null
  } else if (customAnchor !== null) {
    pageSectionId = baseId
  } else if (!usedIds.has(baseId)) {
    pageSectionId = baseId
    usedIds.add(baseId)
  } else {
    let suffix = 2
    while (usedIds.has(`${baseId}-${suffix}`)) suffix++
    pageSectionId = `${baseId}-${suffix}`
    usedIds.add(pageSectionId)
  }

  const titleParsed = parseMarkdownMini(pageSectionTitle)
  assert(pageSectionId === null || pageSectionId.length > 0)
  const headingId = pageSectionId === null ? '' : ` id="${pageSectionId}"`
  const headingHtml = `<h${pageSectionLevel}${headingId}>${titleParsed}</h${pageSectionLevel}>`

  return { pageSectionLevel, pageSectionTitle, pageSectionId, headingHtml }
}

function parseMarkdownMini(titleMarkdown: string): string {
  type Part = { nodeType: 'text' | 'code'; content: string }
  const parts: Part[] = []
  let current: Part | undefined
  titleMarkdown.split('').forEach((letter) => {
    if (letter === '`') {
      if (current?.nodeType === 'code') {
        // </code>
        parts.push(current)
        current = undefined
      } else {
        // <code>
        if (current) {
          parts.push(current)
        }
        current = { nodeType: 'code', content: '' }
      }
    } else {
      if (!current) {
        current = { nodeType: 'text', content: '' }
      }
      current.content += letter
    }
  })
  if (current) {
    parts.push(current)
  }

  const titleHtml = parts
    .map((part) => {
      if (part.nodeType === 'code') {
        return `<code>${serializeText(part.content)}</code>`
      } else {
        assert(part.nodeType === 'text', { parts })
        return serializeText(part.content)
      }
    })
    .join('')

  return titleHtml

  function serializeText(text: string) {
    let textEscaped = text.split("'").join("\\'")
    // https://github.com/brillout/docpress/pull/2
    if (isWindows()) {
      textEscaped = textEscaped.replace(/\r/, '')
    }
    return `{'${textEscaped}'}`
  }
}

function isWindows() {
  return os.platform() === 'win32'
}
