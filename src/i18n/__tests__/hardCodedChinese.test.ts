import { describe, expect, it } from 'vitest'
import ts from 'typescript'
import { parse } from 'vue/compiler-sfc'

// ==================== No Chinese outside the locale files ====================
//
// A Chinese text in the source shows in Chinese whatever the UI language is, so every one
// belongs in src/i18n/locales. Comments are free. Anything else needs an entry below.

const HAN = /\p{Script=Han}/u

interface Exception {
  file: string
  /** The whole text, for a name that is the same in every language. */
  text?: string
  /** Every Chinese text inside this function. */
  fn?: string
  reason: string
}

/** Each entry must still match something: a leftover one fails the last check. */
const EXCEPTIONS: Exception[] = [
  { file: '/src/App.vue', text: '永源智能', reason: 'company name' },
  {
    file: '/src/components/common/LanguageSwitcher.vue',
    text: '繁體中文',
    reason: 'language name, shown in its own language',
  },
  { file: '/src/utils/formatter.ts', fn: 'formatRelativeTime', reason: 'no live caller' },
  { file: '/src/utils/formatter.ts', fn: 'formatBoolean', reason: 'no live caller' },
  { file: '/src/utils/formatter.ts', fn: 'formatDeviceStatus', reason: 'no live caller' },
  { file: '/src/utils/formatter.ts', fn: 'formatErrorMessage', reason: 'no live caller' },
  { file: '/src/utils/formatter.ts', fn: 'formatConnectionInfo', reason: 'no live caller' },
]

interface Finding {
  file: string
  text: string
  /** The outermost named function around it. */
  fn: string | null
}

/** Every token that holds Chinese. Comments are not tokens; JSDoc is parsed, so it is skipped. */
function scanScript(file: string, code: string): Finding[] {
  const found: Finding[] = []
  const visit = (node: ts.Node, fn: string | null): void => {
    if (ts.isJSDoc(node)) return
    const owner = fn ?? (ts.isFunctionDeclaration(node) ? (node.name?.text ?? null) : null)
    if (node.getChildCount() === 0) {
      const token = node.getText()
      const text = ts.isStringLiteralLike(node) ? node.text : token
      if (HAN.test(text)) found.push({ file, text, fn: owner })
      return
    }
    node.getChildren().forEach((child) => visit(child, owner))
  }
  visit(ts.createSourceFile('x.ts', code, ts.ScriptTarget.Latest, true), null)
  return found
}

/** What is left of a template or a style once its comments are gone, line by line. */
function scanMarkup(file: string, code: string, comment: RegExp): Finding[] {
  return (code.replace(comment, '').match(/[^\n<>"'`]+/g) ?? [])
    .filter((text) => HAN.test(text))
    .map((text) => ({ file, text: text.trim(), fn: null }))
}

function scan(file: string, source: string): Finding[] {
  if (!file.endsWith('.vue')) return scanScript(file, source)
  const { descriptor } = parse(source)
  return [
    ...[descriptor.script, descriptor.scriptSetup].flatMap((block) =>
      block ? scanScript(file, block.content) : [],
    ),
    ...scanMarkup(file, descriptor.template?.content ?? '', /<!--[\s\S]*?-->/g),
    ...descriptor.styles.flatMap((style) =>
      scanMarkup(file, style.content, /\/\*[\s\S]*?\*\/|\/\/.*/g),
    ),
  ]
}

const SOURCES = import.meta.glob<string>(
  ['/src/**/*.{vue,ts}', '!/src/**/__tests__/**', '!/src/i18n/locales/**'],
  { query: '?raw', import: 'default', eager: true },
)

const FINDINGS = Object.entries(SOURCES).flatMap(([file, source]) => scan(file, source))

const covers = (exception: Exception, finding: Finding): boolean =>
  exception.file === finding.file &&
  (exception.fn !== undefined ? exception.fn === finding.fn : exception.text === finding.text)

describe('Chinese text outside the locale files', () => {
  it('there is none, apart from the listed exceptions', () => {
    const unlisted = FINDINGS.filter((finding) => !EXCEPTIONS.some((e) => covers(e, finding)))
    expect(unlisted.map(({ file, text }) => `${file}: ${text}`)).toEqual([])
  })

  it('every exception is still needed', () => {
    const stale = EXCEPTIONS.filter((e) => !FINDINGS.some((finding) => covers(e, finding)))
    expect(stale.map(({ file, fn, text }) => `${file}: ${fn ?? text}`)).toEqual([])
  })

  it('the scan sees each place a text can stand in, and skips comments', () => {
    const texts = (file: string, source: string) => scan(file, source).map(({ text }) => text)
    expect(
      texts(
        'x.ts',
        [
          '// 註解',
          '/** 註解 */',
          "const a = '甲' // 註解",
          'const b = `乙${a}丙`',
          'const c = { 丁: /戊/ }',
        ].join('\n'),
      ),
    ).toEqual(['甲', '`乙${', '}丙`', '丁', '/戊/'])
    expect(
      texts(
        'x.vue',
        [
          '<template>',
          '  <!-- 註解 -->',
          '  <p title="甲" :alt="ok ? \'乙\' : no">丙 {{ ok || \'丁\' }}</p>',
          '</template>',
          '<script setup lang="ts">',
          "const text = '戊'",
          '</script>',
          '<style>',
          '/* 註解 */',
          "p::after { content: '己'; }",
          '</style>',
        ].join('\n'),
      ).sort(),
    ).toEqual(['丁', '丙 {{ ok ||', '乙', '己', '戊', '甲'].sort())
  })
})
