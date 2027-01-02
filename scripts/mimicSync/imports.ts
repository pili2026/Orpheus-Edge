import { posix } from 'node:path'
import ts from 'typescript'
import type { CodeFile } from './codeFile'
import { readCssReferences } from './styles'

export interface PackageLists {
  manifestPackages: string[]
  edgePackages: string[]
}

const TARGET_ALIAS = '@/mimic-core/'
const KNOWN_META = /^import\.meta\.env\.(DEV|PROD|MODE)$/
const ASSET_ATTRIBUTE = /^(src|srcset|poster|href|xlink:href)$/
const INLINE_ADDRESS = /^(#|data:)/

/** Returns the files with their path below `src/`. Only `@/x` changes, into `@/mimic-core/x`. */
export function rewriteImports(
  files: CodeFile[],
  packages: PackageLists,
): { path: string; content: string }[] {
  const copied = new Set(files.map(({ path }) => path))
  return files.map((file) => {
    const check = (specifier: string): void =>
      checkSpecifier(file.path, specifier, copied, packages)
    const aliasOffsets = file.scripts.flatMap(({ code, offset }) =>
      findSpecifiers(file.path, code)
        .filter(({ specifier }) => {
          check(specifier)
          return specifier.startsWith('@/')
        })
        .map(({ start }) => offset + start),
    )
    file.styles.flatMap(({ content }) => readCssReferences(file.path, content)).forEach(check)
    if (file.templateCode !== null) refuseTemplateReferences(file.path, file.templateCode)
    return {
      path: file.path.slice('src/'.length),
      content: replaceAlias(file.source, aliasOffsets),
    }
  })
}

function checkSpecifier(
  path: string,
  specifier: string,
  copied: Set<string>,
  { manifestPackages, edgePackages }: PackageLists,
): void {
  if (/^(@|\.{1,2})\//.test(specifier)) {
    const base = specifier.startsWith('@/')
      ? `src/${specifier.slice(2)}`
      : posix.join(posix.dirname(path), specifier)
    const isCopied = [base, `${base}.ts`, `${base}/index.ts`].some((file) => copied.has(file))
    if (!isCopied) throw new Error(`${path}: "${specifier}" is outside the copy`)
    return
  }
  const name = specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/')
  if (!manifestPackages.includes(name)) {
    throw new Error(`${path}: the manifest does not name the package of "${specifier}"`)
  }
  if (!edgePackages.includes(name)) {
    throw new Error(`${path}: Edge does not have the package of "${specifier}"`)
  }
}

interface FoundSpecifier {
  specifier: string
  /** Offset of the first character after the quote. */
  start: number
}

/** Every module name in the code. Throws on a way to name a module that it does not know. */
function findSpecifiers(path: string, code: string): FoundSpecifier[] {
  const file = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const found: FoundSpecifier[] = []
  const refuse = (node: ts.Node): never => {
    throw new Error(`${path}: unknown import form: ${node.getText()}`)
  }
  const add = (owner: ts.Node, name: ts.Node | undefined): void => {
    if (!name || !ts.isStringLiteralLike(name)) return refuse(owner)
    found.push({ specifier: name.text, start: name.getStart() + 1 })
  }
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) add(node, node.moduleSpecifier)
    else if (ts.isExportDeclaration(node) && node.moduleSpecifier) add(node, node.moduleSpecifier)
    else if (ts.isExternalModuleReference(node)) refuse(node)
    else if (ts.isModuleDeclaration(node) && ts.isStringLiteral(node.name)) refuse(node)
    else if (ts.isImportTypeNode(node)) {
      add(node, ts.isLiteralTypeNode(node.argument) ? node.argument.literal : undefined)
    } else if (isDynamicImport(node)) add(node, node.arguments[0])
    else if (ts.isIdentifier(node) && node.text === 'require') refuse(node.parent)
    else if (ts.isMetaProperty(node) && !KNOWN_META.test(node.parent.parent.getText())) {
      refuse(node.parent)
    } else if (ts.isStringLiteralLike(node) && node.text.startsWith('@/')) {
      if (!found.some(({ start }) => start === node.getStart() + 1)) refuse(node.parent)
    }
    ts.forEachChild(node, visit)
  }
  const [reference] = [...file.referencedFiles, ...file.typeReferenceDirectives]
  if (reference) throw new Error(`${path}: unknown import form: /// ${reference.fileName}`)
  visit(file)
  return found
}

function isDynamicImport(node: ts.Node): node is ts.CallExpression {
  return ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword
}

/** A template may name no module and no asset file: its source text is copied as it is. */
function refuseTemplateReferences(path: string, templateCode: string): void {
  for (const { specifier } of findSpecifiers(path, templateCode)) {
    // The compiler itself adds the import of Vue's render helpers.
    if (specifier !== 'vue') throw new Error(`${path}: the template names the file "${specifier}"`)
  }
  const visit = (node: ts.Node): void => {
    if (
      ts.isPropertyAssignment(node) &&
      (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) &&
      ASSET_ATTRIBUTE.test(node.name.text) &&
      ts.isStringLiteralLike(node.initializer) &&
      !INLINE_ADDRESS.test(node.initializer.text)
    ) {
      throw new Error(`${path}: the template names the file "${node.initializer.text}"`)
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(path, templateCode, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS))
}

function replaceAlias(source: string, offsets: number[]): string {
  return offsets
    .toSorted((a, b) => b - a)
    .reduce(
      (text, offset) => text.slice(0, offset) + TARGET_ALIAS + text.slice(offset + '@/'.length),
      source,
    )
}
