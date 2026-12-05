import { Combobox } from "@base-ui/react/combobox"
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react"

import { focusNextField, fold, isLetter, reachedByTab } from "./focus.ts"

type Option = { readonly value: string; readonly label: string }

export function ShortList({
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
  const [highlight, setHighlight] = useState<string | undefined>()
  const field = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const moveOn = useRef(false)
  const id = useId()
  const listId = `${id}-list`
  const labelId = `${id}-label`
  const rootId = `${id}-field`
  const optionId = (option: string) => `${rootId}-${options.findIndex((each) => each.value === option)}`
  const values = options.map((option) => option.value)

  function show(next: string | undefined): void {
    setHighlight(next ?? values[0])
    setOpen(true)
  }

  function close(): void {
    setOpen(false)
    setHighlight(undefined)
  }

  function take(next: string, then: "stay" | "next"): void {
    setValue(next)
    close()
    moveOn.current = then === "next"
  }

  function nextStarting(letter: string, after: string | undefined): string | undefined {
    const start = after === undefined ? -1 : values.indexOf(after)
    const turned = [...options.slice(start + 1), ...options.slice(0, start + 1)]
    return turned.find((option) => fold(option.label).startsWith(fold(letter)))?.value
  }

  useLayoutEffect(() => {
    if (!moveOn.current || open || field.current === null) return
    moveOn.current = false
    focusNextField(field.current)
  })

  useEffect(() => {
    if (!open) return
    const leave = (event: FocusEvent) => {
      const target = event.target as Node
      if (!field.current?.contains(target) && !popup.current?.contains(target)) close()
    }
    document.addEventListener("focusin", leave)
    return () => {
      document.removeEventListener("focusin", leave)
    }
  }, [open])

  function handleKeyDown(event: ReactKeyboardEvent<HTMLButtonElement> & { preventBaseUIHandler: () => void }): void {
    const handled = () => {
      event.preventDefault()
      event.preventBaseUIHandler()
    }
    const key = event.key

    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp" || key === " " || key === "Enter") {
        handled()
        show(value)
      } else if (isLetter(event)) {
        handled()
        show(nextStarting(key, value))
      }
      return
    }

    const at = highlight === undefined ? -1 : values.indexOf(highlight)
    if (key === "ArrowDown") {
      handled()
      setHighlight(values[Math.min(at + 1, values.length - 1)])
    } else if (key === "ArrowUp") {
      handled()
      setHighlight(values[Math.max(at - 1, 0)])
    } else if (key === "Home") {
      handled()
      setHighlight(values[0])
    } else if (key === "End") {
      handled()
      setHighlight(values.at(-1))
    } else if (key === "Enter") {
      handled()
      if (highlight !== undefined) take(highlight, "next")
    } else if (key === " ") {
      handled()
      if (highlight !== undefined) take(highlight, "stay")
    } else if (key === "Escape") {
      handled()
      close()
    } else if (key === "Tab") {
      event.preventBaseUIHandler()
      close()
    } else if (isLetter(event)) {
      handled()
      setHighlight(nextStarting(key, highlight) ?? highlight)
    }
  }

  const shown = options.find((option) => option.value === value)

  return (
    <div className="field">
      <span className="label" id={labelId}>
        {label}
      </span>
      <Combobox.Root<string>
        id={rootId}
        items={values}
        open={open}
        value={value ?? null}
        onOpenChange={(next, details) => {
          if (next) show(value)
          else if (details.reason !== "none") close()
          else details.cancel()
        }}
        onValueChange={(next, details) => {
          if (details.reason !== "item-press" || next === null) {
            details.cancel()
            return
          }
          take(next, "stay")
        }}
      >
        <Combobox.Trigger
          ref={field}
          className="choice"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open && highlight !== undefined ? optionId(highlight) : undefined}
          aria-labelledby={labelId}
          aria-required
          data-value={value ?? ""}
          onKeyDown={handleKeyDown}
          onFocus={(event) => {
            if (value === undefined && reachedByTab(event.relatedTarget)) show(value)
          }}
        >
          <span className={shown === undefined ? "placeholder" : undefined}>{shown?.label ?? placeholder}</span>
          <svg aria-hidden className="arrow" width="12" height="12" viewBox="0 0 12 12">
            <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={4} align="start">
            <Combobox.Popup
              ref={popup}
              className="popup"
              role="presentation"
              initialFocus={false}
              finalFocus={false}
              onMouseDown={(event) => {
                event.preventDefault()
              }}
            >
              <Combobox.List id={listId} aria-labelledby={labelId} className="list">
                {options.map((option, index) => (
                  <Combobox.Item
                    key={option.value}
                    index={index}
                    value={option.value}
                    aria-selected={option.value === value}
                    className="option"
                    data-current={option.value === highlight ? "" : undefined}
                    onMouseMove={() => {
                      setHighlight(option.value)
                    }}
                  >
                    {option.label}
                    {option.value === value ? <span aria-hidden> ✓</span> : undefined}
                  </Combobox.Item>
                ))}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    </div>
  )
}
