import { compileStyle } from 'vue/compiler-sfc'
import type { CodeFile } from './codeFile'

/** The files of `src/styles/` in Orpheus that the mimic needs. */
export const STYLE_FILES = [
  'alert.css',
  'config.css',
  'mimic.css',
  'mimic-blink.css',
  'pin-value.css',
  'schedule.css',
  'status.css',
  'theme.css',
  'value-band.css',
] as const

/**
 * Left out of the copy, with the comment above it: it sets the text colour of every page that
 * is open after the stylesheet was loaded. The host of the mimic sets the colour on its wrapper.
 */
export const DROPPED_RULE = {
  file: 'theme.css',
  selector: 'body',
  declaration: 'color: var(--text-primary)',
} as const

type StyleRoot = ReturnType<typeof parseCss>
type StyleRule = Parameters<Parameters<StyleRoot['walkRules']>[0]>[0]

export function prepareStyleFile(name: string, source: string): { path: string; content: string } {
  const content = name === DROPPED_RULE.file ? dropNamedRule(name, source) : source
  const [reference] = readCssReferences(name, content)
  if (reference !== undefined) throw new Error(`${name}: @import "${reference}" is not copied`)
  checkSelectors(name, content)
  return { path: `styles/${name}`, content }
}

/** A `<style>` block without `scoped` applies to the whole page, like a style file. */
export function checkComponentStyles(files: CodeFile[]): void {
  for (const { path, styles } of files) {
    for (const { content, isScoped } of styles) {
      if (!isScoped) checkSelectors(path, content)
      else if (content.includes(':global(')) throw new Error(`${path}: :global() in a scoped style`)
    }
  }
}

/** The packages that `@import` names. Throws on an address of a file. */
export function readCssReferences(path: string, css: string): string[] {
  const root = parseCss(path, css)
  const references: string[] = []
  root.walkAtRules('import', ({ params }) => {
    const name = /^(['"])([^'"]+)\1$/.exec(params.trim())?.[2]
    if (name === undefined) throw new Error(`${path}: unknown import form: @import ${params}`)
    references.push(name)
  })
  root.walkDecls(({ prop, value }) => {
    for (const [address] of value.matchAll(/(url|image-set)\(\s*['"]?(?!#|data:)[^)]*\)/g)) {
      throw new Error(`${path}: ${prop} names the file ${address}`)
    }
  })
  return references
}

function parseCss(path: string, css: string) {
  const { rawResult, errors } = compileStyle({ source: css, filename: path, id: path, trim: false })
  if (errors[0]) throw new Error(`${path}: ${errors[0].message}`)
  const root = rawResult?.root
  if (root?.type !== 'root') throw new Error(`${path}: the stylesheet cannot be read`)
  return root
}

function dropNamedRule(name: string, source: string): string {
  const { selector, declaration } = DROPPED_RULE
  const matches: StyleRule[] = []
  parseCss(name, source).each((node) => {
    if (node.type !== 'rule' || node.selector !== selector) return
    const [first, ...others] = node.nodes
    if (others.length === 0 && first?.toString() === declaration) matches.push(node)
  })
  const [rule, ...duplicates] = matches
  const start = rule?.source?.start?.offset
  if (rule === undefined || start === undefined || duplicates.length > 0) {
    throw new Error(`${name}: expected exactly one rule "${selector} { ${declaration}; }"`)
  }
  const previous = rule.prev()
  const from = (previous?.type === 'comment' ? previous.source?.start?.offset : undefined) ?? start
  const to = source.indexOf('}', start) + 1
  return source.slice(0, from) + source.slice(to).replace(/^\n+/, '')
}

/** Throws on a rule that reaches elements outside the mimic. */
function checkSelectors(path: string, css: string): void {
  const root = parseCss(path, css)
  root.walkAtRules(({ name }) => {
    if (!/^(media|supports|keyframes|import)$/.test(name)) {
      throw new Error(`${path}: @${name} is not allowed`)
    }
  })
  root.walkRules((rule) => {
    const { parent } = rule
    if (parent?.type === 'atrule' && 'name' in parent && parent.name === 'keyframes') return
    if (parent?.type === 'rule') throw new Error(`${path}: nested rule "${rule.selector}"`)
    for (const selector of rule.selectors) checkSelector(path, selector, rule)
  })
}

function checkSelector(path: string, selector: string, rule: StyleRule): void {
  if (selector === ':root' || selector === 'html.dark') {
    rule.each((node) => {
      if (node.type === 'decl' && !node.prop.startsWith('--')) {
        throw new Error(`${path}: "${selector}" sets ${node.prop}, which reaches the whole page`)
      }
      // The variables of Element Plus colour Edge's own pages too.
      if (node.type === 'decl' && node.prop.startsWith('--el-')) {
        throw new Error(`${path}: "${selector}" sets ${node.prop} of Element Plus`)
      }
    })
    return
  }
  // The state of the page (`html.dark`, `html[data-…]`) may stand in front of a class.
  const ownPart = selector.replace(/^(:root|html)(\.dark|\[[^\]]*\])?\s+(?![>+~])/, '')
  // `.el-…` are Element Plus's classes, which Edge's own pages use too.
  const isOwnClass = ownPart.startsWith('.') && !ownPart.startsWith('.el-')
  if (!isOwnClass) throw new Error(`${path}: "${selector}" reaches elements outside the mimic`)
}
