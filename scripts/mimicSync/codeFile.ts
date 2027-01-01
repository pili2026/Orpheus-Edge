import { compileTemplate, parse, type SFCDescriptor } from 'vue/compiler-sfc'

/** A copied `.ts` or `.vue` file, split into the parts the checks read. */
export interface CodeFile {
  path: string
  source: string
  scripts: ScriptPart[]
  /** The render function of the template. null: the file has no template. */
  templateCode: string | null
  styles: { content: string; isScoped: boolean }[]
}

export interface ScriptPart {
  code: string
  /** Where the code starts in the source of the file. */
  offset: number
}

export function parseCodeFile(path: string, source: string): CodeFile {
  if (!path.startsWith('src/')) throw new Error(`${path}: not a file under src/`)
  if (path.endsWith('.vue')) return parseComponent(path, source)
  if (path.endsWith('.ts')) {
    return { path, source, scripts: [{ code: source, offset: 0 }], templateCode: null, styles: [] }
  }
  throw new Error(`${path}: only .ts and .vue files can be copied`)
}

function parseComponent(path: string, source: string): CodeFile {
  const { descriptor, errors } = parse(source, { filename: path, sourceMap: false })
  if (errors[0]) throw new Error(`${path}: ${errors[0].message}`)
  refuseUnknownBlocks(path, descriptor)

  const scripts = [descriptor.script, descriptor.scriptSetup].filter((block) => block !== null)
  return {
    path,
    source,
    scripts: scripts.map(({ content, loc }) => ({ code: content, offset: loc.start.offset })),
    templateCode: descriptor.template && compile(path, descriptor.template.content),
    styles: descriptor.styles.map(({ content, scoped }) => ({
      content,
      isScoped: scoped === true,
    })),
  }
}

function refuseUnknownBlocks(path: string, descriptor: SFCDescriptor): void {
  const { script, scriptSetup, template, styles, customBlocks } = descriptor
  for (const block of customBlocks) throw new Error(`${path}: unknown block <${block.type}>`)
  for (const block of [script, scriptSetup, template, ...styles]) {
    if (block?.src) throw new Error(`${path}: <${block.type} src="${block.src}"> is not copied`)
  }
  for (const block of [script, scriptSetup]) {
    if (block && block.lang !== 'ts') throw new Error(`${path}: a script that is not TypeScript`)
  }
  for (const block of [template, ...styles]) {
    if (block?.lang) throw new Error(`${path}: <${block.type} lang="${block.lang}"> is not known`)
  }
}

/**
 * The render function has the template's expressions as code and its asset addresses as imports,
 * so the checks read a template in the same way as a script.
 */
function compile(path: string, content: string): string {
  const { code, errors } = compileTemplate({
    source: content,
    filename: path,
    id: path,
    transformAssetUrls: { includeAbsolute: true },
    compilerOptions: { expressionPlugins: ['typescript'], hoistStatic: false },
  })
  const [error] = errors
  if (error) throw new Error(`${path}: ${typeof error === 'string' ? error : error.message}`)
  return code
}
