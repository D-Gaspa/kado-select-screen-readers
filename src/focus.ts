let tabFrom: Element | undefined

document.addEventListener(
  "keydown",
  (event) => {
    tabFrom = event.key === "Tab" && !event.isComposing ? (document.activeElement ?? undefined) : undefined
  },
  true,
)
document.addEventListener(
  "pointerdown",
  () => {
    tabFrom = undefined
  },
  true,
)

export function reachedByTab(relatedTarget: EventTarget | null): boolean {
  const from = tabFrom
  tabFrom = undefined
  return from !== undefined && relatedTarget === from
}

export function focusNextField(field: HTMLElement): void {
  focusBeside(field, 1)
}

export function focusPreviousField(field: HTMLElement): void {
  focusBeside(field, -1)
}

function focusBeside(field: HTMLElement, step: 1 | -1): void {
  const form = field.closest("form")
  if (form === null) return
  const controls = [...form.querySelectorAll<HTMLElement>("input, button, select, [tabindex='0']")].filter(
    (element) =>
      !element.hasAttribute("disabled") &&
      element.tabIndex >= 0 &&
      !element.hasAttribute("data-base-ui-focus-guard") &&
      element.getAttribute("aria-hidden") !== "true",
  )
  controls[controls.indexOf(field) + step]?.focus()
}

export function isLetter(event: { readonly key: string; readonly ctrlKey: boolean; readonly metaKey: boolean; readonly altKey: boolean }): boolean {
  return event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey
}

export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
}

export function search<Option extends { readonly label: string }>(options: readonly Option[], query: string): readonly Option[] {
  const wanted = fold(query.trim())
  if (wanted === "") return options
  const starts = options.filter((option) => fold(option.label).startsWith(wanted))
  const inside = options.filter((option) => !fold(option.label).startsWith(wanted) && fold(option.label).includes(wanted))
  return [...starts, ...inside]
}
