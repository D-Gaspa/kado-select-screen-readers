import { Select } from "@base-ui/react/select"
import { useId, useLayoutEffect, useRef, useState } from "react"
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react"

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
  const popup = useRef<HTMLDivElement>(null)
  const after = useRef<After>("stay")
  const enterTook = useRef(false)
  const entry = useRef<string | undefined>(undefined)
  const id = useId()
  const labelId = `${id}-label`
  const values = options.map((option) => option.value)

  function show(start: string | undefined): void {
    entry.current = start ?? value ?? values[0]
    setOpen(true)
  }

  function enter(): void {
    if (entry.current === undefined) return
    const option = popup.current?.querySelector<HTMLElement>(`[data-option="${entry.current}"]`)
    if (option === null || option === undefined) return
    entry.current = undefined
    option.focus()
  }

  function close(then: After): void {
    after.current = then
    setOpen(false)
  }

  function nextStarting(letter: string, from: string | undefined): string | undefined {
    const start = from === undefined ? -1 : values.indexOf(from)
    const turned = [...options.slice(start + 1), ...options.slice(0, start + 1)]
    return turned.find((option) => fold(option.label).startsWith(fold(letter)))?.value
  }

  function focusOption(option: string): void {
    popup.current?.querySelector<HTMLElement>(`[data-option="${option}"]`)?.focus()
  }

  useLayoutEffect(() => {
    if (open || field.current === null) return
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
    if (event.key === "Tab") {
      event.preventDefault()
      event.preventBaseUIHandler()
      close(event.shiftKey ? "previous" : "next")
    } else if (isLetter(event)) {
      event.preventDefault()
      event.preventBaseUIHandler()
      const match = nextStarting(event.key, focused)
      if (match !== undefined) focusOption(match)
    }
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
        onOpenChangeComplete={(opened) => {
          if (opened) enter()
          else entry.current = undefined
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
              ref={popup} className="popup" finalFocus={false} onKeyDown={handlePopupKeyDown}
              onKeyDownCapture={(event) => {
                entry.current = undefined
                enterTook.current = event.key === "Enter"
              }}
              onPointerDownCapture={() => {
                entry.current = undefined
                enterTook.current = false
              }}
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
