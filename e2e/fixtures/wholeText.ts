/// <reference lib="dom" />
import { expect, type Locator } from '@playwright/test'

/**
 * Every text below `root` lies inside the viewport's width and inside each element around it
 * that clips. A field scrolls its own text, so an `input` holds no text here. A select's
 * one-line value ends in an ellipsis by design and is skipped.
 */
export async function expectTextsWhole(root: Locator, state: string) {
  const cut = await root.evaluate((element) => {
    const problems: string[] = []
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const range = document.createRange()
      range.selectNodeContents(node)
      const text = range.getBoundingClientRect()
      if (text.width === 0) continue
      const name = `"${node.textContent!.trim()}"`
      if (text.left < -0.5 || text.right > window.innerWidth + 0.5) problems.push(`${name}: screen`)
      for (let el = node.parentElement; el; el = el === element ? null : el.parentElement) {
        const style = getComputedStyle(el)
        if (style.textOverflow === 'ellipsis') break
        if (style.overflowX === 'visible' && el !== element) continue
        const box = el.getBoundingClientRect()
        if (text.left < box.left - 0.5 || text.right > box.right + 0.5) {
          problems.push(`${name}: .${el.className}`)
        }
      }
    }
    return problems
  })
  expect.soft(cut, `${state}: texts cut off`).toEqual([])
}
