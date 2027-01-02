import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { renameSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { syncMimic } from '../mimicSync/syncMimic'
import { DROPPED_COMMENT, ORPHEUS_FILES, Workspace, type Files } from './mimicSync.fixture'

vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>()
  const mocked = { ...fs, renameSync: vi.fn(fs.renameSync) }
  return { ...mocked, default: mocked }
})

/** Made once, and only copied: no test changes it. */
let template: Workspace
let workspace: Workspace

beforeAll(() => {
  template = Workspace.create()
})

beforeEach(() => {
  workspace = template.copy()
})

afterEach(async () => {
  vi.mocked(renameSync).mockReset()
  workspace.delete()
  // The tests are synchronous from start to end, and between them Vitest gives the worker only
  // microtasks. Without a turn of the event loop the worker does not read the answers of Vitest,
  // and after 60 s the run fails with "Timeout calling onTaskUpdate".
  await new Promise((done) => setImmediate(done))
})

afterAll(() => {
  template.delete()
})

function sync(ref = 'v1.0.0') {
  const { checkout, edgeRoot } = workspace
  return syncMimic({ checkout, ref, edgeRoot })
}

/** Runs the command as `npm run mimic:sync` does, in the Edge folder of the workspace. */
function runCommand(...args: string[]) {
  const jiti = resolve(
    dirname(createRequire(import.meta.url).resolve('jiti/package.json')),
    'lib/jiti-cli.mjs',
  )
  const script = resolve(import.meta.dirname, '../mimicSync.ts')
  return spawnSync(process.execPath, [jiti, script, ...args], {
    cwd: workspace.edgeRoot,
    encoding: 'utf8',
  })
}

function edit(path: string, from: string, to: string): Files {
  const source = ORPHEUS_FILES[path]
  if (!source?.includes(from)) throw new Error(`${path} does not contain ${from}`)
  return { [path]: source.replace(from, () => to) }
}

describe('a successful run', () => {
  it('replaces the old copy with the files of the commit', () => {
    const result = sync()
    const copy = workspace.readCopy()

    expect(Object.keys(copy)).toEqual([
      'messages/en.json',
      'messages/zh-TW.json',
      'mimic/MimicCanvas.vue',
      'mimic/labels.ts',
      'mimic/manifest.json',
      'source.json',
      'styles/alert.css',
      'styles/config.css',
      'styles/mimic-blink.css',
      'styles/mimic.css',
      'styles/pin-value.css',
      'styles/schedule.css',
      'styles/status.css',
      'styles/theme.css',
      'styles/value-band.css',
      'utils/format.ts',
    ])
    expect(result).toMatchObject({ tag: 'v1.0.0', fileCount: 15 })
    expect(Object.keys(workspace.readEdgeSources()).filter((path) => /^\./.test(path))).toEqual([])
  })

  it('works when there is no old copy', () => {
    sync()
    const first = workspace.readCopy()
    workspace.delete()
    workspace = template.copy()
    renameSync(`${workspace.edgeRoot}/src/mimic-core`, `${workspace.edgeRoot}/elsewhere`)

    sync()

    expect(Object.keys(workspace.readCopy())).toEqual(Object.keys(first))
  })

  it('changes only the alias of the imports', () => {
    sync()
    const copy = workspace.readCopy()

    expect(copy['mimic/MimicCanvas.vue']).toBe(
      ORPHEUS_FILES['src/mimic/MimicCanvas.vue']?.replaceAll(
        "'@/utils/format'",
        "'@/mimic-core/utils/format'",
      ),
    )
    expect(copy['mimic/labels.ts']).toBe(ORPHEUS_FILES['src/mimic/labels.ts'])
  })

  it('takes the used messages only, without those of Edge', () => {
    sync()
    const copy = workspace.readCopy()

    expect(JSON.parse(copy['messages/zh-TW.json'] ?? '')).toEqual({
      common: { ok: 'OK' },
      mimic: {
        title: '標題',
        state: { run: 'run', stop: 'stop' },
        palette: { empty: 'empty', notes: { siteNote: 'site', libraryNote: 'library' } },
      },
    })
    expect(JSON.parse(copy['messages/en.json'] ?? '')).toMatchObject({ mimic: { title: 'Title' } })
  })

  it('takes an escaped @ for a text, an Element Plus variable on a class, and other sums', () => {
    workspace.change({
      ...edit('src/i18n/locales/en.ts', "'Title'", `"{'@'}:name and {'@:name'}"`),
      'src/styles/alert.css': '.mimic-card { --el-color-primary: red; }\n',
      'src/utils/format.ts': "export const format = (value: number) => 'mimic-' + (value + 1)\n",
    })
    workspace.commit()
    sync('HEAD')
    const copy = workspace.readCopy()

    expect(JSON.parse(copy['messages/en.json'] ?? '')).toMatchObject({
      mimic: { title: "{'@'}:name and {'@:name'}" },
    })
    expect(copy['styles/alert.css']).toContain('--el-color-primary')
  })

  it('leaves out the named rule of theme.css with its comment, and nothing else', () => {
    sync()

    expect(workspace.readCopy()['styles/theme.css']).toBe(
      ORPHEUS_FILES['src/styles/theme.css']?.replace(
        `${DROPPED_COMMENT}\nbody {\n  color: var(--text-primary);\n}\n\n`,
        '',
      ),
    )
  })

  it('records the source and a checksum for each other file', () => {
    sync()
    const { 'source.json': record, ...files } = workspace.readCopy()

    expect(JSON.parse(record ?? '')).toEqual({
      repository: 'pili2026/orpheus',
      commit: expect.stringMatching(/^[0-9a-f]{40}$/),
      tag: 'v1.0.0',
      committedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/),
      packages: ['vue', '@vue-flow/core'],
      droppedRule: {
        file: 'theme.css',
        selector: 'body',
        declaration: 'color: var(--text-primary)',
      },
      files: Object.fromEntries(
        Object.entries(files).map(([path, content]) => [
          path,
          createHash('sha256').update(content).digest('hex'),
        ]),
      ),
    })
  })

  it('gives the same bytes on a second run', () => {
    sync()
    const first = workspace.readCopy()
    sync()
    expect(workspace.readCopy()).toEqual(first)
  })

  it('does not copy an uncommitted change', () => {
    sync()
    const committed = workspace.readCopy()
    workspace.change({
      'src/utils/format.ts': 'export const format = 1\n',
      'src/mimic/Untracked.vue': '<template><p /></template>\n',
    })
    sync()
    expect(workspace.readCopy()).toEqual(committed)
  })

  it('does not depend on CRLF in the working tree', () => {
    sync()
    const first = workspace.readCopy()
    workspace.git('config', 'core.autocrlf', 'true')
    workspace.change(
      Object.fromEntries(
        Object.entries(ORPHEUS_FILES).map(([path, text]) => [path, text.replaceAll('\n', '\r\n')]),
      ),
    )
    sync()
    expect(workspace.readCopy()).toEqual(first)
  })

  it('writes LF for a file that was committed with CRLF', () => {
    const text = ORPHEUS_FILES['src/utils/format.ts'] ?? ''
    workspace.change({ 'src/utils/format.ts': text.replaceAll('\n', '\r\n') })
    workspace.commit()
    sync('HEAD')
    expect(workspace.readCopy()['utils/format.ts']).toBe(text)
  })
})

describe('the command', () => {
  it('records null and warns for a commit without a version tag', () => {
    workspace.change({ 'src/utils/format.ts': 'export const format = 1\n' })
    workspace.commit()
    workspace.git('tag', '--no-sign', 'AT-1')

    const { status, stderr } = runCommand(workspace.checkout, 'AT-1')

    expect(status).toBe(0)
    expect(stderr).toContain('has no version tag')
    expect(JSON.parse(workspace.readCopy()['source.json'] ?? '')).toMatchObject({ tag: null })
  })

  it('does not warn for a tagged commit', () => {
    const { status, stdout, stderr } = runCommand(workspace.checkout, 'v1.0.0')
    expect({ status, stderr }).toEqual({ status: 0, stderr: '' })
    expect(stdout).toContain('v1.0.0, 15 files, 7 messages per language')
  })

  it('shows the cause and fails for a ref that does not exist', () => {
    const before = workspace.readEdgeSources()
    const { status, stderr } = runCommand(workspace.checkout, 'v9.9.9')
    expect(status).toBe(1)
    expect(stderr).toContain('v9.9.9')
    expect(workspace.readEdgeSources()).toEqual(before)
  })

  it('shows how to call it when an argument is missing', () => {
    const { status, stderr } = runCommand(workspace.checkout)
    expect(status).toBe(1)
    expect(stderr).toContain('usage: npm run mimic:sync')
  })
})

describe('a refused source leaves the old copy unchanged', () => {
  const CANVAS = 'src/mimic/MimicCanvas.vue'
  const LABELS = 'src/mimic/labels.ts'
  const THEME = 'src/styles/theme.css'
  const ZH = 'src/i18n/locales/zh-TW.ts'
  const EN = 'src/i18n/locales/en.ts'
  const append = (path: string, text: string): Files => ({ [path]: ORPHEUS_FILES[path] + text })

  const CASES: [name: string, change: Record<string, string | null>, message: string][] = [
    // Imports
    [
      'computed import()',
      append(LABELS, 'export const load = (n: string) => import(n)'),
      'import(n)',
    ],
    ['import.meta.glob', append(LABELS, "export const a = import.meta.glob('./*')"), 'glob'],
    ['require', append(LABELS, "export const a = require('vue')"), "require('vue')"],
    ['import = require', append(LABELS, "import a = require('vue')"), "require('vue')"],
    ['declare module', append(LABELS, "declare module 'vue' {}"), "declare module 'vue'"],
    ['a reference comment', { [LABELS]: '/// <reference types="node" />\n' }, '/// node'],
    ['an alias in another string', append(LABELS, "export const a = '@/utils/format'"), '@/utils'],
    ['a block with src', edit(CANVAS, '<style>', '<style src="./a.css">'), './a.css'],
    ['another style language', edit(CANVAS, '<style>', '<style lang="scss">'), 'scss'],
    ['an unknown block', append(CANVAS, '<i18n>{}</i18n>'), '<i18n>'],
    ['an asset in a template', edit(CANVAS, '<p>', '<img src="./a.png" /><p>'), './a.png'],
    [
      'an address in a template',
      edit(CANVAS, '<p>', '<img src="https://a.b/c" /><p>'),
      'https://a.b/c',
    ],
    [
      'an asset in a style',
      append('src/styles/alert.css', '.a { mask: url(./a.svg); }'),
      './a.svg',
    ],
    [
      'a relative style import',
      edit(CANVAS, "@import '@vue-flow/core/", "@import './"),
      './dist/style.css',
    ],
    ['a style import by url()', edit(CANVAS, "@import '", "@import url('a.css') '"), '@import url'],
    ['a kind of file it does not know', { 'src/mimic/a.svg': '<svg />' }, 'src/mimic/a.svg'],
    [
      'an alias outside the copy',
      edit(LABELS, '../utils/format', '@/stores/site'),
      '@/stores/site',
    ],
    ['a path outside the copy', edit(LABELS, '../utils/format', '../api/client'), '../api/client'],
    ['a type from outside', append(LABELS, "export type A = import('@/a').A"), '@/a'],
    ['a package not in the manifest', edit(LABELS, '../utils/format', 'axios'), 'manifest'],
    // Messages
    [
      'a text that differs from Edge',
      edit('src/i18n/locales/en.ts', "'Cancel'", "'Abort'"),
      'common.cancel',
    ],
    [
      'a key without Chinese',
      edit('src/i18n/locales/zh-TW.ts', "title: '標題',", ''),
      'zh-TW text for mimic.title',
    ],
    [
      'a key without English',
      edit('src/i18n/locales/en.ts', "title: 'Title',", ''),
      'en text for mimic.title',
    ],
    ['a key in no language', edit(CANVAS, 'mimic.title', 'mimic.name'), 'mimic.name'],
    ['a pattern without a match', edit(CANVAS, '`mimic.state.', '`mimic.mode.'), 'mimic.mode.'],
    ['a table value without a match', edit(CANVAS, "'siteNote'", "'noNote'"), 'NOTES[scope]'],
    ['a pattern that starts unknown', edit(CANVAS, '`mimic.state.$', '`$'), 'cannot tell'],
    [
      'a key put together with +',
      append(LABELS, "export const a = (b: string) => 'mimic.' + b"),
      'mimic.',
    ],
    [
      'a text that is no string',
      edit('src/i18n/locales/en.ts', "'Title'", 'title()'),
      'mimic.title',
    ],
    [
      'another namespace for a child',
      edit(CANVAS, '<p>', '<Child i18n-namespace="mimic.state" /><p>'),
      'hands the message namespace "mimic.state"',
    ],
    [
      'two namespaces',
      {
        'src/mimic/Other.vue':
          '<script setup lang="ts">\nconst props = withDefaults(defineProps<{ i18nNamespace?: string }>(), { i18nNamespace: \'mimic.state\' })\n</script>\n',
      },
      'more than one message namespace',
    ],
    [
      'an item of a list',
      {
        ...edit(CANVAS, 'mimic.title', 'mimic.steps[0]'),
        ...edit(ZH, 'unused:', "steps: ['一'], unused:"),
        ...edit(EN, 'unused:', "steps: ['one'], unused:"),
      },
      'mimic.steps[0] is an item of a list',
    ],
    [
      'a + in t()',
      edit(CANVAS, "t('mimic.title')", "t('mimic' + '.' + state)"),
      "MimicCanvas.vue: cannot tell which messages 'mimic' + '.' + _ctx.state names",
    ],
    [
      'a + in te() behind ( ) and ? :',
      append(LABELS, "export const a = (b: string) => te((b ? 'common.ok' : (b + 'c')))"),
      "b + 'c' names",
    ],
    [
      'a + in tm()',
      append(LABELS, 'export const a = (b: string, c: string) => tm(b + c)'),
      'b + c names',
    ],
    [
      'a + that starts like a key outside t()',
      append(LABELS, "export const a = (b: string) => 'mimic.state' + '.' + b"),
      "labels.ts: cannot tell which messages 'mimic.state' + '.' + b names",
    ],
    [
      'a + with the root of the keys on its own',
      append(LABELS, "export const a = (b: string) => 'mimic' + ('.' + b)"),
      "'mimic' + ('.' + b) names",
    ],
    [
      'a start of keys without +',
      append(LABELS, "export const a = (b: string) => 'mimic.'.concat(b)"),
      'start with "mimic."',
    ],
    [
      'a link in the Chinese text',
      edit(ZH, "'標題'", "'@:mimic.unused'"),
      'message mimic.title links to another message in zh-TW: "@:mimic.unused"',
    ],
    [
      'a link in the English text',
      edit(EN, "'Title'", "'The @.upper:mimic.unused'"),
      'mimic.title links to another message in en',
    ],
    [
      'a link with parentheses',
      edit(EN, "'Title'", "'The @:(mimic.unused)'"),
      'mimic.title links to another message in en',
    ],
    // Styles
    [
      'no named rule',
      edit(THEME, 'body {\n  color: var(--text-primary);\n}', ''),
      'exactly one rule',
    ],
    [
      'another declaration',
      edit(THEME, 'color: var(--text-primary)', 'color: red'),
      'exactly one rule',
    ],
    ['one more declaration', edit(THEME, 'body {', 'body {\n  margin: 0;'), 'exactly one rule'],
    ['another selector', edit(THEME, 'body {', 'html {'), 'exactly one rule'],
    [
      'the named rule twice',
      append(THEME, 'body { color: var(--text-primary); }'),
      'exactly one rule',
    ],
    ['a second rule on body', append(THEME, 'body { margin: 0; }'), '"body"'],
    [
      'the rule in another file',
      append('src/styles/alert.css', 'body { color: red; }'),
      'alert.css: "body"',
    ],
    ['a bare element', append('src/styles/alert.css', '.a, button { color: red; }'), '"button"'],
    [
      'an element behind the page state',
      append('src/styles/alert.css', 'html.dark p { color: red; }'),
      '"html.dark p"',
    ],
    [
      'an Element Plus class',
      append('src/styles/alert.css', '.el-button { color: red; }'),
      '.el-button',
    ],
    ['a property on :root', append('src/styles/alert.css', ':root { color: red; }'), 'color'],
    ['a font', append('src/styles/alert.css', "@font-face { font-family: 'a'; }"), '@font-face'],
    [
      'a bare element in a component',
      edit(CANVAS, '.mimic-canvas dt', 'dt'),
      'MimicCanvas.vue: "dt"',
    ],
    [
      'a global selector in a scoped style',
      append(CANVAS, '<style scoped>\n:global(p) { top: 0; }\n</style>'),
      ':global',
    ],
    [
      'an Element Plus variable on :root',
      append('src/styles/alert.css', ':root { --el-color-primary: red; }'),
      'alert.css: ":root" sets --el-color-primary of Element Plus',
    ],
    [
      'an Element Plus variable on html.dark',
      append('src/styles/alert.css', 'html.dark { --el-color-primary: red; }'),
      '"html.dark" sets --el-color-primary',
    ],
    [
      'an import in a style file',
      append('src/styles/alert.css', "@import '@vue-flow/core/dist/style.css';"),
      'alert.css: @import "@vue-flow/core/dist/style.css" is not copied',
    ],
    // The source itself
    ['no manifest', { 'src/mimic/manifest.json': null }, 'src/mimic/manifest.json'],
    ['a general file that is missing', { 'src/utils/format.ts': null }, 'src/utils/format.ts'],
    ['a missing style file', { 'src/styles/status.css': null }, 'src/styles/status.css'],
  ]

  it.each(CASES)('%s', (_name, change, message) => {
    workspace.change(change)
    workspace.commit()
    const before = workspace.readEdgeSources()

    expect(() => sync('HEAD')).toThrow(message)
    expect(workspace.readEdgeSources()).toEqual(before)
  })

  it('a package that Edge does not have', () => {
    workspace.changeEdge({ 'package.json': JSON.stringify({ dependencies: { vue: '3' } }) })
    const before = workspace.readEdgeSources()

    expect(() => sync()).toThrow(
      'src/mimic/MimicCanvas.vue: Edge does not have the package of "@vue-flow/core/dist/style.css"',
    )
    expect(workspace.readEdgeSources()).toEqual(before)
  })

  it('a message where Edge has a group of messages', () => {
    workspace.changeEdge({
      'src/i18n/locales/en.ts': "export default { mimic: { title: { long: 'Title' } } }",
    })
    const before = workspace.readEdgeSources()

    expect(() => sync()).toThrow('mimic.title.long')
    expect(workspace.readEdgeSources()).toEqual(before)
  })
})

describe('a replacement that fails half way', () => {
  const failOnRename = async (...failing: number[]): Promise<void> => {
    const actual = await vi.importActual<typeof import('node:fs')>('node:fs')
    let count = 0
    vi.mocked(renameSync).mockImplementation((from, to) => {
      count += 1
      if (failing.includes(count)) throw new Error(`rename ${count} failed`)
      actual.renameSync(from, to)
    })
  }

  it.each([1, 2])('leaves the old copy when rename %i fails', async (failing) => {
    const before = workspace.readEdgeSources()
    await failOnRename(failing)
    expect(() => sync()).toThrow(`rename ${failing} failed`)
    expect(workspace.readEdgeSources()).toEqual(before)
  })

  it('says where the old copy is when it cannot be put back', async () => {
    const before = workspace.readCopy()
    await failOnRename(2, 3)
    expect(() => sync()).toThrow(/its old copy is now in .*\.mimic-core-\w+.old$/)

    const kept = Object.entries(workspace.readEdgeSources())
      .filter(([path]) => /^\.mimic-core-\w+\/old\//.test(path))
      .map(([path, content]) => [path.replace(/^.*?\/old\//, ''), content])
    expect(Object.fromEntries(kept)).toEqual(before)
  })
})
