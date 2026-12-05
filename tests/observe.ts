import type { Page } from "@playwright/test"

export type Seen = {
  readonly focused: {
    readonly tag: string
    readonly id: string
    readonly role: string | null
    readonly name: string
    readonly expanded: string | null
    readonly haspopup: string | null
    readonly activeDescendant: string | null
    readonly activeOption: string | null
    readonly activeValid: boolean | null
    readonly editable: boolean
  }
  readonly value: string
  readonly query: string
  readonly listShown: boolean
  readonly events: readonly unknown[]
}

export async function observe(page: Page): Promise<Seen> {
  return page.evaluate(() => {
    const active = document.activeElement as HTMLElement | null
    const descendant = active?.getAttribute("aria-activedescendant") ?? null
    const option = descendant === null ? null : document.getElementById(descendant)
    const labelledBy = active?.getAttribute("aria-labelledby")
    const name =
      active?.getAttribute("aria-label") ??
      (labelledBy ? (document.getElementById(labelledBy)?.textContent ?? "") : (active?.closest("label")?.querySelector(".label")?.textContent ?? active?.textContent ?? ""))
    const field = document.querySelector<HTMLElement>("[data-value]")
    const search = document.querySelector<HTMLInputElement>("input.search")
    const events = window.harnessEvents.splice(0)
    return {
      focused: {
        tag: active?.tagName.toLowerCase() ?? "none",
        id: active?.id ?? "",
        role: active?.getAttribute("role") ?? null,
        name: name.trim(),
        expanded: active?.getAttribute("aria-expanded") ?? null,
        haspopup: active?.getAttribute("aria-haspopup") ?? null,
        activeDescendant: descendant,
        activeOption: option?.textContent?.trim() ?? null,
        activeValid: descendant === null ? null : option !== null,
        editable: active instanceof HTMLInputElement ? !active.readOnly : (active?.isContentEditable ?? false),
      },
      value: field?.dataset.value ?? "",
      query: search?.value ?? "",
      listShown: document.querySelector("[role='listbox']") !== null,
      events,
    }
  })
}

export async function accessibleFocus(page: Page, browserName: string): Promise<unknown> {
  if (browserName === "chromium") {
    const session = await page.context().newCDPSession(page)
    try {
      const { result } = await session.send("Runtime.evaluate", { expression: "document.activeElement" })
      if (result.objectId === undefined) return { source: "chromium AX tree", node: null }
      const { nodes } = await session.send("Accessibility.getPartialAXTree", { objectId: result.objectId, fetchRelatives: false })
      const node = nodes[0] as { role?: { value?: string }; name?: { value?: string }; value?: { value?: string }; properties?: { name: string; value: { value?: unknown; relatedNodes?: { text?: string; idref?: string }[] } }[] } | undefined
      const properties = Object.fromEntries(
        (node?.properties ?? []).map((property) => [
          property.name,
          property.value.relatedNodes?.map((related) => related.text ?? related.idref).join(" ") ?? property.value.value,
        ]),
      )
      return { source: "chromium AX tree", role: node?.role?.value, name: node?.name?.value, value: node?.value?.value, properties }
    } finally {
      await session.detach()
    }
  }
  const snapshot = await page.locator("*:focus").ariaSnapshot().catch((error: unknown) => String(error))
  return { source: "Playwright aria snapshot (WebKit has no CDP AX tree)", snapshot }
}
