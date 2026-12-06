import { useEffect, useLayoutEffect, useRef } from "react"
import type { FocusEvent as ReactFocusEvent, KeyboardEvent as ReactKeyboardEvent } from "react"

import { focusNextField, focusPreviousField } from "./focus.ts"

type BaseKeyEvent = ReactKeyboardEvent<HTMLElement> & { readonly preventBaseUIHandler?: () => void }

export function tabStopsIn(scope: Element): readonly HTMLElement[] {
  return [...scope.querySelectorAll<HTMLElement>("input, button, select, textarea, [tabindex]")].filter(
    (element) => !element.hasAttribute("disabled") && element.tabIndex >= 0 && !element.hasAttribute("data-base-ui-focus-guard"),
  )
}

export function leaveByTab(event: BaseKeyEvent, field: HTMLElement | null, close: () => void): boolean {
  if (event.key !== "Tab" || event.ctrlKey || event.metaKey || event.altKey || field === null) return false
  const step = event.shiftKey ? -1 : 1
  const stops = tabStopsIn(event.currentTarget)
  const at = stops.indexOf(document.activeElement as HTMLElement)
  if (at >= 0 && stops[at + step] !== undefined) return false
  event.preventDefault()
  event.preventBaseUIHandler?.()
  close()
  if (step === 1) focusNextField(field)
  else focusPreviousField(field)
  return true
}

export function useCloseOnLeave(open: boolean, inside: () => readonly (Element | null)[], close: () => void): void {
  const latest = useRef({ inside, close })
  latest.current = { inside, close }
  useEffect(() => {
    if (!open) return
    const leave = (event: FocusEvent) => {
      const target = event.target as Node
      if (!latest.current.inside().some((element) => element?.contains(target) === true)) latest.current.close()
    }
    document.addEventListener("focusin", leave)
    return () => {
      document.removeEventListener("focusin", leave)
    }
  }, [open])
}

export type EntryFocus = {
  readonly attach: () => void
  readonly onFocus: (event: ReactFocusEvent<HTMLElement>) => void
  readonly end: () => void
}

export function useEntryFocus(open: boolean, target: () => HTMLElement | null): EntryFocus {
  const pending = useRef(false)
  const wasOpen = useRef(false)
  const targetRef = useRef(target)
  const shownWatch = useRef<MutationObserver | undefined>(undefined)
  const frame = useRef<number | undefined>(undefined)
  targetRef.current = target

  function end(): void {
    pending.current = false
    if (frame.current !== undefined) cancelAnimationFrame(frame.current)
    frame.current = undefined
    shownWatch.current?.disconnect()
    shownWatch.current = undefined
  }

  function enter(): void {
    if (!pending.current || frame.current !== undefined) return
    frame.current = requestAnimationFrame(() => {
      frame.current = undefined
      focusTarget()
    })
  }

  function focusTarget(): void {
    if (!pending.current) return
    const element = targetRef.current()
    if (element === null || document.activeElement === element) return
    element.focus({ preventScroll: true })
    if (document.activeElement === element) {
      element.scrollIntoView({ block: "nearest" })
      return
    }
    const hiddenBy = element.closest("[hidden]")
    if (hiddenBy === null || shownWatch.current !== undefined) return
    const watch = new MutationObserver(() => {
      if (hiddenBy.hasAttribute("hidden")) return
      watch.disconnect()
      shownWatch.current = undefined
      enter()
    })
    watch.observe(hiddenBy, { attributes: true, attributeFilter: ["hidden"] })
    shownWatch.current = watch
  }

  useEffect(() => {
    if (!open) return
    const keyFirst = (event: KeyboardEvent) => {
      if (!pending.current || ["Shift", "Control", "Alt", "Meta"].includes(event.key)) return
      if (event.key !== "Tab") focusTarget()
      end()
    }
    const pressFirst = () => {
      end()
    }
    document.addEventListener("keydown", keyFirst, true)
    document.addEventListener("pointerdown", pressFirst, true)
    return () => {
      document.removeEventListener("keydown", keyFirst, true)
      document.removeEventListener("pointerdown", pressFirst, true)
    }
  }, [open])

  useLayoutEffect(() => {
    if (open && !wasOpen.current) pending.current = true
    if (!open) end()
    wasOpen.current = open
    if (open) enter()
  })

  return {
    attach: enter,
    onFocus: (event) => {
      if (pending.current && event.target !== targetRef.current()) enter()
    },
    end,
  }
}
