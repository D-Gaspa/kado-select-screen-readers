import { withGuidepup } from "@guidepup/playwright"
import { defineConfig, devices } from "@playwright/test"

const reader = process.env.SR ?? "none"
const browser = process.env.BROWSER ?? "chromium"
const device = browser === "webkit" ? devices["Desktop Safari"] : browser === "firefox" ? devices["Desktop Firefox"] : devices["Desktop Chrome"]

const base = defineConfig({
  testDir: "tests",
  timeout: 20 * 60 * 1000,
  retries: 0,
  reporter: [["list"]],
  webServer: {
    command: "npm run preview",
    url: "http://localhost:4173/kado-select-screen-readers/",
    reuseExistingServer: true,
  },
  projects: [{ name: browser, use: { ...device, reducedMotion: process.env.REDUCED === "1" ? "reduce" : "no-preference" }, testIgnore: reader === "none" ? undefined : /phone|neighbour/ }],
})

export default reader === "none" ? base : withGuidepup(base)
