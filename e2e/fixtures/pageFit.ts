/// <reference lib="dom" />
import { expect, type Page } from '@playwright/test'

// The routes, and the checks every page must pass, shared by the specs that measure layout.

export const ROUTES = [
  '/',
  '/dashboard',
  '/device/TECO_VFD_2',
  '/monitor',
  '/parameter-tool',
  '/config',
  '/config/system',
  '/config/modbus',
  '/config/instance',
  '/config/alert',
  '/config/control',
  '/config/mqtt',
  '/debug/wifi',
  '/provision',
]

/**
 * Assertion (c) skips: project name -> route -> the ticket whose page work removes it.
 * Only page content belongs here, never the shell. A listed route that no longer
 * overflows fails the run, so fixed pages must leave this list.
 */
export const CONTENT_OVERFLOW_SKIPS: Record<string, Record<string, string>> = {}

/**
 * Assertion (f) skips: project name -> route -> the ticket whose page work removes it.
 * The same rules as (c): only page content, and a listed route that (f) no longer
 * flags fails the run. (f) is skipped nowhere else.
 * /config/instance is not listed: without a backend its tables do not render, so (f)
 * passes there. The settings pages with data are checked by their own tests below.
 */
export const CLIPPED_CONTENT_SKIPS: Record<string, Record<string, string>> = {
  'phone-390x844': {
    '/config/mqtt': 'T4a — system and MQTT settings on phones: MqttConfigView Runtime Status card',
    '/provision': 'T2b: ProvisionView edit form and MQTT registration buttons',
  },
}

export async function stubBackend(page: Page) {
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
  )
  await page.routeWebSocket(/\/api\//, (ws) => ws.close())
}

export async function settle(page: Page) {
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.app-content')).toBeVisible()
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
}

/**
 * Shell elements (and their visible descendants) that stick out of the viewport, on
 * either axis. A selector that matches nothing is itself a problem: (b) never passes by
 * absence. Vertically, content inside a scroll container (overflow-y auto/scroll, e.g.
 * the 220px sidebar's menu at 768px tall) is reachable by scrolling, so it is bounded
 * by that container, which is itself measured; hidden or clipped overflow gets no pass.
 */
export function shellOverflow(page: Page, selectors: string[]) {
  return page.evaluate((selectors) => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    const problems: string[] = []
    const label = (el: Element) =>
      el.tagName.toLowerCase() +
      (typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : '')
    for (const selector of selectors) {
      const root = document.querySelector(selector)
      if (!root) {
        problems.push(`${selector} is missing`)
      } else {
        if (root.scrollWidth > root.clientWidth) {
          problems.push(`${selector} scrolls sideways (${root.scrollWidth} > ${root.clientWidth})`)
        }
        // The root is always measured; descendants only when they render a box.
        const rendered = [...root.querySelectorAll('*')].filter((el) => {
          const box = el.getBoundingClientRect()
          return box.width > 0 && box.height > 0
        })
        const insideScroller = (el: Element) => {
          for (let a = el.parentElement; a && root.contains(a); a = a.parentElement) {
            if (['auto', 'scroll'].includes(getComputedStyle(a).overflowY)) return true
          }
          return false
        }
        for (const el of [root, ...rendered]) {
          const box = el.getBoundingClientRect()
          if (box.left < -0.5 || box.right > vw + 0.5) {
            problems.push(`${selector} ${label(el)} spans x ${box.left}..${box.right} of ${vw}`)
          }
          if ((box.top < -0.5 || box.bottom > vh + 0.5) && !insideScroller(el)) {
            problems.push(`${selector} ${label(el)} spans y ${box.top}..${box.bottom} of ${vh}`)
          }
        }
      }
    }
    return problems
  }, selectors)
}

/**
 * (f) exclusions. Each is a named entry saying why it is excluded and the case it was
 * observed on (main at 153ccfe); removing any one of them flags the route named in
 * `observed`. A new exclusion follows the same rule, or it does not go in.
 */
const CLIP_EXCLUSIONS: ReadonlyArray<
  { name: string; observed: string } & ({ textOverflow: 'ellipsis' } | { selector: string })
> = [
  {
    // One-line truncation is a decision, not an accident: the full text is elsewhere.
    name: 'text-overflow: ellipsis',
    observed: '/monitor at 390: .el-select__placeholder',
    textOverflow: 'ellipsis',
  },
  {
    // A text field scrolls its own text under the caret; a long value is not cut off.
    name: 'text fields',
    observed: '/config/system at 390: the el-input-number field',
    selector: 'input, textarea',
  },
  {
    // Element Plus keeps a scrolling table's header and footer at the body's scrollLeft.
    name: 'el-table header and footer of a sideways-scrolling table',
    observed: '/config/modbus at 820: .el-table__header-wrapper',
    selector:
      '.el-table--scrollable-x .el-table__header-wrapper, .el-table--scrollable-x .el-table__footer-wrapper',
  },
  {
    // Element Plus's own sideways scroller for a table wider than its box. A table
    // squeezed past use is (f2)'s to flag.
    name: 'el-table body scroller',
    observed: '/config/modbus at 820: .el-table__body-wrapper .el-scrollbar__wrap',
    selector: '.el-table--scrollable-x .el-table__body-wrapper .el-scrollbar__wrap',
  },
]

/**
 * (f) Page content that cannot be seen, which (c) misses: (c) measures only .app-content.
 * (f1) An element inside .app-content that clips sideways (overflow-x hidden or clip) or
 * scrolls sideways on its own (auto or scroll) and is wider inside than out. Element Plus
 * gives .el-card__body `overflow: auto`, so a card's too-wide content scrolls inside the
 * card, with no scrollbar on a phone. Every element counts, less CLIP_EXCLUSIONS.
 * (f2) An el-table with a fixed column whose remaining width is narrower than its widest
 * non-fixed column: that column is never seen whole.
 */
export function clippedContent(page: Page) {
  return page.evaluate((exclusions) => {
    const root = document.querySelector('.app-content')!
    const label = (el: Element) =>
      el.tagName.toLowerCase() +
      (typeof el.className === 'string' && el.className.trim()
        ? `.${el.className.trim().split(/\s+/).join('.')}`
        : '')
    const excluded = (el: Element, style: CSSStyleDeclaration) =>
      exclusions.some((x) =>
        'textOverflow' in x ? style.textOverflow === x.textOverflow : el.matches(x.selector),
      )
    const problems: string[] = []
    for (const el of root.querySelectorAll('*')) {
      const style = getComputedStyle(el)
      if (!['hidden', 'clip', 'auto', 'scroll'].includes(style.overflowX)) continue
      if (el.scrollWidth <= el.clientWidth + 1) continue
      if (excluded(el, style)) continue
      problems.push(
        `(f1) ${label(el)} [overflow-x: ${style.overflowX}] scrollWidth ${el.scrollWidth} > clientWidth ${el.clientWidth}`,
      )
    }
    for (const table of root.querySelectorAll('.el-table')) {
      const heads = [...table.querySelectorAll('.el-table__header-wrapper thead tr:first-child th')]
      const fixed = (th: Element) => /\bel-table-fixed-column--(left|right)\b/.test(th.className)
      const width = (th: Element) => th.getBoundingClientRect().width
      const fixedWidth = heads.filter(fixed).reduce((sum, th) => sum + width(th), 0)
      if (fixedWidth === 0) continue
      const scroller = table.querySelector('.el-table__body-wrapper .el-scrollbar__wrap')
      const left = (scroller ? scroller.clientWidth : table.clientWidth) - fixedWidth
      const widest = heads.filter((th) => !fixed(th)).sort((a, b) => width(b) - width(a))[0]
      if (widest && left + 1 < width(widest)) {
        problems.push(
          `(f2) ${label(table)}: fixed columns leave ${Math.round(left)}px, column "${widest.textContent!.trim()}" is ${Math.round(width(widest))}px`,
        )
      }
    }
    return problems
  }, CLIP_EXCLUSIONS)
}

/** Waits for every running finite animation, e.g. the sheet sliding up, to end. */
export async function settleAnimations(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) =>
          a.finished.catch((e: unknown) => {
            if ((e as Error | undefined)?.name === 'AbortError') return a
            throw e
          }),
        ),
    ),
  )
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
}

/** (a), (c), (d) and (f) for the page as it is now; `state` names it in each message. */
export async function expectPageFits(page: Page, state: string) {
  await expectNoSidewaysScroll(page, state)
  expect.soft(await clippedContent(page), `(f) ${state}: clipped content`).toEqual([])
}

/** (a), (c) and (d) for the page as it is now. */
async function expectNoSidewaysScroll(page: Page, state: string) {
  const m = await page.evaluate(() => {
    const content = document.querySelector('.app-content')!
    return {
      docScrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      contentScrollWidth: content.scrollWidth,
      contentClientWidth: content.clientWidth,
      small: [...document.querySelectorAll('input, textarea')]
        .filter((el) => {
          const box = el.getBoundingClientRect()
          return (
            (el as HTMLInputElement).type !== 'hidden' &&
            box.width > 0 &&
            box.height > 0 &&
            el.checkVisibility({ visibilityProperty: true })
          )
        })
        .map((el) => ({ el: el.outerHTML.slice(0, 120), size: getComputedStyle(el).fontSize }))
        .filter(({ size }) => parseFloat(size) < 16),
    }
  })
  expect
    .soft(m.docScrollWidth, `(a) ${state}: document scrollWidth`)
    .toBeLessThanOrEqual(m.innerWidth)
  expect
    .soft(m.contentScrollWidth, `(c) ${state}: .app-content scrollWidth`)
    .toBeLessThanOrEqual(m.contentClientWidth)
  if (m.innerWidth === 390) {
    expect.soft(m.small, `(d) ${state}: text fields under 16px`).toEqual([])
  }
}

/**
 * (a) to (d) and (f) for a route as it is without a backend. A route in CLIPPED_CONTENT_SKIPS
 * must still clip, as in the per-route test of responsive.spec.ts.
 */
export async function expectRouteFits(page: Page, path: string, projectName: string) {
  const shell =
    page.viewportSize()!.width >= 768 ? ['.app-header', '.app-sidebar'] : ['.app-header']
  expect.soft(await shellOverflow(page, shell), '(b) shell').toEqual([])

  const clipSkip = CLIPPED_CONTENT_SKIPS[projectName]?.[path]
  if (!clipSkip) return expectPageFits(page, path)
  await expectNoSidewaysScroll(page, path)
  expect
    .soft(
      await clippedContent(page),
      `(f) ${path} clips nothing now; remove it from CLIPPED_CONTENT_SKIPS (${clipSkip})`,
    )
    .not.toEqual([])
}
