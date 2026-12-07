import { mkdirSync, writeFileSync } from "node:fs"

import { screenReaderTest } from "@guidepup/playwright"
import { test as plainTest } from "@playwright/test"
import type { Page } from "@playwright/test"

import { harnessUrl, pageDriver, voiceDriver } from "./drivers.ts"
import type { Voice } from "./drivers.ts"
import { accessibleFocus, observe } from "./observe.ts"
import { scriptFor } from "./steps.ts"
import type { Driver, Shape, Step } from "./steps.ts"

const reader = process.env.SR ?? "none"
const allShapes = ["short", "focus", "focus-hover", "literal", "dialog", "focus-vo"] as const
const wantedShapes = process.env.SHAPES ? process.env.SHAPES.split(",").map((shape) => shape.trim()) : undefined
const shapes = allShapes.filter((shape) => wantedShapes === undefined || wantedShapes.includes(shape))

type Row = {
  readonly step: string
  readonly spoken: readonly string[]
  readonly voiceCursor?: string
  readonly seen?: unknown
  readonly tree?: unknown
  readonly skipped?: string
  readonly error?: string
}

function skipReason(step: Step, browserName: string): string | undefined {
  if (step.needs === "cdp" && browserName !== "chromium") return "needs Chromium's CDP"
  if (step.needs === "pointer" && reader === "nvda") return "Guidepup's capture around a Playwright click hung NVDA in runs 1 and 3"
  if (step.name === "End while open" && reader === "voiceover") return "Guidepup's End moves the page's focus under VoiceOver, as P1 recorded, and desynchronizes the later steps"
  if (step.needs === "voiceover" && reader !== "voiceover") return "needs VoiceOver's own navigation"
  if (step.needs === "macos" && (reader !== "voiceover" || process.platform !== "darwin")) return "needs macOS key input"
  return undefined
}

async function runScript(
  shape: Shape,
  page: Page,
  browserName: string,
  driver: Driver,
  speech: { readonly log: () => Promise<readonly string[]>; readonly cursor?: () => Promise<string>; readonly extra: string[] },
): Promise<void> {
  const rows: Row[] = []
  const label = `${reader}-${browserName}-${process.platform}`
  mkdirSync(`results/${label}`, { recursive: true })
  const save = () => {
    writeFileSync(`results/${label}/${shape}.json`, JSON.stringify(rows, null, 2))
  }
  for (const step of scriptFor(shape)) {
    const reason = skipReason(step, browserName)
    if (reason !== undefined) {
      rows.push({ step: step.name, spoken: [], skipped: reason })
      continue
    }
    const before = (await speech.log()).length
    speech.extra.length = 0
    let error: string | undefined
    try {
      await Promise.race([
        step.act(driver),
        new Promise((_, reject) => setTimeout(() => reject(new Error("step took over 90 s")), 90_000)),
      ])
    } catch (caught) {
      error = String(caught).slice(0, 400)
    }
    await page.waitForTimeout(reader === "none" ? 100 : 600)
    const spoken = [...(await speech.log()).slice(before), ...speech.extra]
    rows.push({
      step: step.name,
      spoken,
      voiceCursor: speech.cursor === undefined ? undefined : await speech.cursor().catch((caught: unknown) => `error: ${String(caught)}`),
      seen: await observe(page).catch((caught: unknown) => `error: ${String(caught)}`),
      tree: await accessibleFocus(page, browserName).catch((caught: unknown) => `error: ${String(caught)}`),
      error,
    })
    save()
  }
}

if (reader === "none") {
  for (const shape of shapes) {
    plainTest(`probe ${shape}`, async ({ page, browserName }) => {
      await runScript(shape, page, browserName, pageDriver(page, browserName), { log: async () => [], extra: [] })
    })
  }
} else {
  screenReaderTest.use({ screenReaderStartOptions: { capture: true } })
  screenReaderTest(`${reader} warm-up`, async ({ page, screenReader }) => {
    await page.goto(harnessUrl, { waitUntil: "load" })
    await (screenReader as unknown as Voice).navigateToWebContent()
  })
  for (const shape of shapes) {
    screenReaderTest(`${reader} ${shape}`, async ({ page, browserName, screenReader }) => {
      const voice = screenReader as unknown as Voice
      const extra: string[] = []
      await runScript(shape, page, browserName, voiceDriver(page, voice, extra), {
        log: () => voice.spokenPhraseLog(),
        cursor: () => voice.itemText(),
        extra,
      })
    })
  }
}
