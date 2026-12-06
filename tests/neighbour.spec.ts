import { mkdirSync, writeFileSync } from "node:fs"

import { test } from "@playwright/test"
import type { Page } from "@playwright/test"

import { harnessUrl } from "./drivers.ts"

async function where(page: Page): Promise<unknown> {
  return page.evaluate(() => {
    const active = document.activeElement
    return {
      focused: `${active?.getAttribute("role") ?? active?.tagName.toLowerCase()} ${active?.textContent?.trim().slice(0, 20) ?? ""}`,
      openLists: [...document.querySelectorAll("[role='combobox'][aria-expanded='true']")].map((field) => field.getAttribute("aria-labelledby")),
    }
  })
}

for (const motion of ["no-preference", "reduce"] as const) {
  test.describe(motion, () => {
    test.use({ reducedMotion: motion })
    test(`Tab from an open list onto an empty neighbour, motion ${motion}`, async ({ page, browserName }) => {
      await page.goto(`${harnessUrl}?shape=pair`)
      await page.locator("#nombre").focus()
      const rows: unknown[] = []
      await page.keyboard.press("Tab")
      await page.waitForTimeout(400)
      rows.push({ step: "Tab onto the first empty list", seen: await where(page) })
      await page.keyboard.press("Tab")
      await page.waitForTimeout(400)
      rows.push({ step: "Tab while open onto the empty neighbour", seen: await where(page) })
      await page.keyboard.press("Shift+Tab")
      await page.waitForTimeout(400)
      rows.push({ step: "Shift+Tab while open back onto the first list", seen: await where(page) })
      mkdirSync(`results/neighbour-${browserName}`, { recursive: true })
      writeFileSync(`results/neighbour-${browserName}/${motion}.json`, JSON.stringify(rows, null, 2))
    })
  })
}
