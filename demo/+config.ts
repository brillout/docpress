export { config }

import type { Config } from 'vike/types'
import docpress from '@gemstack/docpress/config'

const config = {
  extends: docpress,
} satisfies Config
