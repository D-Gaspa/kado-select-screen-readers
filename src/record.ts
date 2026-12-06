export type HarnessEvent = {
  readonly type: string
  readonly key?: string
  readonly target: string
  readonly data?: string
  readonly at: number
}

declare global {
  interface Window {
    harnessEvents: HarnessEvent[]
  }
}

window.harnessEvents = []

function describe(target: EventTarget | null): string {
  if (!(target instanceof Element)) return String(target)
  const role = target.getAttribute("role") ?? target.tagName.toLowerCase()
  const name = target.getAttribute("aria-label") ?? (target.id || (role === "option" ? (target.textContent?.trim() ?? "") : ""))
  return `${role}#${name}`
}

for (const type of ["keydown", "compositionstart", "compositionupdate", "compositionend", "paste", "beforeinput", "input", "focusin"]) {
  document.addEventListener(
    type,
    (event) => {
      const data =
        event instanceof CompositionEvent || event instanceof InputEvent
          ? (event.data ?? undefined)
          : event instanceof ClipboardEvent
            ? event.clipboardData?.getData("text/plain")
            : undefined
      window.harnessEvents.push({
        type,
        key: event instanceof KeyboardEvent ? event.key : undefined,
        target: describe(event.target),
        data,
        at: Math.round(performance.now()),
      })
    },
    true,
  )
}

new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    const target = mutation.target
    if (!(target instanceof Element)) continue
    const id = target.getAttribute("aria-activedescendant")
    window.harnessEvents.push({
      type: "activedescendant",
      target: describe(target),
      data: id === null ? "none" : `${id} ${document.getElementById(id) === null ? "MISSING" : "valid"}`,
      at: Math.round(performance.now()),
    })
  }
}).observe(document, { attributes: true, attributeFilter: ["aria-activedescendant"], subtree: true })
