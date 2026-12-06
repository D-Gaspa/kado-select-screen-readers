import { mkdirSync, writeFileSync } from "node:fs"

import { devices, test } from "@playwright/test"

import { harnessUrl } from "./drivers.ts"
import { observe } from "./observe.ts"

const { defaultBrowserType: _browser, ...iPhone } = devices["iPhone 15"]

test.skip(process.env.BROWSER !== "webkit", "the phone probe runs once, in WebKit")
test.use(iPhone)

for (const shape of ["literal", "dialog"] as const) {
  test(`phone tap ${shape}`, async ({ page, browserName }) => {
    await page.goto(`${harnessUrl}?shape=${shape}`)
    const rows: unknown[] = []
    await page.locator("[data-value]").tap()
    await page.waitForTimeout(400)
    rows.push({ step: "tap the field", seen: await observe(page) })
    const search = page.locator("input.search")
    if (await search.isVisible()) {
      await search.tap()
      await page.waitForTimeout(400)
      rows.push({ step: "tap the search box", seen: await observe(page) })
    }
    mkdirSync(`results/phone-${browserName}`, { recursive: true })
    writeFileSync(`results/phone-${browserName}/${shape}.json`, JSON.stringify(rows, null, 2))
  })
}

test("phone tap focus", async ({ page, browserName }) => {
  await page.goto(`${harnessUrl}?shape=focus`)
  const rows: unknown[] = []
  await page.locator("[data-value]").tap()
  await page.waitForTimeout(400)
  rows.push({ step: "tap the field", seen: await observe(page) })
  await page.getByRole("option", { name: "Kilogramos", exact: true }).tap()
  await page.waitForTimeout(400)
  rows.push({ step: "tap Kilogramos", seen: await observe(page) })
  await page.locator("[data-value]").tap()
  await page.waitForTimeout(400)
  rows.push({ step: "tap the field again", seen: await observe(page) })
  mkdirSync(`results/phone-${browserName}`, { recursive: true })
  writeFileSync(`results/phone-${browserName}/focus.json`, JSON.stringify(rows, null, 2))
})
