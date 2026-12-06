import { Select } from "@base-ui/react/select"
import { useCallback, useId, useLayoutEffect, useRef, useState } from "react"
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from "react"

import { focusNextField, fold, isLetter, reachedByTab } from "./focus.ts"
import { leaveByTab, useCloseOnLeave, useEntryFocus } from "./list-keys.ts"

type Option = { readonly value: string; readonly label: string }
type After = "next" | "field" | "stay"
type BaseKeyEvent<T> = ReactKeyboardEvent<T> & { preventBaseUIHandler: () => void }

const typeaheadMs = 750

export function FocusList({
  label,
  options,
  placeholder,
  hover = "style",
}: {
  readonly label: string
  readonly options: readonly Option[]
  readonly placeholder: string
  readonly hover?: "style" | "moves"
}): ReactNode {
  const [value, setValue] = useState<string | undefined>()
  const [open, setOpen] = useState(false)
  const [entry, setEntry] = useState<string | undefined>()
  const field = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement | null>(null)
  const after = useRef<After>("stay")
  const enterTook = useRef(false)
  const typed = useRef({ text: "", at: Number.NEGATIVE_INFINITY })
  const labelId = `${useId()}-label`
  const values = options.map((option) => option.value)

  const optionElement = (option: string | undefined) =>
    option === undefined ? null : (popup.current?.querySelector<HTMLElement>(`[data-option="${option}"]`) ?? null)

  const entryFocus = useEntryFocus(open, () => optionElement(entry))

  const attachPopup = useCallback(
    (element: HTMLDivElement | null) => {
      popup.current = element
      if (element !== null) entryFocus.attach()
    },
    [entryFocus],
  )

  function show(start: string | undefined): void {
    setEntry(start ?? value ?? values[0])
    setOpen(true)
  }

  function close(then: After): void {
    typed.current = { text: "", at: Number.NEGATIVE_INFINITY }
    after.current = then
    setOpen(false)
  }

  function typeahead(key: string, from: string | undefined): string | undefined {
    const now = performance.now()
    const text = now - typed.current.at < typeaheadMs ? typed.current.text + key : key
    typed.current = { text, at: now }
    const wanted = fold(text)
    const repeated = [...wanted].every((letter) => letter === wanted[0])
    const start = from === undefined ? 0 : values.indexOf(from) + (repeated ? 1 : 0)
    const turned = [...options.slice(start), ...options.slice(0, start)]
    const prefix = repeated ? wanted[0] ?? "" : wanted
    return turned.find((option) => fold(option.label).startsWith(prefix))?.value
  }

  useCloseOnLeave(open, () => [field.current, popup.current], () => {
    close("stay")
  })

  useLayoutEffect(() => {
    if (open || field.current === null) return
    const then = after.current
    after.current = "stay"
    if (then === "next") focusNextField(field.current)
    else if (then === "field") field.current.focus()
  })

  function handleTriggerKeyDown(event: BaseKeyEvent<HTMLButtonElement>): void {
    if (open) {
      handleListKeyDown(event)
      return
    }
    const key = event.key
    if (key === "ArrowDown" || key === "ArrowUp" || key === " " || key === "Enter") {
      event.preventDefault()
      event.preventBaseUIHandler()
      show(undefined)
    } else if (isLetter(event)) {
      event.preventDefault()
      event.preventBaseUIHandler()
      show(typeahead(key, value) ?? values[0])
    }
  }

  function handleListKeyDown(event: BaseKeyEvent<HTMLElement>): void {
    if (leaveByTab(event, field.current, () => close("stay"))) return
    const focused = document.activeElement?.getAttribute("data-option") ?? undefined
    const at = focused === undefined ? -1 : values.indexOf(focused)
    const moveTo = (option: string | undefined) => {
      event.preventDefault()
      event.preventBaseUIHandler()
      const element = optionElement(option)
      element?.focus({ preventScroll: true })
      element?.scrollIntoView({ block: "nearest" })
    }
    if (event.currentTarget === field.current && focused !== undefined && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault()
      event.preventBaseUIHandler()
      setValue(focused)
      close(event.key === "Enter" ? "next" : "field")
    } else if (event.key === "ArrowDown") moveTo(values[Math.min(at + 1, values.length - 1)])
    else if (event.key === "ArrowUp") moveTo(values[Math.max(at - 1, 0)])
    else if (event.key === "Home") moveTo(values[0])
    else if (event.key === "End") moveTo(values.at(-1))
    else if (isLetter(event)) moveTo(typeahead(event.key, focused) ?? focused)
  }

  function handleOptionPointerMove(event: ReactPointerEvent<HTMLElement>): void {
    if (!open || hover !== "moves" || event.pointerType !== "mouse") return
    if (event.movementX === 0 && event.movementY === 0) return
    if (document.activeElement === event.currentTarget) return
    entryFocus.end()
    event.currentTarget.focus({ preventScroll: true })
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
              inert={!open}
              finalFocus={false}
              onFocus={entryFocus.onFocus}
              onKeyDown={handleListKeyDown}
              onKeyDownCapture={(event) => {
                entryFocus.end()
                enterTook.current = event.key === "Enter"
              }}
              onPointerDownCapture={() => {
                entryFocus.end()
                enterTook.current = false
              }}
            >
              <Select.List className="list" aria-labelledby={labelId}>
                {options.map((option) => (
                  <Select.Item
                    key={option.value}
                    data-option={option.value}
                    value={option.value}
                    label={option.label}
                    className="option"
                    tabIndex={open && option.value === entry ? 0 : -1}
                    onPointerMove={handleOptionPointerMove}
                  >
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
