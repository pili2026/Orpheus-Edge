import { describe, expect, it } from 'vitest'
import ts from 'typescript'
import { parse } from 'vue/compiler-sfc'

// ==================== Network boundary guard ====================
//
// Every REST call goes through a `xxxApi` object in src/api, and a WebSocket is opened only
// where the reconnect rules live. The check reads the parsed source, so a comment that names
// `fetch` or `new WebSocket` does not count.

const SOURCES = import.meta.glob<string>(['/src/**/*.{vue,ts}', '!/src/**/__tests__/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

const SOCKET_FILES = ['/src/composables/useWebSocket.ts', '/src/stores/websocket.ts']

const REQUEST_CONSTRUCTORS = ['XMLHttpRequest', 'EventSource']
const REQUEST_FUNCTIONS = ['fetch', 'sendBeacon']

type Use = 'axios' | 'client' | 'request' | 'socket'

/** `fetch`, `window.fetch` and `navigator.sendBeacon` by their last name; null for the rest. */
function globalName(node: ts.Expression): string | null {
  if (ts.isIdentifier(node)) return node.text
  if (
    ts.isPropertyAccessExpression(node) &&
    ts.isIdentifier(node.expression) &&
    ['window', 'globalThis', 'self', 'navigator'].includes(node.expression.text)
  ) {
    return node.name.text
  }
  return null
}

/** The module an import, a re-export or a dynamic import names. */
function moduleName(node: ts.Node): string | null {
  let specifier: ts.Node | undefined
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) specifier = node.moduleSpecifier
  if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
    specifier = node.arguments[0]
  }
  return specifier && ts.isStringLiteralLike(specifier) ? specifier.text : null
}

function usesOf(path: string, source: string): Set<Use> {
  let code = source
  if (path.endsWith('.vue')) {
    const { descriptor } = parse(source)
    code = `${descriptor.script?.content ?? ''}\n${descriptor.scriptSetup?.content ?? ''}`
  }

  const uses = new Set<Use>()
  const visit = (node: ts.Node): void => {
    const module = moduleName(node)
    if (module !== null && /^axios(\/|$)/.test(module)) uses.add('axios')
    if (module !== null && /(^|\/)api\/client(\.ts)?$/.test(module)) uses.add('client')
    if (ts.isNewExpression(node)) {
      const name = globalName(node.expression)
      if (name === 'WebSocket') uses.add('socket')
      if (name !== null && REQUEST_CONSTRUCTORS.includes(name)) uses.add('request')
    }
    if (ts.isCallExpression(node)) {
      const name = globalName(node.expression)
      if (name !== null && REQUEST_FUNCTIONS.includes(name)) uses.add('request')
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile('x.ts', code, ts.ScriptTarget.Latest, true))
  return uses
}

const filesUsing = (use: Use): string[] =>
  Object.entries(SOURCES)
    .filter(([path, source]) => usesOf(path, source).has(use))
    .map(([path]) => path)
    .sort()

const outsideApi = (paths: string[]) => paths.filter((path) => !path.startsWith('/src/api/'))

describe('network boundary', () => {
  it('imports axios only in src/api', () => {
    expect(filesUsing('axios')).toContain('/src/api/client.ts')
    expect(outsideApi(filesUsing('axios'))).toEqual([])
  })

  it('imports the axios instance only in src/api', () => {
    expect(filesUsing('client')).toContain('/src/api/devices.ts')
    expect(outsideApi(filesUsing('client'))).toEqual([])
  })

  it('sends no request past the client', () => {
    expect(filesUsing('request')).toEqual([])
  })

  it('opens a WebSocket only in the listed files', () => {
    expect(filesUsing('socket')).toEqual(SOCKET_FILES)
  })

  it.each<[string, Use]>([
    ["import axios from 'axios'", 'axios'],
    ["import type { AxiosError } from 'axios'", 'axios'],
    ["const a = await import('axios')", 'axios'],
    ["import api from '@/api/client'", 'client'],
    ["import api from '../api/client'", 'client'],
    ["fetch('/api/x')", 'request'],
    ["window.fetch('/api/x')", 'request'],
    ["navigator.sendBeacon('/api/x')", 'request'],
    ['new XMLHttpRequest()', 'request'],
    ["new EventSource('/api/x')", 'request'],
    ["new WebSocket('/api/x')", 'socket'],
    ["new window.WebSocket('/api/x')", 'socket'],
  ])('sees `%s`', (code, use) => {
    expect([...usesOf('x.ts', code)]).toEqual([use])
    expect([...usesOf('x.vue', `<script setup lang="ts">\n${code}\n</script>`)]).toEqual([use])
  })

  it('ignores comments, texts and other functions of the same name', () => {
    const code = "// fetch('/api/x')\nconst s = 'new WebSocket()'\nstore.fetch()"
    expect([...usesOf('x.ts', code)]).toEqual([])
  })
})
