import { execFileSync } from "node:child_process"

import type { Page } from "@playwright/test"

import type { Driver } from "./steps.ts"

export const harnessUrl = "http://localhost:4173/kado-select-screen-readers/"

export type Voice = {
  readonly press: (key: string, options?: { readonly capture?: true }) => Promise<void>
  readonly type: (text: string, options?: { readonly capture?: true }) => Promise<void>
  readonly capture: <T>(action: () => Promise<T>, options?: { readonly capture?: true }) => Promise<{ readonly spokenPhrase: string }>
  readonly spokenPhraseLog: () => Promise<string[]>
  readonly itemText: () => Promise<string>
  readonly navigateToWebContent: () => Promise<void>
  readonly perform: (command: unknown, options?: { readonly capture?: true }) => Promise<void>
  readonly keyboardCommands: { readonly moveToNext: unknown; readonly moveToPrevious: unknown }
}

async function compose(page: Page, text: string): Promise<void> {
  const session = await page.context().newCDPSession(page)
  try {
    for (let length = 1; length <= text.length; length++) {
      const part = text.slice(0, length)
      await session.send("Input.imeSetComposition", { text: part, selectionStart: part.length, selectionEnd: part.length })
    }
    await session.send("Input.insertText", { text })
  } finally {
    await session.detach()
  }
}

async function load(page: Page, query: string): Promise<void> {
  await page.goto(harnessUrl + query, { waitUntil: "load" })
  await page.locator("#nombre").waitFor()
}

function setSystemClipboard(text: string): void {
  if (process.platform === "darwin") execFileSync("pbcopy", { input: text })
  else if (process.platform === "win32") execFileSync("powershell", ["-NoProfile", "-Command", `Set-Clipboard -Value '${text}'`])
  else throw new Error("no system clipboard on this platform")
}

export function pageDriver(page: Page, browserName: string): Driver {
  return {
    press: (key) => page.keyboard.press(key),
    type: (text) => page.keyboard.type(text),
    clickOption: (name) => page.getByRole("option", { name, exact: true }).click(),
    hoverOption: (name) => page.getByRole("option", { name, exact: true }).hover(),
    paste: async (text) => {
      if (browserName === "chromium") await page.context().grantPermissions(["clipboard-read", "clipboard-write"])
      await page.evaluate((value) => navigator.clipboard.writeText(value), text)
      await page.keyboard.press("ControlOrMeta+v")
    },
    compose: (text) => compose(page, text),
    deadAcute: async () => {},
    voiceMove: async () => {},
    start: async (query) => {
      await load(page, query)
      await page.locator("#nombre").focus()
    },
  }
}

export function voiceDriver(page: Page, voice: Voice, spoken: string[]): Driver {
  let reachedContent = false
  const heard = async (action: () => Promise<unknown>) => {
    const captured = await voice.capture(action, { capture: true })
    if (captured.spokenPhrase !== "") spoken.push(`[captured] ${captured.spokenPhrase}`)
  }
  return {
    press: (key) => voice.press(key, { capture: true }),
    type: (text) => voice.type(text, { capture: true }),
    clickOption: (name) => heard(() => page.getByRole("option", { name, exact: true }).click()),
    hoverOption: (name) => heard(() => page.getByRole("option", { name, exact: true }).hover()),
    paste: async (text) => {
      setSystemClipboard(text)
      await voice.press(process.platform === "darwin" ? "Command+v" : "Control+v", { capture: true })
    },
    compose: (text) => heard(() => compose(page, text)),
    deadAcute: async () => {
      await voice.press("Option+e", { capture: true })
      await voice.type("e", { capture: true })
    },
    voiceMove: (direction) =>
      voice.perform(direction === "next" ? voice.keyboardCommands.moveToNext : voice.keyboardCommands.moveToPrevious, { capture: true }),
    start: async (query) => {
      await load(page, query)
      if (!reachedContent) {
        await voice.navigateToWebContent()
        reachedContent = true
      }
      await heard(() => page.locator("#nombre").focus())
    },
  }
}
