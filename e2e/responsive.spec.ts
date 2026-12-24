/// <reference lib="dom" />
import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import {
  INVALID_REASON,
  IPV6_ADDRESS,
  LONG_SSID,
  connectAcceptedResponse,
  connectRejectedResponse,
  ipv6StatusResponse,
  STATUS_ERROR_DETAIL,
  serveWifi,
  serveWifiPage,
} from './fixtures/wifi'
import {
  CLIPPED_CONTENT_SKIPS,
  CONTENT_OVERFLOW_SKIPS,
  ROUTES,
  clippedContent,
  expectPageFits,
  settle,
  settleAnimations,
  shellOverflow,
  stubBackend,
} from './fixtures/pageFit'
import { serveInstanceConfig, serveModbusConfig } from './fixtures/settings'

// ==================== Responsive shell, every route, every viewport ====================
//
// Runs without a Talos backend: every /api request answers 503 and every /api WebSocket
// is closed, so each page renders its error/empty state the same way on every run.
// The shell (header, sidebar, drawer) must always fit the viewport. Page content that
// still overflows is listed in CONTENT_OVERFLOW_SKIPS with the ticket that fixes it.

test('covers every path declared in src/router/index.ts', () => {
  const source = readFileSync(new URL('../src/router/index.ts', import.meta.url), 'utf8')
  const declared = [...source.matchAll(/path:\s*'([^']+)'/g)].map((m) => m[1]!)
  expect(declared.length).toBeGreaterThan(0)

  const covered = (path: string) =>
    ROUTES.some((route) => {
      // Child paths are relative to their parent; dynamic segments match one segment.
      const pattern = (path.startsWith('/') ? path : `/${path}`).replace(/:[^/]+/g, '[^/]+')
      const regex = path.startsWith('/') ? `^${pattern}$` : `^/[^/]+${pattern}$`
      return new RegExp(regex).test(route)
    })
  expect(declared.filter((path) => !covered(path))).toEqual([])
})

for (const path of ROUTES) {
  test(`fits the viewport: ${path}`, async ({ page }, testInfo) => {
    await stubBackend(page)
    await page.goto(path)
    await settle(page)
    const { width, height } = page.viewportSize()!

    // (a) The document never scrolls sideways.
    const doc = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }))
    expect.soft(doc.scrollWidth, '(a) document scrollWidth').toBeLessThanOrEqual(doc.innerWidth)

    // (b) The shell fits. Never skippable: each tier's shell parts must be present, and
    // a missing one fails rather than being skipped.
    const header = page.locator('.app-header')
    const sidebar = page.locator('.app-sidebar')
    const toggle = page.locator('.nav-drawer-toggle')
    const drawer = page.locator('.app-nav-drawer')
    await expect(header, '(b) header is shown').toBeVisible()
    if (width >= 768) {
      await expect(sidebar, '(b) sidebar is shown at >= 768px').toBeVisible()
      await expect(toggle, '(b) no hamburger at >= 768px').toHaveCount(0)
      expect
        .soft(await shellOverflow(page, ['.app-header', '.app-sidebar']), '(b) shell')
        .toEqual([])
    } else {
      await expect(sidebar, '(b) no sidebar below 768px').toHaveCount(0)
      await expect(toggle, '(b) hamburger is shown below 768px').toBeVisible()
      expect.soft(await shellOverflow(page, ['.app-header']), '(b) shell').toEqual([])

      await toggle.click()
      await expect(drawer, '(b) the hamburger opens the drawer').toBeVisible()
      await expect(drawer).toBeInViewport({ ratio: 1 })
      expect.soft(await shellOverflow(page, ['.app-nav-drawer']), '(b) drawer').toEqual([])
      await page.keyboard.press('Escape')
      await expect(drawer, '(b) the drawer closes again').toBeHidden()
    }
    const main = await page.locator('.app-content').boundingBox()
    expect.soft(main!.x, '(b) main area left edge').toBeGreaterThanOrEqual(0)
    expect.soft(main!.x + main!.width, '(b) main area right edge').toBeLessThanOrEqual(width + 0.5)
    expect.soft(main!.y, '(b) main area top edge').toBeGreaterThanOrEqual(0)
    expect
      .soft(main!.y + main!.height, '(b) main area bottom edge')
      .toBeLessThanOrEqual(height + 0.5)

    // The shell is 100dvh with overflow hidden: only .app-content scrolls, never the page.
    const docHeight = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }))
    expect
      .soft(docHeight.scrollHeight, '(b) document scrollHeight')
      .toBeLessThanOrEqual(docHeight.innerHeight)

    // (c) Page content fits the main area, unless listed with the ticket that fixes it.
    const content = await page.evaluate(() => {
      const el = document.querySelector('.app-content')!
      return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }
    })
    const skip = CONTENT_OVERFLOW_SKIPS[testInfo.project.name]?.[path]
    if (skip) {
      testInfo.annotations.push({ type: 'content-overflow-skip', description: skip })
      expect
        .soft(
          content.scrollWidth,
          `(c) ${path} fits now; remove it from CONTENT_OVERFLOW_SKIPS (${skip})`,
        )
        .toBeGreaterThan(content.clientWidth)
    } else {
      expect
        .soft(content.scrollWidth, '(c) .app-content scrollWidth')
        .toBeLessThanOrEqual(content.clientWidth)
    }

    // (d) Phone only: no visible text field under 16px, which would zoom iOS on focus.
    if (width === 390) {
      const small = await page.evaluate(() =>
        [...document.querySelectorAll('input, textarea')]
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
      )
      expect.soft(small, '(d) text fields under 16px').toEqual([])
    }

    // (f) Nothing inside the page is clipped or hidden in a sideways scroller, unless
    // listed with the ticket that fixes it.
    const clipped = await clippedContent(page)
    const clipSkip = CLIPPED_CONTENT_SKIPS[testInfo.project.name]?.[path]
    if (clipSkip) {
      testInfo.annotations.push({ type: 'clipped-content-skip', description: clipSkip })
      expect
        .soft(
          clipped,
          `(f) ${path} clips nothing now; remove it from CLIPPED_CONTENT_SKIPS (${clipSkip})`,
        )
        .not.toEqual([])
    } else {
      expect.soft(clipped, '(f) clipped content').toEqual([])
    }
  })
}

// ==================== Header Wi-Fi dropdown, one route per viewport ====================
//
// The WiFiSelector menu is teleported to <body>, so (b) never sees it. It is opened on one
// route, in three backend states and both locales, and must keep 8px clear of both viewport
// edges with nothing in it cut off. Never skippable: every step either passes or fails.

const WIFI_DROPDOWN_ROUTE = '/dashboard'
const WIFI_STATES = ['no backend', 'connected', 'status error'] as const
/** The menu's title per locale, which also proves the locale switch took effect. */
const WIFI_MENU_TITLES = { 'zh-TW': 'WiFi 網絡', en: 'WiFi Networks' } as const
const WIFI_MENU_ERRORS = {
  'zh-TW': { interfaces: '介面：', status: '狀態：' },
  en: { interfaces: 'interfaces: ', status: 'status: ' },
} as const
const DEFAULT_INTERFACE = { 'zh-TW': 'wlan0 (預設)', en: 'wlan0 (default)' } as const

/** The open menu, found by its content rather than by the class that sizes it. */
const wifiMenu = (page: Page) =>
  page.locator('.el-dropdown__popper', { has: page.locator('.dropdown-header') })

/**
 * The app starts in zh-TW and does not restore a saved language, so switch in the UI.
 *
 * EXCEPTION: the app restores a saved language at startup (e2e/language.spec.ts).
 * Each test starts with empty storage, so it still starts in zh-TW here.
 */
async function switchToEnglish(page: Page, width: number) {
  const drawer = page.locator('.app-nav-drawer')
  if (width < 768) {
    await page.locator('.nav-drawer-toggle').click()
    await drawer.locator('.language-switcher').getByRole('button').click()
  } else {
    await page.locator('.app-header .language-switcher').getByRole('button').click()
  }
  const english = page.getByRole('menuitem', { name: /English/ })
  await english.click()
  if (width < 768) {
    // The open language menu traps focus, which pauses the drawer's Escape; it lets go
    // only after the click, and before the menu is hidden. So close the drawer after that.
    await expect(english).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
  }
}

/** Where the open menu and its content sit horizontally, measured in one pass. */
function wifiMenuGeometry(page: Page) {
  return wifiMenu(page).evaluate((popper) => {
    const vw = window.innerWidth
    const box = popper.getBoundingClientRect()
    const label = (el: Element) =>
      el.tagName.toLowerCase() +
      (typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : '')
    const wrap = popper.querySelector('.el-scrollbar__wrap')
    const outside = [...popper.querySelectorAll('*')]
      .filter((el) => {
        const b = el.getBoundingClientRect()
        return b.width > 0 && b.height > 0 && (b.left < box.left - 0.5 || b.right > box.right + 0.5)
      })
      .map((el) => label(el))
    // Text that does not wrap spills out of its element without widening it.
    const textOut: string[] = []
    const walker = document.createTreeWalker(popper, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement!
      const own = parent.getBoundingClientRect()
      const range = document.createRange()
      range.selectNodeContents(node)
      const runs = [...range.getClientRects()].filter((r) => r.width > 0)
      if (runs.some((r) => r.left < own.left - 0.5 || r.right > own.right + 0.5)) {
        textOut.push(`${label(parent)}: ${node.textContent!.trim().slice(0, 40)}`)
      }
    }
    return {
      vw,
      left: box.left,
      right: box.right,
      pageScrollWidth: document.documentElement.scrollWidth,
      // The menu's own scroll container: content wider than the menu scrolls inside it.
      contentOverflow: wrap ? wrap.scrollWidth - wrap.clientWidth : 'no .el-scrollbar__wrap',
      outside,
      textOut,
    }
  })
}

for (const state of WIFI_STATES) {
  for (const locale of ['zh-TW', 'en'] as const) {
    test(`header Wi-Fi dropdown fits the viewport: ${state}, ${locale}`, async ({ page }) => {
      await stubBackend(page)
      if (state !== 'no backend') {
        await serveWifi(page, state === 'connected' ? 'connected' : 'status-error')
      }
      await page.goto(WIFI_DROPDOWN_ROUTE)
      await settle(page)
      const { width } = page.viewportSize()!
      if (locale === 'en') await switchToEnglish(page, width)

      // Opening the menu refreshes the status once an interface is known; wait for that
      // answer and the content it brings, then for the menu's transition to finish.
      const trigger = page.locator('.app-header .wifi-selector .el-dropdown > .el-button')
      const refreshed =
        state === 'no backend'
          ? null
          : page.waitForResponse((r) => new URL(r.url()).pathname === '/api/wifi/status')
      await trigger.click()
      const menu = wifiMenu(page)
      await expect(menu, '(e) the Wi-Fi icon opens the menu').toBeVisible()
      await refreshed
      await expect(trigger).not.toHaveClass(/is-loading/)
      await expect(menu.locator('.dropdown-header .title')).toHaveText(WIFI_MENU_TITLES[locale])
      if (state === 'no backend') {
        await expect(menu.locator('.error-alert')).toContainText(
          WIFI_MENU_ERRORS[locale].interfaces,
        )
      } else if (state === 'connected') {
        await expect(menu.locator('.ssid')).toHaveText(LONG_SSID)
        await expect(menu.locator('.current-sub')).toContainText('192.168.100.123')
      } else {
        await expect(menu.locator('.error-alert')).toContainText(
          `${WIFI_MENU_ERRORS[locale].status}${STATUS_ERROR_DETAIL}`,
        )
      }
      await menu.evaluate((el) =>
        Promise.all(
          el
            .getAnimations({ subtree: true })
            .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
            // A cancelled animation (e.g. a spinner removed mid-turn) rejects with an
            // AbortError; it is over too. Any other rejection fails the test.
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

      // (e) The menu keeps 8px from both viewport edges and nothing in it is cut off.
      const g = await wifiMenuGeometry(page)
      expect.soft(g.left, '(e1) menu left edge, 8px clear').toBeGreaterThanOrEqual(8 - 0.5)
      expect.soft(g.right, '(e1) menu right edge, 8px clear').toBeLessThanOrEqual(g.vw - 8 + 0.5)
      expect.soft(g.pageScrollWidth, '(e2) page scrollWidth, menu open').toBeLessThanOrEqual(g.vw)
      expect.soft(g.contentOverflow, '(e3) menu content scrolls sideways by').toBe(0)
      expect.soft(g.outside, '(e4) elements sticking out of the menu').toEqual([])
      expect.soft(g.textOut, '(e5) text running out of its element').toEqual([])

      if (state === 'connected') {
        const line1 = (await menu.locator('.current-status').boundingBox())!
        const line2 = (await menu.locator('.current-sub').boundingBox())!
        expect
          .soft(line2.y, '(e6) wpa_state and IP sit under the SSID line')
          .toBeGreaterThanOrEqual(line1.y + line1.height - 0.5)
      }

      if (state !== 'no backend') {
        const select = menu.locator('.el-select')
        await expect(select, '(e7) the interface select shows it').toContainText(
          DEFAULT_INTERFACE[locale],
        )
        const box = (await select.boundingBox())!
        const menuBox = (await menu.boundingBox())!
        expect.soft(box.width, '(e7) interface select width').toBeGreaterThanOrEqual(150)
        expect.soft(box.height, '(e7) interface select height').toBeGreaterThanOrEqual(24)
        expect
          .soft(box.x, '(e7) interface select left, inside the menu')
          .toBeGreaterThanOrEqual(menuBox.x - 0.5)
        expect
          .soft(box.x + box.width, '(e7) interface select right, inside the menu')
          .toBeLessThanOrEqual(menuBox.x + menuBox.width + 0.5)
      }
    })
  }
}

// ==================== /debug/wifi with Wi-Fi data, one test per viewport ====================
//
// Without a backend the page has no status details, no scan rows and no configured
// networks, so the per-route test cannot see them clip. Here the page is served a
// connection to the 32-character SSID, a scan with an open and an invalid network,
// and a configured list. Every state must pass (a), (c), (d) and (f); none is skippable.
// At 390 that is the page as loaded, with the status card and the configured networks
// expanded, and with the connect sheet open.

test('/debug/wifi with Wi-Fi data fits and clips nothing', async ({ page }) => {
  await stubBackend(page)
  await serveWifiPage(page)
  await page.goto('/debug/wifi')
  await settle(page)
  const { width } = page.viewportSize()!
  const content = page.locator('.app-content')
  // The data arrived: the scan's last row and the configured list's rescue entry.
  await expect(content).toContainText('Cafe-Guest')

  if (width >= 768) {
    await expect(page.locator('.debug-network-page .el-col'), 'sm+ keeps two columns').toHaveCount(
      2,
    )
    await expect(page.locator('.wifi-status-details')).toBeVisible()
    await expect(page.locator('.configured-networks-card')).toContainText('TALOS-RESCUE')
    await expectPageFits(page, 'two columns')
    return
  }

  await expect(page.locator('.wifi-summary-row')).toContainText(LONG_SSID)
  await expectPageFits(page, 'loaded')

  // A full-length IPv6 address on the summary row: it ellipsizes like the SSID; the
  // full address is in the card the row expands. The page keeps it from here on.
  await page.route(
    (url) => url.pathname === '/api/wifi/status',
    (route) => route.fulfill({ json: ipv6StatusResponse }),
  )
  await page.locator('.toolbar .el-button').click()
  const summaryIp = page.locator('.wifi-summary-row-ip')
  await expect(summaryIp).toHaveText(IPV6_ADDRESS)
  await expectPageFits(page, 'loaded, with a full-length IPv6 address')
  await expect(summaryIp).toHaveCSS('text-overflow', 'ellipsis')
  // An IP that cannot shrink overflows its line without clipping anything (f) sees: it
  // runs over the badge, and the SSID beside it shrinks to nothing.
  const line = await page
    .locator('.wifi-summary-row-line')
    .evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }))
  expect
    .soft(line.scrollWidth, 'the summary line holds its SSID and IP within its width')
    .toBeLessThanOrEqual(line.clientWidth + 1)

  // The invalid network says why on its row, with no hover.
  const reason = page.locator('.wifi-network-invalid-reason')
  await expect(reason).toBeVisible()
  await expect(reason).toHaveText(INVALID_REASON)

  await page.locator('.wifi-summary-row').click()
  await expect(page.locator('.wifi-status-details')).toBeVisible()
  await page.locator('.configured-collapse .el-collapse-item__header').click()
  await expect(page.locator('.configured-networks-card')).toContainText('TALOS-RESCUE')
  await settleAnimations(page)
  await expectPageFits(page, 'status and configured networks expanded')

  await page.locator('button.wifi-network-row', { hasText: LONG_SSID }).click()
  const sheet = page.locator('.connect-sheet')
  await expect(sheet, 'tapping a network opens the sheet').toBeVisible()
  await expect(sheet.locator('.el-drawer__header')).toContainText(LONG_SSID)
  await expect(sheet.locator('input[type="password"]')).toBeVisible()
  await settleAnimations(page)
  await expect(sheet).toBeInViewport({ ratio: 1 })
  await expectPageFits(page, 'connect sheet open')

  // Connect results, in both places one can show, for the 32-character SSID: a definite
  // rejection in the sheet; an acceptance (with its poll alert) and no response under the
  // summary row.
  let answer: 'rejected' | 'accepted' | 'no response' = 'rejected'
  await page.route(
    (url) => url.pathname === '/api/wifi/connect',
    (route) =>
      answer === 'no response'
        ? route.abort('connectionreset')
        : route.fulfill({
            json: answer === 'rejected' ? connectRejectedResponse : connectAcceptedResponse,
          }),
  )
  const connectThroughConfirmation = async () => {
    await sheet.locator('.el-form .el-button--primary').click()
    const confirmation = page.locator('.el-message-box.connect-confirm')
    await expect(confirmation).toBeVisible()
    await confirmation.locator('.el-message-box__btns .el-button--primary').click()
    await expect(confirmation).toBeHidden()
  }
  await sheet.locator('input[type="password"]').fill('pw-1')

  // (i) A definite rejection stays in the sheet, above the form, with the password kept.
  await connectThroughConfirmation()
  const sheetResult = sheet.locator('.connect-result-sheet')
  await expect(sheetResult.locator('.connect-result-badge')).toHaveText('已拒絕')
  await expect(sheet.locator('input[type="password"]')).toHaveValue('pw-1')
  await settleAnimations(page)
  await expectPageFits(page, 'rejection in the sheet')
  const header = await sheet
    .locator('.el-drawer__header')
    .evaluate((el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }))
  expect
    .soft(header.scrollHeight, 'the sheet header keeps its height after a rejection')
    .toBeLessThanOrEqual(header.clientHeight)
  // The rejection is seen without scrolling, on this phone and on a short one: from the
  // top of the result (its badge) to the bottom of its reason. The details table below
  // them may run on; at 375x667 the whole card (592px) is taller than the sheet's body.
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 375, height: 667 },
  ]) {
    await page.setViewportSize(viewport)
    await settleAnimations(page)
    const top = (await sheetResult.boundingBox())!.y
    const reason = (await sheetResult.locator('.connect-result-reason').boundingBox())!
    const at = `${viewport.width}x${viewport.height}`
    expect.soft(top, `the rejection's top is in the viewport at ${at}`).toBeGreaterThanOrEqual(0)
    expect
      .soft(reason.y + reason.height, `the rejection's reason ends in the viewport at ${at}`)
      .toBeLessThanOrEqual(viewport.height + 0.5)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await settleAnimations(page)

  // (ii) An acceptance closes the sheet; the result and its poll alert show under the summary row.
  answer = 'accepted'
  await connectThroughConfirmation()
  await expect(sheet).toBeHidden()
  const pageResult = page.locator('.connect-result-page')
  await expect(pageResult.locator('.connect-result-badge')).toHaveText('已受理')
  await expect(pageResult.locator('.el-alert', { hasText: LONG_SSID })).toBeVisible()
  await settleAnimations(page)
  await expectPageFits(page, 'acceptance under the summary row')

  // (iii) No response closes the sheet too; "Result unknown" shows under the summary row.
  answer = 'no response'
  await page.locator('button.wifi-network-row', { hasText: LONG_SSID }).click()
  await expect(sheet).toBeVisible()
  await sheet.locator('input[type="password"]').fill('pw-2')
  await connectThroughConfirmation()
  await expect(sheet).toBeHidden()
  await expect(pageResult.locator('.connect-result-badge.el-tag--info')).toBeVisible()
  await expect(pageResult.locator('.connect-result-reason')).toBeVisible()
  await settleAnimations(page)
  await expectPageFits(page, 'no response under the summary row')
})

// ==================== Settings lists with data, one test per page and viewport ====================
//
// Without a backend /config/modbus and /config/instance render no rows, so the per-route
// test cannot see a squeezed table or a card that clips. Here each page is served data
// (e2e/fixtures/settings.ts) and every tab is checked with (a), (c), (d) and (f); none is
// skippable. Below 768px every list is cards, one per row; from 768px up, tables.

const SETTINGS_PAGES = [
  { path: '/config/modbus', serve: serveModbusConfig, rowsByTab: { buses: 2, devices: 4 } },
  {
    path: '/config/instance',
    serve: serveInstanceConfig,
    // Two inverter instances, one AI and one DI module; three pin-mapping models.
    rowsByTab: { instance: 4, pin_mapping: 3 },
  },
] as const

for (const { path, serve, rowsByTab } of SETTINGS_PAGES) {
  test(`${path} with data fits and clips nothing on every tab`, async ({ page }) => {
    await stubBackend(page)
    await serve(page)
    await page.goto(path)
    await settle(page)
    const { width } = page.viewportSize()!

    for (const [tab, rows] of Object.entries(rowsByTab)) {
      await page.locator(`#tab-${tab}`).click()
      const pane = page.locator(`#pane-${tab}`)
      await expect(pane).toBeVisible()
      if (width < 768) {
        await expect(pane.locator('.config-record'), `${tab}: one card per row`).toHaveCount(rows)
        await expect(pane.locator('.el-table'), `${tab}: no table below 768px`).toHaveCount(0)
      } else {
        await expect(
          pane.locator('.el-table__body-wrapper tbody tr'),
          `${tab}: one table row per row`,
        ).toHaveCount(rows)
        await expect(pane.locator('.config-record'), `${tab}: no cards from 768px`).toHaveCount(0)
      }
      await settleAnimations(page)
      await expectPageFits(page, `${path}, ${tab} tab`)
    }
  })
}
