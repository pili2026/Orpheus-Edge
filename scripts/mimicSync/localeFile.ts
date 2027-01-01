import ts from 'typescript'

/** The texts of one language by their full key (`common.cancel`). */
export type Messages = Record<string, string>

/** Reads the object that the file exports as its default, without running the file. */
export function readLocale(path: string, source: string): Messages {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  const tree = findDefaultExport(file)
  if (!tree || !ts.isObjectLiteralExpression(tree)) {
    throw new Error(`${path}: the default export is not an object of texts`)
  }
  return Object.fromEntries(readEntries(path, tree, ''))
}

/** `export default { … }`, or the constant of the file that `export default name` names. */
function findDefaultExport(file: ts.SourceFile): ts.Expression | undefined {
  const exported = file.statements.find(ts.isExportAssignment)?.expression
  if (!exported || !ts.isIdentifier(exported)) return exported
  return file.statements
    .filter(ts.isVariableStatement)
    .flatMap(({ declarationList }) => [...declarationList.declarations])
    .find(({ name }) => name.getText() === exported.text)?.initializer
}

function readEntries(
  path: string,
  tree: ts.ObjectLiteralExpression,
  prefix: string,
): [string, string][] {
  return tree.properties.flatMap((property): [string, string][] => {
    if (
      !ts.isPropertyAssignment(property) ||
      !(
        ts.isIdentifier(property.name) ||
        ts.isStringLiteral(property.name) ||
        ts.isNumericLiteral(property.name)
      )
    ) {
      throw new Error(`${path}: cannot read ${property.getText()}`)
    }
    return readValue(path, prefix + property.name.text, property.initializer)
  })
}

/** An item of a list has the key that vue-i18n gives it: `steps[0]`. */
function readValue(path: string, key: string, value: ts.Expression): [string, string][] {
  if (ts.isStringLiteralLike(value)) return [[key, value.text]]
  if (ts.isObjectLiteralExpression(value)) return readEntries(path, value, `${key}.`)
  if (ts.isArrayLiteralExpression(value)) {
    return value.elements.flatMap((item, index) => readValue(path, `${key}[${index}]`, item))
  }
  throw new Error(`${path}: the text of ${key} is not a plain string`)
}
