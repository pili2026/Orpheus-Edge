import { spawnSync } from 'node:child_process'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { STYLE_FILES } from '../mimicSync/styles'

export type Files = Record<string, string>

export const DROPPED_COMMENT = '/* The text colour of every page. */'

/** A small Orpheus with one of each thing the script copies. */
export const ORPHEUS_FILES: Files = {
  'src/mimic/manifest.json': JSON.stringify({
    generalFiles: ['src/utils/format.ts'],
    packages: ['vue', '@vue-flow/core'],
  }),
  'src/mimic/MimicCanvas.vue': `<template>
  <svg :fill="'url(#dots)'"><use href="#dot" /></svg>
  <p>{{ t('mimic.title') }} {{ t(\`mimic.state.\${state}\`) }}</p>
  <p>{{ t(\`\${i18nNamespace}.empty\`) }}</p>
  <Child :i18n-namespace="i18nNamespace" />
</template>

<script setup lang="ts">
// The store is in @/stores/topology.
import { computed } from 'vue'
import type { Point } from '@/utils/format'
import { format } from '@/utils/format'
import { LABELS } from './labels'

const props = withDefaults(defineProps<{ state: string; i18nNamespace?: string }>(), {
  i18nNamespace: 'mimic.palette',
})
const NOTES: Record<string, string> = { site: 'siteNote', library: 'libraryNote' }
const ns = computed(() => \`\${props.i18nNamespace}.notes\`)
const note = (scope: string): string => t(\`\${ns.value}.\${NOTES[scope]}\`)
</script>

<style>
@import '@vue-flow/core/dist/style.css';
.mimic-canvas dt { color: var(--text-primary); }
</style>
`,
  'src/mimic/labels.ts': `export { format } from '../utils/format'
export const LABELS = { ok: 'common.ok', cancel: 'common.cancel' }
export const isDev = import.meta.env.DEV
`,
  'src/utils/format.ts': `export interface Point { x: number }
export const format = (value: number): string => String(value)
`,
  'src/i18n/locales/zh-TW.ts': locale('標題', '取消'),
  'src/i18n/locales/en.ts': locale('Title', 'Cancel'),
  ...Object.fromEntries(
    STYLE_FILES.map((name) => [`src/styles/${name}`, ':root {\n  --alert: red;\n}\n']),
  ),
  'src/styles/mimic-blink.css': `@media (prefers-reduced-motion: no-preference) {
  html[data-phase='off'] .mimic-blink { opacity: 0; }
}
`,
  'src/styles/theme.css': `:root {
  --text-primary: black;
}

${DROPPED_COMMENT}
body {
  color: var(--text-primary);
}

html.dark {
  --text-primary: white;
}
`,
}

function locale(title: string, cancel: string): string {
  return `export default {
  common: { ok: 'OK', cancel: '${cancel}' },
  mimic: {
    title: '${title}',
    unused: 'unused',
    state: { run: 'run', stop: 'stop' },
    palette: {
      empty: 'empty',
      notes: { siteNote: 'site', libraryNote: 'library', orphan: 'orphan' },
    },
  },
}
`
}

const EDGE_FILES: Files = {
  'package.json': JSON.stringify({ dependencies: { vue: '3', '@vue-flow/core': '1' } }),
  'src/i18n/locales/zh-TW.ts': `const zhTW = { common: { cancel: '取消' } }\nexport default zhTW\n`,
  'src/i18n/locales/en.ts': `const en = { common: { cancel: 'Cancel' } }\nexport default en\n`,
  'src/mimic-core/source.json': 'the old copy',
  'src/mimic-core/mimic/Removed.vue': 'a file that the new copy does not have',
}

/** An Orpheus repository and an Edge folder in a temporary folder of their own. */
export class Workspace {
  private readonly root = mkdtempSync(join(tmpdir(), 'mimic-sync-'))
  readonly checkout = join(this.root, 'orpheus')
  readonly edgeRoot = join(this.root, 'edge')

  private constructor() {}

  /** Writes both folders and makes the repository, which takes several calls of git. */
  static create(): Workspace {
    const workspace = new Workspace()
    writeFiles(workspace.edgeRoot, EDGE_FILES)
    writeFiles(workspace.checkout, ORPHEUS_FILES)
    // No hooks of a template: they are more files to copy than the repository itself.
    workspace.git('init', '--quiet', '--template=')
    workspace.git('config', 'user.name', 'Spec')
    workspace.git('config', 'user.email', 'spec@example.com')
    workspace.git('config', 'commit.gpgsign', 'false')
    workspace.git('config', 'core.autocrlf', 'false')
    workspace.git('config', 'maintenance.auto', 'false')
    workspace.commit()
    workspace.git('tag', '--no-sign', 'v1.0.0')
    return workspace
  }

  /** A copy in a folder of its own: a change in one of the two does not reach the other. */
  copy(): Workspace {
    const workspace = new Workspace()
    cpSync(this.root, workspace.root, { recursive: true })
    return workspace
  }

  /** Changes files of Orpheus in its working tree; null deletes one. */
  change(files: Record<string, string | null>): void {
    for (const [path, content] of Object.entries(files)) {
      if (content === null) rmSync(join(this.checkout, path))
      else writeFiles(this.checkout, { [path]: content })
    }
  }

  commit(): void {
    this.git('add', '--all')
    this.git('commit', '--quiet', '--message', 'change')
  }

  changeEdge(files: Files): void {
    writeFiles(this.edgeRoot, files)
  }

  /** Every file below `src/` of Edge, so a file left over by the script shows too. */
  readEdgeSources(): Files {
    return readFiles(join(this.edgeRoot, 'src'))
  }

  readCopy(): Files {
    return readFiles(join(this.edgeRoot, 'src/mimic-core'))
  }

  git(...args: string[]): void {
    const { status, stderr } = spawnSync('git', ['-C', this.checkout, ...args], {
      encoding: 'utf8',
    })
    if (status !== 0) throw new Error(stderr)
  }

  delete(): void {
    rmSync(this.root, { recursive: true, force: true })
  }
}

function writeFiles(folder: string, files: Files): void {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true })
    writeFileSync(join(folder, path), content)
  }
}

function readFiles(folder: string): Files {
  const files = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
  return Object.fromEntries(
    files
      .map((file) => [
        file.slice(folder.length + 1).replaceAll('\\', '/'),
        readFileSync(file, 'utf8'),
      ])
      .toSorted(),
  )
}
