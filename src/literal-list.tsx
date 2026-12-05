import { Combobox } from "@base-ui/react/combobox"
import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual"
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react"

import { focusNextField, isLetter, reachedByTab, search } from "./focus.ts"

type Option = { readonly value: string; readonly label: string }

const clearKey = "__clear__"

export function LiteralList({
  label,
  options,
  placeholder,
  searchPlaceholder,
  empty,
  clearLabel,
  initial,
}: {
  readonly label: string
  readonly options: readonly Option[]
  readonly placeholder: string
  readonly searchPlaceholder: string
  readonly empty: string
  readonly clearLabel: string
  readonly initial: string | undefined
}): ReactNode {
  const [value, setValue] = useState<string | undefined>(initial)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [highlight, setHighlight] = useState<string | undefined>()
  const field = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null)
  const moveOn = useRef(false)
  const id = useId()
  const listId = `${id}-list`
  const labelId = `${id}-label`
  const searchId = `${id}-search`
  const rootId = `${id}-field`

  const found = search(options, query)
  const rows: readonly Option[] = [
    ...(value !== undefined && query === "" ? [{ value: clearKey, label: clearLabel }] : []),
    ...found,
  ]
  const keys = rows.map((row) => row.value)
  const highlightIndex = highlight === undefined ? -1 : keys.indexOf(highlight)

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller,
    estimateSize: () => 36,
    overscan: 8,
    getItemKey: (index) => keys[index] ?? index,
    rangeExtractor: (range) => {
      const drawn = defaultRangeExtractor(range)
      return highlightIndex < 0 || drawn.includes(highlightIndex) ? drawn : [...drawn, highlightIndex].sort((a, b) => a - b)
    },
  })

  const drawn = virtualizer.getVirtualItems().some((item) => item.index === highlightIndex)

  function show(nextQuery: string): void {
    setQuery(nextQuery)
    const nextFound = search(options, nextQuery)
    setHighlight(nextQuery === "" ? (value ?? nextFound[0]?.value) : nextFound[0]?.value)
    setOpen(true)
  }

  function type(nextQuery: string): void {
    if (!open) {
      show(nextQuery)
      return
    }
    setQuery(nextQuery)
    setHighlight(search(options, nextQuery)[0]?.value)
  }

  function close(): void {
    setOpen(false)
    setHighlight(undefined)
    setQuery("")
  }

  function take(next: string, then: "stay" | "next"): void {
    if (next === clearKey) {
      setValue(undefined)
      close()
      return
    }
    setValue(next)
    close()
    moveOn.current = then === "next"
  }

  useLayoutEffect(() => {
    if (!moveOn.current || open || field.current === null) return
    moveOn.current = false
    focusNextField(field.current)
  })

  useLayoutEffect(() => {
    if (open && highlightIndex >= 0) virtualizer.scrollToIndex(highlightIndex, { align: "auto" })
  }, [open, highlightIndex, virtualizer])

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
        show("")
      } else if (isLetter(event)) {
        handled()
        show(key)
      }
      return
    }

    if (key === "ArrowDown") {
      handled()
      setHighlight(keys[Math.min(highlightIndex + 1, keys.length - 1)])
    } else if (key === "ArrowUp") {
      handled()
      setHighlight(keys[Math.max(highlightIndex - 1, 0)])
    } else if (key === "Home") {
      handled()
      setHighlight(keys[0])
    } else if (key === "End") {
      handled()
      setHighlight(keys.at(-1))
    } else if (key === "Enter") {
      handled()
      if (highlight !== undefined) take(highlight, "next")
    } else if (key === "Escape") {
      handled()
      close()
    } else if (key === "Tab") {
      event.preventBaseUIHandler()
      close()
    } else if (key === "Backspace") {
      handled()
      type(query.slice(0, -1))
    } else if (key === " ") {
      handled()
      type(`${query} `)
    } else if (isLetter(event)) {
      handled()
      type(query + key)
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
        items={keys}
        open={open}
        value={value ?? null}
        virtualized
        onOpenChange={(next, details) => {
          if (next) show("")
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
          aria-activedescendant={open && highlightIndex >= 0 && drawn ? `${rootId}-${highlightIndex}` : undefined}
          aria-labelledby={labelId}
          data-value={value ?? ""}
          data-query={query}
          onKeyDown={handleKeyDown}
          onPaste={(event) => {
            event.preventDefault()
            type(query + event.clipboardData.getData("text/plain"))
          }}
          onFocus={(event) => {
            if (value === undefined && reachedByTab(event.relatedTarget)) show("")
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
              className="popup wide"
              role="presentation"
              initialFocus={false}
              finalFocus={false}
              onMouseDown={(event) => {
                event.preventDefault()
              }}
            >
              <input
                id={searchId}
                className="search"
                aria-label={searchPlaceholder}
                placeholder={searchPlaceholder}
                readOnly
                tabIndex={-1}
                value={query}
              />
              {rows.length === 0 ? (
                <div className="empty" role="status">
                  {empty}
                </div>
              ) : undefined}
              <div ref={setScroller} className="scroller">
                <Combobox.List
                  id={listId}
                  aria-labelledby={labelId}
                  className="list"
                  style={{ height: virtualizer.getTotalSize(), position: "relative" }}
                >
                  {virtualizer.getVirtualItems().map((item) => {
                    const row = rows[item.index]
                    if (row === undefined) return undefined
                    return (
                      <Combobox.Item
                        key={item.key}
                        index={item.index}
                        value={row.value}
                        aria-selected={row.value === value}
                        aria-setsize={rows.length}
                        aria-posinset={item.index + 1}
                        className={row.value === clearKey ? "option clear" : "option"}
                        data-current={row.value === highlight ? "" : undefined}
                        style={{ position: "absolute", top: 0, left: 0, right: 0, transform: `translateY(${item.start}px)` }}
                        onMouseMove={() => {
                          setHighlight(row.value)
                        }}
                      >
                        {row.label}
                        {row.value === value ? <span aria-hidden> ✓</span> : undefined}
                      </Combobox.Item>
                    )
                  })}
                </Combobox.List>
              </div>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    </div>
  )
}
