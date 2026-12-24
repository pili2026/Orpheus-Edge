/// <reference lib="dom" />
import type { Locator } from '@playwright/test'

// Where elements sit relative to each other.

/** Per form item with a label: true when the label sits above its field, false beside it. */
export const labelsAboveFields = (form: Locator) =>
  form.locator('.el-form-item:has(.el-form-item__label)').evaluateAll((items) =>
    items.map((item) => {
      const label = item.querySelector('.el-form-item__label')!.getBoundingClientRect()
      const field = item.querySelector('.el-form-item__content')!.getBoundingClientRect()
      return label.bottom <= field.top + 0.5
    }),
  )

/** The two elements share a line. */
export async function sameLine(a: Locator, b: Locator) {
  const [first, second] = [(await a.boundingBox())!, (await b.boundingBox())!]
  return first.y < second.y + second.height && second.y < first.y + first.height
}

/** Pairs of the matched elements whose boxes overlap. */
export const overlapping = (elements: Locator) =>
  elements.evaluateAll((els) => {
    const name = (el: Element) => el.textContent!.trim().slice(0, 30)
    const boxes = els.map((el) => el.getBoundingClientRect())
    return els.flatMap((el, i) =>
      els.slice(i + 1).flatMap((other, k) => {
        const [a, b] = [boxes[i]!, boxes[i + 1 + k]!]
        const apart =
          a.right <= b.left + 0.5 ||
          b.right <= a.left + 0.5 ||
          a.bottom <= b.top + 0.5 ||
          b.bottom <= a.top + 0.5
        return apart ? [] : [`${name(el)} / ${name(other)}`]
      }),
    )
  })

/** The matched elements whose content reaches above or below their own border. */
export const spillingOut = (elements: Locator) =>
  elements.evaluateAll((els) =>
    els
      .filter((el) => {
        const own = el.getBoundingClientRect()
        const range = document.createRange()
        range.selectNodeContents(el)
        return [...range.getClientRects()].some(
          (r) => r.top < own.top - 0.5 || r.bottom > own.bottom + 0.5,
        )
      })
      .map((el) => el.textContent!.trim()),
  )
