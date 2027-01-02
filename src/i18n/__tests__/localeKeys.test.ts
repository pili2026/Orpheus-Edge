import { afterEach, describe, expect, it, vi } from 'vitest'
import ts from 'typescript'
import { parse } from 'vue/compiler-sfc'
import { createI18n } from 'vue-i18n'
import en from '@/i18n/locales/en'
import zhTW from '@/i18n/locales/zh-TW'
import type {
  DetailLabel,
  DetailValueKey,
  LayerDetailKey,
  LayerState,
  NextStepKey,
  ScanHintKey,
  WifiStatus,
  WifiVerdict,
} from '@/utils/wifi_status'

// ==================== Locale key guard ====================
//
// `t()` takes any string: a mistyped key shows the key itself, and a message that does not
// compile throws in production but only logs an error in development. This spec replaces the
// compile-time check that the typed message object used to give. It reads every t / te / tm
// call in the source, so a key it cannot resolve fails rather than being skipped.

type Tree = { [key: string]: string | string[] | Tree }

const LOCALES = { 'zh-TW': zhTW as Tree, en: en as Tree }

/** Every message by its key path; the entries of a list are `path[i]`. */
function flatten(tree: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>()
  for (const [name, value] of Object.entries(tree)) {
    const path = prefix + name
    if (typeof value === 'string') out.set(path, value)
    else if (Array.isArray(value)) value.forEach((item, i) => out.set(`${path}[${i}]`, item))
    else flatten(value, `${path}.`).forEach((message, key) => out.set(key, message))
  }
  return out
}

const MESSAGES = { 'zh-TW': flatten(LOCALES['zh-TW']), en: flatten(LOCALES.en) }
const LANGUAGES = ['zh-TW', 'en'] as const

/** Named placeholders of a message; `{'...'}` is a literal, not a placeholder. */
const placeholders = (message: string): string[] =>
  [...message.matchAll(/\{\s*([A-Za-z_]\w*)\s*\}/g)].map((m) => m[1]!).sort()

// ==================== Dynamic keys ====================
//
// A key built with a template literal, by its pattern (`*` for the variable part). The Record
// types make the type check fail here when a union gains a member that is not listed.

const members = <K extends string>(set: Record<K, true>): string[] => Object.keys(set)

const VERDICTS = members<WifiVerdict>({ ok: true, l1: true, l2: true, l3: true, unknown: true })

const DYNAMIC_KEYS: Record<string, string[]> = {
  // Open: the type comes from Talos, and `te` guards the read. These are the ones we name.
  'config.device.types.*': [
    'inverter',
    'vfd',
    'power_meter',
    'ai_module',
    'di_module',
    'io_module',
    'sensor',
    'panel_meter',
    'flow_meter',
    'chiller',
    'other',
  ],
  'debugNetwork.wifiStatus.badge.*': VERDICTS,
  'debugNetwork.wifiStatus.summary.*': VERDICTS,
  'debugNetwork.wifiStatus.layers.*': members<keyof WifiStatus['layers']>({
    l1: true,
    l2: true,
    l3: true,
  }),
  'debugNetwork.wifiStatus.layerState.*': members<LayerState>({
    pass: true,
    fail: true,
    unknown: true,
    skipped: true,
  }),
  'debugNetwork.wifiStatus.layerDetail.*': members<LayerDetailKey>({
    l1Pass: true,
    l1PassDefault: true,
    l2Pass: true,
    l2PassNoKeyMgmt: true,
    l2Fail: true,
    l3Pass: true,
  }),
  'debugNetwork.wifiStatus.nextStep.*': members<NextStepKey>({
    l1: true,
    l2: true,
    l3: true,
    unknownError: true,
    unknownLoading: true,
  }),
  'debugNetwork.wifiStatus.scanHint.*': members<ScanHintKey>({ some: true, none: true }),
  'debugNetwork.wifiStatus.detailLabel.*': members<DetailLabel>({
    bssid: true,
    band: true,
    wpaState: true,
    mac: true,
    driverPhy: true,
    ifaceState: true,
  }),
  'debugNetwork.wifiStatus.detailValue.*': members<DetailValueKey>({
    band24: true,
    band5: true,
    freqOther: true,
    up: true,
    down: true,
  }),
}

// ==================== Reading the calls ====================

interface Call {
  where: string
  fn: 't' | 'te' | 'tm'
  keys: string[]
  patterns: string[]
  /** Names in an object literal argument; null when there is none or it cannot be read. */
  named: string[] | null
  hasArgument: boolean
}

const SOURCES = import.meta.glob<string>(
  ['/src/**/*.{vue,ts}', '!/src/**/__tests__/**', '!/src/i18n/locales/**', '!/src/mimic-core/**'],
  { query: '?raw', import: 'default', eager: true },
)

/** The keys an expression can evaluate to; throws when that cannot be told from the file. */
function resolveKeys(
  node: ts.Expression,
  constants: Map<string, ts.Expression>,
): { keys: string[]; patterns: string[] } {
  if (ts.isStringLiteralLike(node)) return { keys: [node.text], patterns: [] }
  if (ts.isParenthesizedExpression(node)) return resolveKeys(node.expression, constants)
  if (ts.isConditionalExpression(node)) {
    const a = resolveKeys(node.whenTrue, constants)
    const b = resolveKeys(node.whenFalse, constants)
    return { keys: [...a.keys, ...b.keys], patterns: [...a.patterns, ...b.patterns] }
  }
  if (ts.isTemplateExpression(node)) {
    const tail = node.templateSpans.map((span) => `*${span.literal.text}`).join('')
    return { keys: [], patterns: [node.head.text + tail] }
  }
  if (ts.isIdentifier(node) && constants.has(node.text)) {
    return resolveKeys(constants.get(node.text)!, constants)
  }
  throw new Error(`cannot tell which keys \`${node.getText()}\` stands for`)
}

function readCalls(path: string, source: string): Call[] {
  const code: string[] = []
  if (path.endsWith('.vue')) {
    const { descriptor } = parse(source)
    if (descriptor.scriptSetup) code.push(descriptor.scriptSetup.content)
    if (descriptor.script) code.push(descriptor.script.content)
    // Every expression of the template: `{{ }}` and directive values.
    const visit = (value: unknown): void => {
      if (Array.isArray(value)) return value.forEach(visit)
      if (typeof value !== 'object' || value === null) return
      const node = value as Record<string, unknown> & { loc?: { source: string } }
      if (node.type === 4 && node.isStatic === false) code.push(`(${node.loc!.source})`)
      else for (const key of ['children', 'props', 'content', 'exp', 'arg']) visit(node[key])
      const loop = node.forParseResult as { source: unknown } | undefined
      if (loop) visit(loop.source)
    }
    visit(descriptor.template?.ast)
  } else code.push(source)

  const calls: Call[] = []
  for (const text of code) {
    const file = ts.createSourceFile('x.ts', text, ts.ScriptTarget.Latest, true)
    const constants = new Map<string, ts.Expression>()
    const collect = (node: ts.Node): void => {
      if (
        ts.isVariableDeclaration(node) &&
        ts.isIdentifier(node.name) &&
        node.initializer &&
        ts.getCombinedNodeFlags(node) & ts.NodeFlags.Const
      ) {
        constants.set(node.name.text, node.initializer)
      }
      ts.forEachChild(node, collect)
    }
    collect(file)

    const walk = (node: ts.Node): void => {
      if (ts.isCallExpression(node)) {
        const callee = node.expression
        const name = ts.isIdentifier(callee)
          ? callee.text
          : ts.isPropertyAccessExpression(callee) && callee.expression.getText() === 'i18n.global'
            ? callee.name.text
            : ''
        if (name === 't' || name === 'te' || name === 'tm') {
          const where = `${path}: ${node.getText().replace(/\s+/g, ' ').slice(0, 90)}`
          const argument = node.arguments[1]
          try {
            calls.push({
              where,
              fn: name,
              ...resolveKeys(node.arguments[0]!, constants),
              named:
                argument && ts.isObjectLiteralExpression(argument)
                  ? argument.properties.map((p) => p.name!.getText())
                  : null,
              hasArgument: argument !== undefined,
            })
          } catch (error) {
            throw new Error(`${where}: ${(error as Error).message}`)
          }
        }
      }
      ts.forEachChild(node, walk)
    }
    walk(file)
  }
  return calls
}

const CALLS = Object.entries(SOURCES).flatMap(([path, source]) => readCalls(path, source))

const lookup = (tree: Tree, key: string): unknown =>
  key
    .split('.')
    .reduce<unknown>(
      (node, name) =>
        typeof node === 'object' &&
        node !== null &&
        Object.prototype.hasOwnProperty.call(node, name)
          ? (node as Record<string, unknown>)[name]
          : undefined,
      tree,
    )

// ==================== Checks ====================

describe('locale files', () => {
  it('have the same keys', () => {
    const [zhKeys, enKeys] = [MESSAGES['zh-TW'], MESSAGES.en]
    expect(
      [...zhKeys.keys()].filter((key) => !enKeys.has(key)),
      'missing in en',
    ).toEqual([])
    expect(
      [...enKeys.keys()].filter((key) => !zhKeys.has(key)),
      'missing in zh-TW',
    ).toEqual([])
  })

  it('use the same placeholders for each key', () => {
    const different = [...MESSAGES['zh-TW']].filter(
      ([key, message]) =>
        placeholders(message).join() !== placeholders(MESSAGES.en.get(key) ?? '').join(),
    )
    expect(different.map(([key]) => key)).toEqual([])
  })

  describe('compile', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it.each(LANGUAGES)('every %s message', (language) => {
      const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const broken: string[] = []
      for (const [key, message] of MESSAGES[language]) {
        // vue-i18n compiles a message once and then reuses it, error and all. The trailing
        // text makes each one new, so a message both locales share is reported in both.
        const source = `${message} #${language}:${key.replace(/[^\w.]/g, '_')}`
        const { t } = createI18n({
          legacy: false,
          locale: 'x',
          messages: { x: { m: source } },
        }).global
        logged.mockClear()
        try {
          t('m', {})
          if (logged.mock.calls.length > 0) broken.push(key)
        } catch {
          broken.push(key)
        }
      }
      expect(broken).toEqual([])
    })
  })
})

describe('keys used in the source', () => {
  it('are found at all: the scan still sees the calls', () => {
    expect(CALLS.length).toBeGreaterThan(600)
  })

  it.each(LANGUAGES)('static keys exist in %s, with the right kind of value', (language) => {
    const wrong = CALLS.flatMap(({ where, fn, keys }) =>
      keys
        .filter((key) => {
          const value = lookup(LOCALES[language], key)
          return fn === 'tm' ? !Array.isArray(value) : typeof value !== 'string'
        })
        .map((key) => `${key} (${where})`),
    )
    expect(wrong).toEqual([])
  })

  it('dynamic keys are listed in DYNAMIC_KEYS, and nothing else is', () => {
    const used = new Set(CALLS.flatMap((call) => call.patterns))
    expect([...used].sort()).toEqual(Object.keys(DYNAMIC_KEYS).sort())
  })

  it.each(LANGUAGES)('dynamic keys exist in %s for every member of their set', (language) => {
    const missing = Object.entries(DYNAMIC_KEYS)
      .flatMap(([pattern, set]) => set.map((member) => pattern.replace('*', member)))
      .filter((key) => typeof lookup(LOCALES[language], key) !== 'string')
    expect(missing).toEqual([])
  })

  it('every placeholder is given a value: a missing one renders as nothing', () => {
    const missing = CALLS.filter((call) => call.fn === 't').flatMap(
      ({ where, keys, named, hasArgument }) =>
        keys.flatMap((key) => {
          if (hasArgument && named === null) return [`${key}: argument is not a literal (${where})`]
          return placeholders(MESSAGES['zh-TW'].get(key) ?? '')
            .filter((name) => !(named ?? []).includes(name))
            .map((name) => `${key}: {${name}} (${where})`)
        }),
    )
    expect(missing).toEqual([])
  })
})
