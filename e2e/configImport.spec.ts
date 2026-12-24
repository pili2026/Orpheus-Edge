import { test, expect, type Request } from '@playwright/test'
import { serveModbusConfig } from './fixtures/settings'

// What the browser puts on the wire for a config import: a unit test ends at axios, and the
// multipart boundary is added after it. Runs without a Talos backend.

const FILE_TEXT = 'devices:\n  - model: TECO_VFD\n'

test('a config import leaves as multipart with its boundary and the file', async ({ page }) => {
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
  )
  await page.routeWebSocket(/\/api\//, (ws) => ws.close())
  await serveModbusConfig(page)
  const imports: Request[] = []
  await page.route(
    (url) => url.pathname === '/api/config/import/modbus_device',
    (route) => {
      imports.push(route.request())
      return route.fulfill({ json: { status: 'success' } })
    },
  )

  await page.goto('/config/modbus')
  await page.locator('.el-upload input[type="file"]').setInputFiles({
    name: 'modbus.yml',
    mimeType: 'application/yaml',
    buffer: Buffer.from(FILE_TEXT),
  })
  await expect.poll(() => imports.length).toBe(1)

  const request = imports[0]!
  expect(request.method()).toBe('POST')
  const contentType = (await request.headerValue('content-type'))!
  expect(contentType).toMatch(/^multipart\/form-data; boundary=\S+$/)
  const body = request.postDataBuffer()!.toString('utf8')
  expect(body.startsWith(`--${contentType.split('boundary=')[1]}`)).toBe(true)
  expect(body).toContain('name="file"; filename="modbus.yml"')
  expect(body).toContain(FILE_TEXT)
})
