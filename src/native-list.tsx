import { useState } from "react"
import type { ReactNode } from "react"

type Option = { readonly value: string; readonly label: string }

export function NativeList({
  label,
  options,
  placeholder,
}: {
  readonly label: string
  readonly options: readonly Option[]
  readonly placeholder: string
}): ReactNode {
  const [value, setValue] = useState("")
  return (
    <label className="field">
      <span className="label">{label}</span>
      <select
        className="choice native"
        required
        value={value}
        data-value={value}
        onChange={(event) => {
          setValue(event.target.value)
        }}
      >
        <option value="" disabled hidden>
          {placeholder}
        </option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}
