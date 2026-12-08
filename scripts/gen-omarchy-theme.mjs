// Writes the colors.toml of the two Omarchy themes, oxabl light and oxabl dark,
// from the paper, ink, signal and syntax tokens of DESIGN.md.
//
//   node scripts/wallpaper/gen-omarchy-theme.mjs <themes-dir>
//
// <themes-dir> is ~/.config/omarchy/themes. The script creates
// oxabl-light/colors.toml and oxabl-dark/colors.toml in it.
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const channel = (x) => {
  const v = Math.min(1, Math.max(0, x))
  const c = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055
  return Math.round(c * 255)
    .toString(16)
    .padStart(2, "0")
}

// oklch(L C h) to #rrggbb, with Björn Ottosson's OKLab matrices.
const oklch = (L, C, hue) => {
  const h = (hue * Math.PI) / 180
  const a = C * Math.cos(h)
  const b = C * Math.sin(h)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return (
    "#" +
    channel(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) +
    channel(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) +
    channel(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  )
}

const MARK = "#3f9142"

const themes = {
  "oxabl-light": {
    mode: "light",
    accent: MARK,
    selection: oklch(0.86, 0.004, 80),
    muted: oklch(0.48, 0.006, 80),
    background: oklch(0.985, 0.002, 80),
    dark_background: oklch(0.965, 0.003, 80),
    darker_background: oklch(0.93, 0.004, 80),
    lighter_background: oklch(0.86, 0.004, 80),
    foreground: oklch(0.2, 0.006, 80),
    dark_foreground: oklch(0.48, 0.006, 80),
    light_foreground: oklch(0.2, 0.006, 80),
    bright_foreground: oklch(0.2, 0.006, 80),
    red: oklch(0.55, 0.2, 25),
    yellow: oklch(0.58, 0.13, 75),
    green: oklch(0.52, 0.14, 150),
    cyan: oklch(0.5, 0.07, 215),
    blue: oklch(0.42, 0.11, 265),
    magenta: oklch(0.48, 0.1, 320),
    orange: oklch(0.55, 0.13, 50),
    brown: oklch(0.48, 0.07, 60),
    bright_red: oklch(0.5, 0.2, 25),
    bright_yellow: oklch(0.54, 0.13, 75),
    bright_green: oklch(0.47, 0.14, 150),
    bright_cyan: oklch(0.45, 0.07, 215),
    bright_blue: oklch(0.37, 0.11, 265),
    bright_magenta: oklch(0.43, 0.1, 320),
  },
  "oxabl-dark": {
    mode: "dark",
    accent: MARK,
    selection: oklch(0.3, 0.005, 80),
    muted: oklch(0.66, 0.005, 80),
    background: oklch(0.17, 0.004, 80),
    dark_background: oklch(0.14, 0.004, 80),
    darker_background: oklch(0.12, 0.004, 80),
    lighter_background: oklch(0.3, 0.005, 80),
    foreground: oklch(0.94, 0.004, 80),
    dark_foreground: oklch(0.5, 0.005, 80),
    light_foreground: oklch(0.94, 0.004, 80),
    bright_foreground: oklch(0.98, 0.004, 80),
    red: oklch(0.7, 0.18, 25),
    yellow: oklch(0.8, 0.12, 75),
    green: oklch(0.76, 0.14, 150),
    cyan: oklch(0.76, 0.08, 215),
    blue: oklch(0.74, 0.1, 265),
    magenta: oklch(0.74, 0.1, 320),
    orange: oklch(0.74, 0.13, 50),
    brown: oklch(0.58, 0.06, 60),
    bright_red: oklch(0.76, 0.18, 25),
    bright_yellow: oklch(0.85, 0.12, 75),
    bright_green: oklch(0.82, 0.14, 150),
    bright_cyan: oklch(0.82, 0.08, 215),
    bright_blue: oklch(0.8, 0.1, 265),
    bright_magenta: oklch(0.8, 0.1, 320),
  },
}

const dir = process.argv[2]
if (!dir) {
  console.error("usage: gen-omarchy-theme.mjs <themes-dir>")
  process.exit(2)
}
const groups = [
  ["mode", "accent", "selection", "muted"],
  ["background", "dark_background", "darker_background", "lighter_background"],
  ["foreground", "dark_foreground", "light_foreground", "bright_foreground"],
  ["red", "yellow", "green", "cyan", "blue", "magenta", "orange", "brown"],
  [
    "bright_red",
    "bright_yellow",
    "bright_green",
    "bright_cyan",
    "bright_blue",
    "bright_magenta",
  ],
]
for (const [slug, colors] of Object.entries(themes)) {
  const body = groups
    .map((keys) => keys.map((key) => `${key} = "${colors[key]}"`).join("\n"))
    .join("\n\n")
  mkdirSync(join(dir, slug), { recursive: true })
  writeFileSync(join(dir, slug, "colors.toml"), body + "\n")
  console.log(`wrote ${join(dir, slug, "colors.toml")}`)
}
