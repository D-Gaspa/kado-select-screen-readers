import { Select } from "@base-ui/react/select"
import { useCallback, useId, useLayoutEffect, useRef, useState } from "react"
import type { FocusEvent as ReactFocusEvent, KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react"

import { focusNextField, focusPreviousField, fold, isLetter, reachedByTab } from "./focus.ts"

type Option = { readonly value: string; readonly label: string }
type After = "next" | "previous" | "field" | "stay"
type BaseKeyEvent<T> = ReactKeyboardEvent<T> & { preventBaseUIHandler: () => void }

export function FocusList({
  label,
  options,
  placeholder,
}: {
  readonly label: string
  readonly options: readonly Option[]
  readonly placeholder: string
}): ReactNode {
  const [value, setValue] = useState<string | undefined>()
  const [open, setOpen] = useState(false)
  const field = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement | null>(null)
  const after = useRef<After>("stay")
  const enterTook = useRef(false)
  const entry = useRef<string | undefined>(undefined)
  const labelId = `${useId()}-label`
  const values = options.map((option) => option.value)

  function show(start: string | undefined): void {
    entry.current = start ?? value ?? values[0]
    setOpen(true)
  }

  function close(then: After): void {
    entry.current = undefined
    after.current = then
    setOpen(false)
  }

  function optionElement(option: string): HTMLElement | null {
    return popup.current?.querySelector<HTMLElement>(`[data-option="${option}"]`) ?? null
  }

  function enter(): void {
    if (entry.current === undefined) return
    const option = optionElement(entry.current)
    if (option !== null && document.activeElement !== option) option.focus()
  }

  const attachPopup = useCallback((element: HTMLDivElement | null) => {
    popup.current = element
    if (element !== null) enter()
  }, [])

  function nextStarting(letter: string, from: string | undefined): string | undefined {
    const start = from === undefined ? -1 : values.indexOf(from)
    const turned = [...options.slice(start + 1), ...options.slice(0, start + 1)]
    return turned.find((option) => fold(option.label).startsWith(fold(letter)))?.value
  }

  useLayoutEffect(() => {
    if (open) {
      enter()
      return
    }
    if (field.current === null) return
    const then = after.current
    after.current = "stay"
    if (then === "next") focusNextField(field.current)
    else if (then === "previous") focusPreviousField(field.current)
    else if (then === "field") field.current.focus()
  })

  function handleTriggerKeyDown(event: BaseKeyEvent<HTMLButtonElement>): void {
    if (open || !isLetter(event)) return
    event.preventDefault()
    event.preventBaseUIHandler()
    show(nextStarting(event.key, value))
  }

  function handlePopupKeyDown(event: BaseKeyEvent<HTMLDivElement>): void {
    const focused = document.activeElement?.getAttribute("data-option") ?? undefined
    const at = focused === undefined ? -1 : values.indexOf(focused)
    const moveTo = (option: string | undefined) => {
      event.preventDefault()
      event.preventBaseUIHandler()
      if (option !== undefined) optionElement(option)?.focus()
    }
    if (event.key === "ArrowDown") moveTo(values[Math.min(at + 1, values.length - 1)])
    else if (event.key === "ArrowUp") moveTo(values[Math.max(at - 1, 0)])
    else if (event.key === "Home") moveTo(values[0])
    else if (event.key === "End") moveTo(values.at(-1))
    else if (isLetter(event)) moveTo(nextStarting(event.key, focused))
    else if (event.key === "Tab") {
      event.preventDefault()
      event.preventBaseUIHandler()
      close(event.shiftKey ? "previous" : "next")
    }
  }

  function handlePopupFocus(event: ReactFocusEvent<HTMLDivElement>): void {
    if (entry.current !== undefined && event.target.getAttribute("data-option") !== entry.current) enter()
  }

  function settle(): void {
    entry.current = undefined
  }

  const shown = options.find((option) => option.value === value)

  return (
    <div className="field">
      <span className="label" id={labelId}>
        {label}
      </span>
      <Select.Root<string>
        items={options}
        modal={false}
        highlightItemOnHover={false}
        open={open}
        value={value ?? null}
        onOpenChange={(next, details) => {
          if (next) {
            show(undefined)
            return
          }
          const reason = details.reason
          const then: After = reason === "focus-out" || reason === "outside-press" ? "stay" : reason === "item-press" && enterTook.current ? "next" : "field"
          enterTook.current = false
          close(then)
        }}
        onValueChange={(next, details) => {
          if (details.reason !== "item-press" || next === null) {
            details.cancel()
            return
          }
          setValue(next)
        }}
      >
        <Select.Trigger
          ref={field}
          className="choice"
          aria-labelledby={labelId}
          aria-required
          data-value={value ?? ""}
          onKeyDown={handleTriggerKeyDown}
          onFocus={(event) => {
            if (value === undefined && reachedByTab(event.relatedTarget)) show(undefined)
          }}
        >
          <span className={shown === undefined ? "placeholder" : undefined}>{shown?.label ?? placeholder}</span>
          <svg aria-hidden className="arrow" width="12" height="12" viewBox="0 0 12 12">
            <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner sideOffset={4} align="start" alignItemWithTrigger={false}>
            <Select.Popup
              ref={attachPopup}
              className="popup"
              finalFocus={false}
              onFocus={handlePopupFocus}
              onKeyDown={handlePopupKeyDown}
              onKeyDownCapture={(event) => {
                settle()
                enterTook.current = event.key === "Enter"
              }}
              onPointerDownCapture={() => {
                settle()
                enterTook.current = false
              }}
              onPointerMoveCapture={settle}
            >
              <Select.List className="list" aria-labelledby={labelId}>
                {options.map((option) => (
                  <Select.Item key={option.value} data-option={option.value} value={option.value} label={option.label} className="option">
                    <Select.ItemText>{option.label}</Select.ItemText>
                    <Select.ItemIndicator aria-hidden> ✓</Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </div>
  )
}
