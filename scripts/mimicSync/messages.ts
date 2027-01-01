import ts from 'typescript'
import type { CodeFile } from './codeFile'
import type { Messages } from './localeFile'

export const LANGUAGES = ['zh-TW', 'en'] as const
type Language = (typeof LANGUAGES)[number]
export type PerLanguage<Value> = Record<Language, Value>

/**
 * The prop with the common start of a component's message keys. Its default is taken as its
 * value; `requireOneNamespace` stops the script when that is not true.
 */
const NAMESPACE_PROP = 'i18nNamespace'
/** Stands in a pattern for a part that is only known at run time. */
const UNKNOWN_PART = '\u0000'

/** The messages the copied code uses, without those that Edge already has. */
export function selectMessages(
  files: CodeFile[],
  { orpheus, edge }: { orpheus: PerLanguage<Messages>; edge: PerLanguage<Messages> },
): PerLanguage<Messages> {
  requireOneNamespace(files)
  const known = new Set(LANGUAGES.flatMap((language) => Object.keys(orpheus[language])))
  const used = new Set(files.flatMap((file) => findUsedKeys(file, known)))
  requireBothLanguages(used, orpheus)
  refuseListItems(used)
  refuseLinkedTexts(used, orpheus)
  const added = [...used].filter((key) => !isSharedWithEdge(key, orpheus, edge)).toSorted()
  const pick = (messages: Messages): Messages =>
    Object.fromEntries(Object.entries(messages).filter(([key]) => added.includes(key)))
  return { 'zh-TW': pick(orpheus['zh-TW']), en: pick(orpheus.en) }
}

interface MessageTree {
  [part: string]: string | MessageTree
}

/** Nested as vue-i18n expects it, in the order of the keys. */
export function toMessageJson(messages: Messages): string {
  const sorted = Object.entries(messages).toSorted(([a], [b]) => (a < b ? -1 : 1))
  return `${JSON.stringify(nestMessages(sorted), null, 2)}\n`
}

function nestMessages(entries: [string, string][]): MessageTree {
  const tree: MessageTree = {}
  for (const [key, text] of entries) {
    const [part = key, ...rest] = key.split('.')
    if (rest.length === 0) tree[part] = text
    else if (!(part in tree)) {
      const start = `${part}.`
      const group = entries.filter(([other]) => other.startsWith(start))
      tree[part] = nestMessages(group.map(([other, value]) => [other.slice(start.length), value]))
    }
  }
  return tree
}

/** One default in all files, and no component that hands another value to a child. */
function requireOneNamespace(files: CodeFile[]): void {
  const defaults = new Map<string, string>()
  for (const file of files) {
    for (const [name, value] of parseCode(file).flatMap(readConstants)) {
      if (name === NAMESPACE_PROP) defaults.set(value.getText(), file.path)
    }
    const handedIn = /["']?(?:i18n-namespace|i18nNamespace)["']?: (?!_ctx\.i18nNamespace\b)(.*)/
    const other = handedIn.exec(file.templateCode ?? '')?.[1]
    if (other) throw new Error(`${file.path}: hands the message namespace ${other} to a child`)
  }
  if (defaults.size > 1) {
    const places = [...defaults].map(([value, path]) => `${value} in ${path}`)
    throw new Error(`more than one message namespace: ${places.join(', ')}`)
  }
}

function parseCode({ path, scripts, templateCode }: CodeFile): ts.SourceFile[] {
  return [...scripts.map(({ code }) => code), templateCode ?? ''].map((code) =>
    ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS),
  )
}

function requireBothLanguages(used: Set<string>, orpheus: PerLanguage<Messages>): void {
  for (const language of LANGUAGES) {
    const missing = [...used].filter((key) => !(key in orpheus[language]))
    if (missing.length > 0) throw new Error(`no ${language} text for ${missing.join(', ')}`)
  }
}

/** `steps[0]` is an item of a list, and the copied messages are written without lists. */
function refuseListItems(used: Set<string>): void {
  const items = [...used].filter((key) => /\[\d+\]/.test(key))
  if (items.length > 0) throw new Error(`message ${items.join(', ')} is an item of a list`)
}

/** A text that links to another message needs that message too, which the copy may not have. */
function refuseLinkedTexts(used: Set<string>, orpheus: PerLanguage<Messages>): void {
  for (const language of LANGUAGES) {
    for (const key of used) {
      const text = orpheus[language][key] ?? ''
      if (hasLink(text)) {
        throw new Error(`message ${key} links to another message in ${language}: "${text}"`)
      }
    }
  }
}

/** `@:key`, `@.upper:key` and `@:(key)`. Text inside `{'…'}` is literal, so it holds no link. */
function hasLink(text: string): boolean {
  return /@(\.[^\s:@]+)?:/.test(text.replace(/\{\s*'(?:[^'\\]|\\.)*'\s*\}/g, ' '))
}

function isSharedWithEdge(
  key: string,
  orpheus: PerLanguage<Messages>,
  edge: PerLanguage<Messages>,
): boolean {
  for (const language of LANGUAGES) {
    const clash = Object.keys(edge[language]).find(
      (other) => other.startsWith(`${key}.`) || key.startsWith(`${other}.`),
    )
    if (clash) throw new Error(`message ${key} and Edge's ${clash} cannot both exist`)
    const own = edge[language][key]
    if (own !== undefined && own !== orpheus[language][key]) {
      throw new Error(
        `message ${key} differs in ${language}: Edge "${own}", Orpheus "${orpheus[language][key]}"`,
      )
    }
  }
  return LANGUAGES.some((language) => key in edge[language])
}

/**
 * A key is used when a string literal is that key, wherever it stands: several components hold
 * keys in tables and hand them to `t()` later. Keys built at run time come from the templates;
 * a key put together with `+` is refused.
 */
function findUsedKeys(file: CodeFile, known: Set<string>): string[] {
  const roots = new Set([...known].map((key) => `${key.split('.', 1).join()}.`))
  const startsLikeKey = (text: string): boolean => [...roots].some((root) => text.startsWith(root))
  const sources = parseCode(file)
  const constants = new Map(sources.flatMap(readConstants))
  const used: string[] = []

  const visitPattern = (node: ts.TemplateExpression, isMessageArgument: boolean): void => {
    for (const pattern of resolvePatterns(node, constants)) {
      if (!startsLikeKey(pattern)) {
        if (!isMessageArgument) continue
        throw new Error(`${file.path}: cannot tell which messages ${node.getText()} names`)
      }
      const matches = [...known].filter((key) => matchesPattern(key, pattern))
      const isStartOfKeys =
        !isMessageArgument && [...known].some((key) => key.startsWith(`${pattern}.`))
      if (matches.length === 0 && !isStartOfKeys) {
        throw new Error(`${file.path}: no message matches ${node.getText()}`)
      }
      used.push(...matches)
    }
  }
  const visitSum = (node: ts.BinaryExpression): void => {
    const parts = readOperands(node).map((operand) => resolvePatterns(operand, constants))
    const isPartOfKey = [...parts.flat(), ...joinParts(parts)].some(startsLikeKey)
    if (isPartOfKey || isMessageArgument(node)) {
      throw new Error(`${file.path}: cannot tell which messages ${node.getText()} names`)
    }
  }
  const visit = (node: ts.Node): void => {
    if (isSum(node)) visitSum(node)
    else if (ts.isStringLiteralLike(node)) {
      if (known.has(node.text)) used.push(node.text)
      else if (isMessageArgument(node)) throw new Error(`${file.path}: no message "${node.text}"`)
      else if (startsLikeKey(node.text) && node.text.endsWith('.')) {
        throw new Error(`${file.path}: cannot tell which messages start with "${node.text}"`)
      }
    } else if (ts.isTemplateExpression(node)) visitPattern(node, isMessageArgument(node))
    ts.forEachChild(node, visit)
  }
  sources.forEach(visit)
  return used
}

/** Whether the value of the node is the first argument of `t()`, also through `a ? b : c`. */
function isMessageArgument(node: ts.Node): boolean {
  const { parent } = node
  if (ts.isCallExpression(parent)) {
    return parent.arguments[0] === node && /(^|\.)(\$?t|te|tm)$/.test(parent.expression.getText())
  }
  const isPassedOn =
    ts.isParenthesizedExpression(parent) ||
    (ts.isConditionalExpression(parent) && parent.condition !== node)
  return isPassedOn && isMessageArgument(parent)
}

function isSum(node: ts.Node): node is ts.BinaryExpression {
  return ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken
}

/** The operands of `a + b + c`, also through parentheses. */
function readOperands(node: ts.Expression): ts.Expression[] {
  if (ts.isParenthesizedExpression(node)) return readOperands(node.expression)
  return isSum(node) ? [...readOperands(node.left), ...readOperands(node.right)] : [node]
}

/** Every text that the parts give when each has one of its possible texts. */
function joinParts(parts: string[][]): string[] {
  return parts.reduce(
    (starts, texts) => starts.flatMap((start) => texts.map((text) => start + text)),
    [''],
  )
}

function matchesPattern(key: string, pattern: string): boolean {
  const parts = pattern.split(UNKNOWN_PART).map((part) => part.replaceAll('.', '\\.'))
  return new RegExp(`^${parts.join('[^.]+')}$`).test(key)
}

/** The top-level constants of a file, and the default of its namespace prop. */
function readConstants(source: ts.SourceFile): [string, ts.Expression][] {
  return source.statements
    .filter(ts.isVariableStatement)
    .filter(({ declarationList }) => (declarationList.flags & ts.NodeFlags.Const) !== 0)
    .flatMap(({ declarationList }) => [...declarationList.declarations])
    .flatMap(({ name, initializer }): [string, ts.Expression][] => {
      if (!initializer || !ts.isIdentifier(name)) return []
      const namespace = readNamespaceDefault(initializer)
      return [[name.text, initializer], ...(namespace ? [namespace] : [])]
    })
}

function readNamespaceDefault(initializer: ts.Expression): [string, ts.Expression] | undefined {
  if (!ts.isCallExpression(initializer) || initializer.expression.getText() !== 'withDefaults')
    return
  const defaults = initializer.arguments[1]
  if (!defaults || !ts.isObjectLiteralExpression(defaults)) return
  const property = defaults.properties.find((item) => item.name?.getText() === NAMESPACE_PROP)
  if (property && ts.isPropertyAssignment(property)) return [NAMESPACE_PROP, property.initializer]
}

/** Every text the expression can have, as far as the file tells it. */
function resolvePatterns(node: ts.Expression, constants: Map<string, ts.Expression>): string[] {
  const resolve = (inner: ts.Expression): string[] => resolvePatterns(inner, constants)
  if (ts.isStringLiteralLike(node)) return [node.text]
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node)
  ) {
    return resolve(node.expression)
  }
  if (ts.isConditionalExpression(node))
    return [...resolve(node.whenTrue), ...resolve(node.whenFalse)]
  if (ts.isTemplateExpression(node)) {
    return node.templateSpans.reduce(
      (starts, { expression, literal }) =>
        starts.flatMap((start) => resolve(expression).map((part) => start + part + literal.text)),
      [node.head.text],
    )
  }
  if (ts.isElementAccessExpression(node)) return resolveTableValues(node, constants)
  if (ts.isPropertyAccessExpression(node)) return resolveReactiveValue(node, constants)
  return [UNKNOWN_PART]
}

/** `TABLE[key]`: every value of a constant table. */
function resolveTableValues(
  { expression }: ts.ElementAccessExpression,
  constants: Map<string, ts.Expression>,
): string[] {
  const table = constants.get(expression.getText().replace(/^_ctx\./, ''))
  const literal = table && skipTypeAssertions(table)
  if (!literal || !ts.isObjectLiteralExpression(literal)) return [UNKNOWN_PART]
  return literal.properties.flatMap((property) =>
    ts.isPropertyAssignment(property)
      ? resolvePatterns(property.initializer, constants)
      : [UNKNOWN_PART],
  )
}

/** `name.value` in a script and `_ctx.name` in a template, for a computed; the namespace prop. */
function resolveReactiveValue(
  { expression, name }: ts.PropertyAccessExpression,
  constants: Map<string, ts.Expression>,
): string[] {
  const owner = expression.getText()
  const namespace = constants.get(NAMESPACE_PROP)
  if (name.text === NAMESPACE_PROP && namespace && /^(props|_ctx)$/.test(owner)) {
    return resolvePatterns(namespace, constants)
  }
  const value = constants.get(name.text === 'value' ? owner : owner === '_ctx' ? name.text : '')
  if (!value || !ts.isCallExpression(value) || value.expression.getText() !== 'computed') {
    return [UNKNOWN_PART]
  }
  const [getter] = value.arguments
  if (!getter || !ts.isArrowFunction(getter) || ts.isBlock(getter.body)) return [UNKNOWN_PART]
  return resolvePatterns(getter.body, constants)
}

function skipTypeAssertions(node: ts.Expression): ts.Expression {
  const isAssertion = ts.isAsExpression(node) || ts.isSatisfiesExpression(node)
  return isAssertion ? skipTypeAssertions(node.expression) : node
}
