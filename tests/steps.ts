export type Driver = {
  readonly press: (key: string) => Promise<void>
  readonly type: (text: string) => Promise<void>
  readonly clickOption: (name: string) => Promise<void>
  readonly paste: (text: string) => Promise<void>
  readonly compose: (text: string) => Promise<void>
  readonly deadAcute: () => Promise<void>
  readonly start: (query: string) => Promise<void>
  readonly hoverOption: (name: string) => Promise<void>
  readonly voiceMove: (direction: "next" | "previous") => Promise<void>
}

export type Step = {
  readonly name: string
  readonly act: (driver: Driver) => Promise<void>
  readonly needs?: "cdp" | "macos" | "pointer" | "voiceover"
}

const press = (key: string, times = 1): Step["act"] => async (driver) => {
  for (let index = 0; index < times; index++) await driver.press(key)
}

const start = (query: string): Step => ({ name: `start: load ${query}, focus Nombre`, act: (driver) => driver.start(query) })

export type Shape = "short" | "focus" | "focus-hover" | "literal" | "dialog" | "focus-vo"

export const scripts: Record<Shape, readonly Step[]> = {
  short: [
    start("?shape=SHAPE"),
    { name: "Tab onto the empty field", act: press("Tab") },
    { name: "ArrowDown while open", act: press("ArrowDown") },
    { name: "ArrowUp while open", act: press("ArrowUp") },
    { name: "letter p while open", act: (driver) => driver.type("p") },
    { name: "Enter on the highlighted option", act: press("Enter") },
    { name: "Shift+Tab back onto the filled field", act: press("Shift+Tab") },
    { name: "letter k while closed", act: (driver) => driver.type("k") },
    { name: "Space on the highlighted option", act: press("Space") },
    { name: "Enter while closed", act: press("Enter") },
    { name: "Home while open", act: press("Home") },
    { name: "End while open", act: press("End") },
    { name: "Tab while open", act: press("Tab") },
    { name: "Shift+Tab back, then ArrowDown to open", act: async (driver) => {
      await driver.press("Shift+Tab")
      await driver.press("ArrowDown")
    } },
    { name: "Escape while open", act: press("Escape") },
    { name: "Escape again", act: press("Escape") },
    { name: "Escape while closed", act: press("Escape") },
    { name: "ArrowDown to open", act: press("ArrowDown") },
    { name: "press on the option Metros", act: (driver) => driver.clickOption("Metros"), needs: "pointer" },
  ],
  focus: [],
  "focus-hover": [],
  literal: searched(),
  dialog: searched(),
  "focus-vo": voMoves(),
}

function voMoves(): readonly Step[] {
  const vo = (name: string, direction: "next" | "previous"): Step => ({ name, act: (driver) => driver.voiceMove(direction), needs: "voiceover" })
  return [
    start("?shape=focus"),
    { name: "Tab onto the empty field", act: press("Tab") },
    vo("VO+Right while open, no key yet", "next"),
    vo("VO+Right again", "next"),
    vo("VO+Left", "previous"),
    { name: "Escape while open", act: press("Escape") },
    { name: "ArrowDown to open", act: press("ArrowDown") },
    { name: "ArrowDown while open", act: press("ArrowDown") },
    vo("VO+Right after a key", "next"),
    vo("VO+Right again after a key", "next"),
    { name: "Escape while open, after VO moves", act: press("Escape") },
  ]
}

scripts.focus = scripts.short.flatMap((step) =>
  step.name === "ArrowUp while open"
    ? [step, { name: "type mi while open, then pause past the typeahead window", act: async (driver) => {
      await driver.type("mi")
      await new Promise((resolve) => setTimeout(resolve, 900))
    } }]
    : step.name === "press on the option Metros"
      ? [{ name: "pointer moves onto Gramos while open", act: (driver) => driver.hoverOption("Gramos"), needs: "pointer" }, step]
      : step.name === "Shift+Tab back, then ArrowDown to open"
    ? [
        step,
        { name: "Shift+Tab while open", act: press("Shift+Tab") },
        { name: "Tab back onto the filled field, then ArrowDown to open", act: async (driver) => {
          await driver.press("Tab")
          await driver.press("ArrowDown")
        } },
      ]
    : [step],
)

function searched(): readonly Step[] {
  return [
    start("?shape=SHAPE"),
    { name: "Tab onto the empty field", act: press("Tab") },
    { name: "type per", act: (driver) => driver.type("per") },
    { name: "Backspace", act: press("Backspace") },
    { name: "Backspace twice", act: press("Backspace", 2) },
    { name: "paste Chile", act: (driver) => driver.paste("Chile") },
    { name: "Enter on the highlighted option", act: press("Enter") },
    { name: "Shift+Tab back onto the filled field", act: press("Shift+Tab") },
    { name: "ArrowDown while closed", act: press("ArrowDown") },
    { name: "reach the clear control (literal: Home; dialog: Tab)", act: async () => {} },
    { name: "Enter on the clear control", act: press("Enter") },
    { name: "type zzq while closed (no match)", act: (driver) => driver.type("zzq") },
    { name: "Enter with no match", act: press("Enter") },
    { name: "Escape while open", act: press("Escape") },
    { name: "ArrowDown to open", act: press("ArrowDown") },
    { name: "type M, then dead key: Option+e then e", act: async (driver) => {
      await driver.type("M")
      await driver.deadAcute()
    }, needs: "macos" },
    { name: "Escape", act: press("Escape") },
    { name: "ArrowDown to open", act: press("ArrowDown") },
    { name: "IME composition of Méx (emulated through Chromium's CDP)", act: (driver) => driver.compose("Méx"), needs: "cdp" },
    start("?shape=SHAPE&value=UY"),
    { name: "Tab onto the field holding Uruguay", act: press("Tab") },
    { name: "ArrowDown: open far down the list", act: press("ArrowDown") },
    { name: "ArrowUp 20 times, past the drawn window", act: press("ArrowUp", 20) },
    { name: "End", act: press("End") },
    { name: "Home", act: press("Home") },
    { name: "Escape", act: press("Escape") },
    start("?shape=SHAPE"),
    { name: "Tab onto the empty field", act: press("Tab") },
    { name: "Shift+Tab while open", act: press("Shift+Tab") },
    { name: "Tab back onto the empty field", act: press("Tab") },
    { name: "Tab while open", act: press("Tab") },
  ]
}

export function scriptFor(shape: Shape): readonly Step[] {
  return scripts[shape].map((step) => {
    if (step.name.startsWith("start: ")) {
      const query = step.name.slice("start: load ".length, step.name.indexOf(",")).replace("SHAPE", shape)
      return { name: `start: load ${query}, focus Nombre`, act: (driver: Driver) => driver.start(query) }
    }
    if (step.name.startsWith("reach the clear control")) {
      return shape === "literal"
        ? { name: "Home: reach the clear row", act: press("Home") }
        : { name: "Tab: reach the clear button", act: press("Tab") }
    }
    return step
  })
}

scripts["focus-hover"] = scripts.focus
