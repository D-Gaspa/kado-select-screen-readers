import { readdirSync, readFileSync, writeFileSync } from "node:fs"

const cell = (text) => String(text ?? "").replaceAll("|", "\\|").replaceAll("\n", " ")
let out = ""
for (const run of readdirSync("results").sort()) {
  for (const file of readdirSync(`results/${run}`).filter((name) => name.endsWith(".json")).sort()) {
    const rows = JSON.parse(readFileSync(`results/${run}/${file}`, "utf8"))
    out += `\n## ${run} / ${file.replace(".json", "")}\n\n| Step | Spoken | Focused (DOM) | Focused (AX tree) | Active option | Value / search |\n| --- | --- | --- | --- | --- | --- |\n`
    for (const row of rows) {
      if (row.skipped) {
        out += `| ${cell(row.step)} | skipped: ${cell(row.skipped)} | | | | |\n`
        continue
      }
      const seen = row.seen ?? {}
      const f = seen.focused ?? {}
      const tree = row.tree ?? {}
      const ax = tree.role !== undefined ? `${tree.role} "${tree.name ?? ""}"${tree.value ? ` value "${tree.value}"` : ""}${tree.properties?.expanded !== undefined ? ` expanded=${tree.properties.expanded}` : ""}${tree.properties?.hasPopup !== undefined ? ` haspopup=${tree.properties.hasPopup}` : ""}${tree.properties?.activedescendant !== undefined ? ` active="${tree.properties.activedescendant}"` : ""}` : (tree.snapshot ?? JSON.stringify(tree))
      const dom = `${f.tag}${f.role ? `[role=${f.role}]` : ""} "${f.name}"${f.expanded !== null && f.expanded !== undefined ? ` expanded=${f.expanded}` : ""}${f.editable ? " editable" : ""}`
      const active = f.activeDescendant ? `${f.activeOption ?? "?"} (${f.activeValid ? "valid" : "MISSING"})` : "none"
      const missing = (seen.events ?? []).filter((event) => event.type === "activedescendant" && String(event.data).includes("MISSING")).length
      const comp = (seen.events ?? []).filter((event) => event.type.startsWith("composition")).length
      const spoken = row.spoken?.length ? row.spoken.join(" ⏐ ") : "(nothing)"
      out += `| ${cell(row.step)}${row.error ? ` **error**: ${cell(row.error.slice(0, 120))}` : ""} | ${cell(spoken)} | ${cell(dom)} | ${cell(ax)} | ${cell(active)}${missing ? ` · ${missing} dangling id(s) during step` : ""} | ${cell(seen.value)} / "${cell(seen.query)}"${comp ? ` · ${comp} composition events` : ""} |\n`
    }
  }
}
writeFileSync("results/summary.md", out)
console.log(out)
