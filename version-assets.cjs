/* global require */
// Content-addressed copies keep cached scripts in sync with both entry pages.
const { createHash } = require("node:crypto")
const { readFileSync, writeFileSync } = require("node:fs")

for (const page of ["dist/room.html", "dist/index.html"]) {
  const html = readFileSync(page, "utf8")
  const versioned = html.replace(
    /(src|href)="([\w/-]+)\.(js|css)"/g,
    (_, attr, name, ext) => {
      const data = readFileSync(`dist/${name}.${ext}`)
      const hash = createHash("sha256").update(data).digest("hex").slice(0, 16)
      const file = `${name}.${hash}.${ext}`
      writeFileSync(`dist/${file}`, data)
      return `${attr}="${file}"`
    }
  )
  writeFileSync(page, versioned)
}
