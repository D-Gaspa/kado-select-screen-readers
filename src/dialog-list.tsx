import { Combobox } from "@base-ui/react/combobox"
import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual"
import { useCallback, useId, useLayoutEffect, useRef, useState } from "react"
import type { ReactNode } from "react"

import { focusNextField, isLetter, reachedByTab, search } from "./focus.ts"
import { leaveByTab, useCloseOnLeave, useEntryFocus } from "./list-keys.ts"

type Option = { readonly value: string; readonly label: string }

export function DialogList({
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
  const [value, setValue] = useState<Option | undefined>(options.find((option) => option.value === initial))
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [highlightIndex, setHighlightIndex] = useState(-1)
  const field = useRef<HTMLButtonElement>(null)
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null)
  const afterClose = useRef<"next" | "field" | "stay">("stay")
  const labelId = `${useId()}-label`
  const searchBox = useRef<HTMLInputElement | null>(null)
  const entryFocus = useEntryFocus(open, () => searchBox.current)
  useCloseOnLeave(open, () => [field.current, searchBox.current?.closest("[role='dialog']") ?? null], () => {
    setOpenTo(false, "stay")
  })
  const attachSearch = useCallback(
    (element: HTMLInputElement | null) => {
      searchBox.current = element
      if (element !== null) entryFocus.attach()
    },
    [entryFocus],
  )

  const found = search(options, query)

  const virtualizer = useVirtualizer({
    count: found.length,
    getScrollElement: () => scroller,
    estimateSize: () => 36,
    overscan: 8,
    getItemKey: (index) => found[index]?.value ?? index,
    rangeExtractor: (range) => {
      const drawn = defaultRangeExtractor(range)
      return highlightIndex < 0 || highlightIndex >= range.count || drawn.includes(highlightIndex) ? drawn : [...drawn, highlightIndex].sort((a, b) => a - b)
    },
  })

  useLayoutEffect(() => {
    if (open || field.current === null) return
    const then = afterClose.current
    afterClose.current = "stay"
    if (then === "next") focusNextField(field.current)
    else if (then === "field") field.current.focus()
  })

  useLayoutEffect(() => {
    if (open && highlightIndex >= 0) virtualizer.scrollToIndex(highlightIndex, { align: "auto" })
  }, [open, highlightIndex, virtualizer])

  function setOpenTo(next: boolean, then: "next" | "field" | "stay" = "field"): void {
    setOpen(next)
    if (!next) {
      setQuery("")
      afterClose.current = then
    }
  }

  return (
    <div className="field">
      <span className="label" id={labelId}>
        {label}
      </span>
      <Combobox.Root<Option>
        autoHighlight
        items={options}
        filteredItems={found}
        inputValue={query}
        open={open}
        value={value ?? null}
        virtualized
        isItemEqualToValue={(item, selected) => item.value === selected.value}
        itemToStringLabel={(item) => item.label}
        onInputValueChange={(next) => {
          setQuery(next)
        }}
        onItemHighlighted={(_item, details) => {
          setHighlightIndex(details.index)
        }}
        onOpenChange={(next, details) => {
          if (!next && details.reason === "none" && found.length === 0) {
            details.cancel()
            return
          }
          if (!next && details.reason === "item-press") return
          setOpenTo(next, details.reason === "focus-out" || details.reason === "outside-press" ? "stay" : "field")
        }}
        onValueChange={(next, details) => {
          if (details.reason !== "item-press") {
            details.cancel()
            return
          }
          setValue(next ?? undefined)
          setOpenTo(false, details.event instanceof KeyboardEvent && details.event.key === "Enter" ? "next" : "field")
        }}
      >
        <Combobox.Trigger
          ref={field}
          className="choice"
          aria-labelledby={labelId}
          data-value={value?.value ?? ""}
          onFocus={(event) => {
            if (value === undefined && reachedByTab(event.relatedTarget)) setOpenTo(true)
          }}
          onKeyDown={(event) => {
            if (
              open &&
              leaveByTab(event, field.current, () => {
                setOpenTo(false, "stay")
              })
            ) {
              return
            }
            if (open || !isLetter(event)) return
            event.preventDefault()
            event.preventBaseUIHandler()
            setQuery(event.key)
            setOpen(true)
          }}
        >
          <span className={value === undefined ? "placeholder" : undefined}>{value?.label ?? placeholder}</span>
          <svg aria-hidden className="arrow" width="12" height="12" viewBox="0 0 12 12">
            <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={4} align="start">
            <Combobox.Popup
              className="popup wide"
              inert={!open}
              aria-label={label}
              initialFocus={false}
              finalFocus={false}
              onFocus={entryFocus.onFocus}
              onKeyDownCapture={(event) => {
                entryFocus.end()
                leaveByTab(event, field.current, () => {
                  setOpenTo(false, "stay")
                })
              }}
              onPointerDownCapture={entryFocus.end}
            >
              <div className="search-head">
                <Combobox.Input ref={attachSearch} className="search" placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
                {value === undefined ? undefined : (
                  <button
                    type="button"
                    className="clear-button"
                    onClick={() => {
                      setValue(undefined)
                      setOpenTo(false)
                    }}
                  >
                    {clearLabel}
                  </button>
                )}
              </div>
              <Combobox.Empty className="empty">{empty}</Combobox.Empty>
              <div ref={setScroller} className="scroller">
                <Combobox.List className="list" style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
                  {virtualizer.getVirtualItems().map((item) => {
                    const option = found[item.index]
                    if (option === undefined) return undefined
                    return (
                      <Combobox.Item
                        key={item.key}
                        index={item.index}
                        value={option}
                        aria-setsize={found.length}
                        aria-posinset={item.index + 1}
                        className="option"
                        style={{ position: "absolute", top: 0, left: 0, right: 0, transform: `translateY(${item.start}px)` }}
                      >
                        {option.label}
                        <Combobox.ItemIndicator aria-hidden> ✓</Combobox.ItemIndicator>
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
