import { describe, expect, it } from 'vitest'
import en from '@/i18n/locales/en'
import zhTW from '@/i18n/locales/zh-TW'
import indexHtml from '../../index.html?raw'
import logViewer from '@/components/LogViewer.vue?raw'

// ==================== Internal project names ====================
//
// The UI is delivered to customers, so no internal project name is shown. Locale keys, code
// names, API fields and localStorage keys are not shown and keep theirs.

type Tree = { [key: string]: string | string[] | Tree }

const PROJECT_NAME = /talos|orion|orpheus/i

/** `path: text` of every message that holds a project name. */
function named(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = `${prefix}${key}`
    if (typeof value === 'string') return PROJECT_NAME.test(value) ? [`${path}: ${value}`] : []
    if (Array.isArray(value)) return named(Object.fromEntries(value.entries()), `${path}.`)
    return named(value, `${path}.`)
  })
}

describe('no project name is shown', () => {
  it.each([
    ['zh-TW', zhTW],
    ['en', en],
  ])('in the %s messages', (_, messages) => {
    expect(named(messages)).toEqual([])
  })

  it('in the browser tab', () => {
    const title = /<title>(.*)<\/title>/.exec(indexHtml)?.[1]
    expect(title).toBe('設備監控系統')
  })

  it('in the names of exported log files', () => {
    const names = [...logViewer.matchAll(/filename = `([^`]*)`/g)].map((match) => match[1])
    expect(names).toEqual([
      'gateway-logs-${Date.now()}.json',
      'gateway-logs-${Date.now()}.csv',
      'gateway-logs-${Date.now()}.txt',
    ])
  })
})

it('finds a name in any case, also inside a list', () => {
  expect(named({ a: 'x', b: ['ok', 'TALOS_X'], c: { d: 'orpheus' } })).toEqual([
    'b.1: TALOS_X',
    'c.d: orpheus',
  ])
})
