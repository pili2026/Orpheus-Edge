import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseCodeFile, type CodeFile } from './codeFile'
import { openCommit, type SourceCommit } from './gitSource'
import { rewriteImports } from './imports'
import { readLocale, type Messages } from './localeFile'
import { LANGUAGES, selectMessages, toMessageJson, type PerLanguage } from './messages'
import { replaceFolder } from './replaceFolder'
import { checkComponentStyles, DROPPED_RULE, prepareStyleFile, STYLE_FILES } from './styles'

const REPOSITORY = 'pili2026/orpheus'
const MANIFEST = 'src/mimic/manifest.json'

export interface SyncOptions {
  checkout: string
  ref: string
  edgeRoot: string
}

export interface SyncResult {
  commit: string
  /** null: no version tag points at the commit. */
  tag: string | null
  fileCount: number
  messageCount: number
}

interface Manifest {
  generalFiles: string[]
  packages: string[]
}

/** Nothing is written before every step that can refuse the source has passed. */
export function syncMimic({ checkout, ref, edgeRoot }: SyncOptions): SyncResult {
  const source = openCommit(checkout, ref)
  const manifest = readManifest(source)
  const codeFiles = readCodeFiles(source, manifest)

  const code = rewriteImports(codeFiles, {
    manifestPackages: manifest.packages,
    edgePackages: readEdgePackages(edgeRoot),
  })
  checkComponentStyles(codeFiles)
  const styles = STYLE_FILES.map((name) =>
    prepareStyleFile(name, source.read(`src/styles/${name}`)),
  )
  const messages = selectMessages(codeFiles, {
    orpheus: readLocales((path) => source.read(path)),
    edge: readLocales((path) => readFileSync(join(edgeRoot, path), 'utf8')),
  })

  const files = collectFiles([
    ...code,
    { path: 'mimic/manifest.json', content: source.read(MANIFEST) },
    ...styles,
    ...LANGUAGES.map((language) => ({
      path: `messages/${language}.json`,
      content: toMessageJson(messages[language]),
    })),
  ])
  const record = describeSource(source, manifest, files)

  replaceFolder(join(edgeRoot, 'src/mimic-core'), new Map([...files, ['source.json', record]]))
  return {
    commit: source.commit,
    tag: source.tag,
    fileCount: files.size,
    messageCount: Object.keys(messages['zh-TW']).length,
  }
}

function readManifest(source: SourceCommit): Manifest {
  const manifest: unknown = JSON.parse(source.read(MANIFEST))
  if (!isManifest(manifest)) throw new Error(`${MANIFEST}: generalFiles or packages is not a list`)
  return manifest
}

function isManifest(value: unknown): value is Manifest {
  return (
    typeof value === 'object' &&
    value !== null &&
    'generalFiles' in value &&
    isStringList(value.generalFiles) &&
    'packages' in value &&
    isStringList(value.packages)
  )
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function readCodeFiles(source: SourceCommit, manifest: Manifest): CodeFile[] {
  const mimicFiles = source.list('src/mimic').filter((path) => path !== MANIFEST)
  return [...mimicFiles, ...manifest.generalFiles].map((path) =>
    parseCodeFile(path, source.read(path)),
  )
}

function readEdgePackages(edgeRoot: string): string[] {
  const manifest: unknown = JSON.parse(readFileSync(join(edgeRoot, 'package.json'), 'utf8'))
  if (
    typeof manifest !== 'object' ||
    manifest === null ||
    !('dependencies' in manifest) ||
    typeof manifest.dependencies !== 'object' ||
    manifest.dependencies === null
  ) {
    throw new Error('package.json of Edge has no dependencies')
  }
  return Object.keys(manifest.dependencies)
}

function readLocales(read: (path: string) => string): PerLanguage<Messages> {
  const readLanguage = (language: string): Messages => {
    const path = `src/i18n/locales/${language}.ts`
    return readLocale(path, read(path))
  }
  return { 'zh-TW': readLanguage('zh-TW'), en: readLanguage('en') }
}

function collectFiles(entries: { path: string; content: string }[]): Map<string, string> {
  const files = new Map<string, string>()
  for (const { path, content } of entries) {
    if (files.has(path)) throw new Error(`src/mimic-core/${path} would be written twice`)
    files.set(path, content)
  }
  return new Map([...files].sort(([a], [b]) => (a < b ? -1 : 1)))
}

/** Holds nothing about the run itself: a second run from the same commit gives the same bytes. */
function describeSource(
  source: SourceCommit,
  manifest: Manifest,
  files: Map<string, string>,
): string {
  const record = {
    repository: REPOSITORY,
    commit: source.commit,
    tag: source.tag,
    committedAt: source.committedAt,
    packages: manifest.packages,
    droppedRule: DROPPED_RULE,
    files: Object.fromEntries([...files].map(([path, content]) => [path, sha256(content)])),
  }
  return `${JSON.stringify(record, null, 2)}\n`
}

function sha256(content: string): string {
  return createHash('sha256').update(content, 'utf8').digest('hex')
}
