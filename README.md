# kado-select-screen-readers

A throwaway harness, not product code. It records what VoiceOver (macOS) and NVDA (Windows) announce for three select shapes built on Base UI 1.9.0 and React 19.3.1:

- `?shape=short`: a short list. Focus stays on the field, which owns the active option.
- `?shape=focus`: a short list on Base UI's Select. Focus moves onto the options while the list shows and returns to the field after a choice.
- `?shape=native`: a short list as the platform's own `<select>`, for comparing the system picker on a phone.
- `?shape=literal`: a searched list where focus stays on the field and typing is routed into the search box.
- `?shape=dialog`: a searched list where focus moves into the search box inside the popup.

The page is published at https://d-gaspa.github.io/kado-select-screen-readers/.

The workflow `.github/workflows/record.yml` runs the same key sequences (`tests/steps.ts`) under each screen reader with Guidepup, and once without one. The `shapes` input limits a manual run to some shapes, such as `focus`. Each job uploads `results/` (JSON per shape, plus `summary.md`) and any setup recordings as an artifact.

Run locally without a screen reader: `npm ci && npm run build && npx playwright test`.
