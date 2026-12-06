import { StrictMode } from "react"
import type { ReactNode } from "react"
import { createRoot } from "react-dom/client"

import "./record.ts"
import "./styles.css"
import { countries } from "./countries.ts"
import { DialogList } from "./dialog-list.tsx"
import { FocusList } from "./focus-list.tsx"
import { LiteralList } from "./literal-list.tsx"
import { NativeList } from "./native-list.tsx"
import { ShortList } from "./short-list.tsx"
import { units } from "./units.ts"

const params = new URLSearchParams(location.search)
const shape = params.get("shape")
const initial = params.get("value") ?? undefined

const country = {
  label: "País",
  options: countries,
  placeholder: "Elige un país",
  searchPlaceholder: "Buscar país",
  empty: "Ningún país coincide",
  clearLabel: "Quitar el país",
  initial,
}

const shapes: Record<string, { readonly title: string; readonly field: () => ReactNode }> = {
  short: {
    title: "Lista corta",
    field: () => <ShortList label="Unidad de medida" options={units} placeholder="Elige una unidad" />,
  },
  focus: {
    title: "Lista corta: el foco entra en la lista",
    field: () => <FocusList label="Unidad de medida" options={units} placeholder="Elige una unidad" />,
  },
  "focus-hover": {
    title: "Lista corta: el foco entra en la lista y sigue al puntero",
    field: () => <FocusList label="Unidad de medida" options={units} placeholder="Elige una unidad" hover="moves" />,
  },
  pair: {
    title: "Dos listas cortas seguidas",
    field: () => (
      <>
        <FocusList label="Unidad de medida" options={units} placeholder="Elige una unidad" />
        <FocusList label="Otra unidad" options={units} placeholder="Elige otra unidad" />
      </>
    ),
  },
  native: {
    title: "Lista corta del sistema",
    field: () => <NativeList label="Unidad de medida" options={units} placeholder="Elige una unidad" />,
  },
  literal: {
    title: "Lista con búsqueda: el foco se queda en el campo",
    field: () => <LiteralList {...country} />,
  },
  dialog: {
    title: "Lista con búsqueda: el foco entra en la búsqueda",
    field: () => <DialogList {...country} />,
  },
}

function Page(): ReactNode {
  const chosen = shape === null ? undefined : shapes[shape]
  if (chosen === undefined) {
    return (
      <main>
        <h1>Prueba de selects</h1>
        <p>Una página de prueba desechable. Elige una forma:</p>
        <ul>
          {Object.entries(shapes).map(([key, { title }]) => (
            <li key={key}>
              <a href={`?shape=${key}`}>{title}</a>
              {key !== "literal" && key !== "dialog" ? undefined : (
                <>
                  {" "}
                  (<a href={`?shape=${key}&value=UY`}>empezando en Uruguay</a>)
                </>
              )}
            </li>
          ))}
        </ul>
      </main>
    )
  }
  return (
    <main>
      <h1>{chosen.title}</h1>
      <p>
        <a href="./">Volver al inicio</a>
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault()
        }}
      >
        <label className="field">
          <span className="label">Nombre</span>
          <input id="nombre" name="nombre" autoComplete="off" />
        </label>
        {chosen.field()}
        <label className="field">
          <span className="label">Ciudad</span>
          <input id="ciudad" name="ciudad" autoComplete="off" />
        </label>
      </form>
    </main>
  )
}

const root = document.getElementById("root")
if (root !== null) {
  createRoot(root).render(
    <StrictMode>
      <Page />
    </StrictMode>,
  )
}
