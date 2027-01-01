export { highlighterTheme }

import githubLight from 'shiki/themes/github-light-default.mjs'
import githubDark from 'shiki/themes/github-dark-default.mjs'
import type { ThemeRegistration } from 'shiki'
import { assert } from '../utils/assert.js'

const hexColorRe = /^([0-9a-f]{3}|[0-9a-f]{6})$/i

// The surfaces code text sits on (keep in sync with src/css/tokens.css): the well (`--dp-color-code-bg`), and the well
// under the tint of highlighted lines and of diff lines (`--dp-color-code-highlight`, `--dp-color-diff-*-bg`)
const codeBackgrounds = {
  light: { well: '#ebebe9', highlighted: '#e0e0de', diffAdd: '#e1f0e6', diffRemove: '#fce4e2' },
  dark: { well: '#111317', highlighted: '#24262a', diffAdd: '#15281e', diffRemove: '#3f1f21' },
}

// GitHub's themes, with every token color adjusted (hue kept) to be readable on all of these surfaces: WCAG AA (4.5:1).
// Both are emitted as CSS variables (--shiki-light / --shiki-dark), see src/css/code.css
const highlighterTheme = {
  light: withContrast({
    theme: githubLight,
    name: 'docpress-light',
    backgrounds: codeBackgrounds.light,
    towards: '#000000',
  }),
  dark: withContrast({
    theme: githubDark,
    name: 'docpress-dark',
    backgrounds: codeBackgrounds.dark,
    towards: '#ffffff',
  }),
}

function withContrast({
  theme,
  name,
  backgrounds,
  towards,
}: {
  theme: ThemeRegistration
  name: string
  backgrounds: Record<string, string> & { well: string }
  towards: string
}): ThemeRegistration {
  const adjust = (color: string | undefined) =>
    color !== undefined && color !== '' ? ensureContrast(color, Object.values(backgrounds), towards) : color
  const foreground = adjust(theme.colors?.['editor.foreground'])
  assert(foreground !== undefined)
  return {
    ...theme,
    name,
    colors: {
      ...theme.colors,
      'editor.background': backgrounds.well,
      'editor.foreground': foreground,
    },
    tokenColors: theme.tokenColors?.map((tokenColor) => ({
      ...tokenColor,
      settings: { ...tokenColor.settings, foreground: adjust(tokenColor.settings.foreground) },
    })),
  }
}

// Mixes `color` towards black (light theme) / white (dark theme) until it reaches 4.5:1 on every background
function ensureContrast(color: string, backgrounds: string[], towards: string): string {
  const rgb = parseHex(color)
  if (!rgb) return color
  const bgs = backgrounds.map(parseHexOrThrow)
  const target = parseHexOrThrow(towards)
  for (let amount = 0; amount <= 1; amount += 0.01) {
    const mixed: Rgb = [
      rgb[0] + (target[0] - rgb[0]) * amount,
      rgb[1] + (target[1] - rgb[1]) * amount,
      rgb[2] + (target[2] - rgb[2]) * amount,
    ]
    if (bgs.every((bg) => contrast(mixed, bg) >= 4.5)) return toHex(mixed)
  }
  return towards
}

type Rgb = [number, number, number]
function parseHexOrThrow(color: string): Rgb {
  const rgb = parseHex(color)
  assert(rgb !== null, { color })
  return rgb
}
function parseHex(color: string): Rgb | null {
  // `#rgb`, `#rrggbb` (colors with an alpha channel are kept as is)
  const hex = color.replace('#', '')
  if (!hexColorRe.test(hex)) return null
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)]
}
function toHex(rgb: Rgb): string {
  return '#' + rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')
}
function toLinearChannel(channel: number): number {
  const s = channel / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
function luminance([r, g, b]: Rgb): number {
  return 0.2126 * toLinearChannel(r) + 0.7152 * toLinearChannel(g) + 0.0722 * toLinearChannel(b)
}
function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a)
  const lb = luminance(b)
  const l1 = Math.max(la, lb)
  const l2 = Math.min(la, lb)
  return (l1 + 0.05) / (l2 + 0.05)
}
