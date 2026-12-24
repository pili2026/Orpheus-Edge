import type { Page } from '@playwright/test'

/** The menu's first entries, in order; their texts follow the language. */
const MENU_ORDER = ['/dashboard', '/monitor'] as const

/** Goes to a page from the app's own menu, which on a phone opens from the hamburger. */
export async function openFromMenu(page: Page, path: (typeof MENU_ORDER)[number]) {
  const phone = page.viewportSize()!.width < 768
  if (phone) await page.locator('.nav-drawer-toggle').click()
  const menu = page.locator(phone ? '.app-nav-drawer .sidebar-menu' : '.app-sidebar .sidebar-menu')
  await menu.locator('.el-menu-item').nth(MENU_ORDER.indexOf(path)).click()
}
