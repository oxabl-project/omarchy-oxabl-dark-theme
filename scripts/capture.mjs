// Renders the oxabl engine sphere (from oxabl-project/oxabl_web) frame by frame
// into a seamless looping wallpaper video, with the site's own WebGL2 renderer.
//
//   # In a checkout of https://github.com/oxabl-project/oxabl_web:
//   pnpm exec astro dev --port 4399 &
//   node /path/to/scripts/capture.mjs --theme dark --out backgrounds/1-oxabl-engine.mp4
//     [--web-dir ../oxabl_web] [--url http://127.0.0.1:4399]
//     [--width 1920] [--height 1920] [--fps 30] [--seconds 60] [--fade 5]
//     [--radius 410] [--scale 2] [--orbits -1] [--pitch -0.22] [--pitch-amp 0.3]
//     [--pace 1.25] [--frames <n>]
//
// The page loop is not used: this script sets time and angles itself, one
// frame at a time, so the result does not depend on how fast the machine is.
// The shaders scroll noise with time and cannot loop exactly, so the last
// --fade seconds are cross-faded into the first ones.
import { spawn } from "node:child_process"
import { existsSync } from "node:fs"
import { createRequire } from "node:module"
import { resolve } from "node:path"

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((arg, index, list) =>
      arg.startsWith("--") ? [arg.slice(2), list[index + 1]] : null
    )
    .filter(Boolean)
)
const theme = args.theme ?? "dark"
const out = args.out
if (!out || !["light", "dark"].includes(theme)) {
  console.error("usage: capture.mjs --theme light|dark --out <file.mp4>")
  process.exit(2)
}

function loadPlaywright() {
  const candidates = [
    args["web-dir"] && resolve(args["web-dir"], "package.json"),
    resolve(process.cwd(), "package.json"),
    import.meta.url,
  ].filter(Boolean)
  for (const base of candidates) {
    if (base.startsWith("/") && !existsSync(base)) continue
    try {
      return createRequire(base)("playwright")
    } catch {
      // Try next candidate
    }
  }
  console.error(
    "Could not resolve 'playwright'. Run from an oxabl_web checkout or pass --web-dir <path/to/oxabl_web>."
  )
  process.exit(1)
}

const { chromium } = loadPlaywright()
const url = args.url ?? "http://127.0.0.1:4399"
const width = Number(args.width ?? 1920)
const height = Number(args.height ?? 1920)
const fps = Number(args.fps ?? 30)
const seconds = Number(args.seconds ?? 60)
const fade = Number(args.fade ?? 5)
const radius = Number(args.radius ?? 410)
const scale = Number(args.scale ?? 2)
const orbits = Number(args.orbits ?? -1)
const pitchBase = Number(args.pitch ?? -0.22)
const pitchAmp = Number(args.pitchAmp ?? args["pitch-amp"] ?? 0.3)
const pace = Number(args.pace ?? 1.25)
const total = Number(args.frames ?? Math.round((seconds + fade) * fps))

const browser = await chromium.launch({
  args: [
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    "--use-angle=vulkan",
    "--enable-features=Vulkan",
  ],
})
const page = await browser.newPage({
  viewport: { width, height },
  deviceScaleFactor: scale,
})
page.on("pageerror", (err) => console.error("page error:", err.message))
await page.goto(`${url}/404/`, { waitUntil: "load" })
await page.evaluate((dark) => {
  document.documentElement.classList.toggle("dark", dark)
}, theme === "dark")

const kind = await page.evaluate(
  async ({
    width,
    height,
    scale,
    radius,
    seconds,
    orbits,
    pitchBase,
    pitchAmp,
    pace,
  }) => {
    const model = await import("/src/lib/engine-sphere/model.ts")
    const gl = await import("/src/lib/engine-sphere/webgl2.ts")
    for (const el of [...document.body.children]) el.style.display = "none"
    const canvas = document.createElement("canvas")
    canvas.style.cssText = `position:fixed;inset:0;width:${width}px;height:${height}px;display:block`
    document.body.append(canvas)
    document.body.style.background = "var(--paper)"
    const { palette, refresh } = model.createPaletteReader(canvas)
    refresh()
    const renderer = gl.createWebGL2Renderer(canvas, () => palette, {
      allowSoftware: false,
      onContextLost: () => {},
    })
    if (!renderer) throw new Error("no hardware WebGL2")
    renderer.resize(width, height, scale, width / 2)
    await renderer.setup()
    const s = new Float64Array(model.S_COUNT)
    window.__draw = (t) => {
      const phase = (model.TAU * t) / seconds
      const yaw = 0.5 + orbits * phase
      const pitch = pitchBase + pitchAmp * Math.sin(phase)
      s[model.S_TIME_S] = t
      s[model.S_PULSE] =
        1 + 0.075 * Math.sin(t * 1.35) + 0.035 * Math.sin(t * 3.15)
      s[model.S_CLOCK_S] = t * pace
      s[model.S_PACE] = 1
      s[model.S_YAW] = yaw
      s[model.S_PITCH] = pitch
      s[model.S_COS_YAW] = Math.cos(yaw)
      s[model.S_SIN_YAW] = Math.sin(yaw)
      s[model.S_COS_PITCH] = Math.cos(pitch)
      s[model.S_SIN_PITCH] = Math.sin(pitch)
      s[model.S_RADIUS_PX] = radius
      s[model.S_CENTRE_X] = width / 2
      s[model.S_CENTRE_Y] = height / 2
      renderer.render(s, -1, false, false)
    }
    return renderer.kind
  },
  { width, height, scale, radius, seconds, orbits, pitchBase, pitchAmp, pace }
)
console.error(`renderer: ${kind}, ${total} frames at ${fps} fps`)

// Frames go to ffmpeg as JPEGs; the filter graph cross-fades the tail into the
// head so that the last frame is followed by the first.
const graph = [
  "[0:v]scale=%W:%H:flags=lanczos,format=yuv420p,split=3[a][b][c]",
  `[a]trim=start=${fade}:end=${seconds},setpts=PTS-STARTPTS[main]`,
  `[b]trim=start=${seconds}:end=${seconds + fade},setpts=PTS-STARTPTS[tail]`,
  `[c]trim=start=0:end=${fade},setpts=PTS-STARTPTS[head]`,
  `[tail][head]xfade=transition=fade:duration=${fade}:offset=0[fx]`,
  "[main][fx]concat=n=2:v=1:a=0[out]",
]
  .join(";")
  .replace("%W", width)
  .replace("%H", height)
const short = args.frames !== undefined
const ffmpeg = spawn(
  "ffmpeg",
  [
    "-y",
    "-loglevel",
    "error",
    "-f",
    "image2pipe",
    "-framerate",
    String(fps),
    "-c:v",
    "mjpeg",
    "-i",
    "-",
    ...(short
      ? ["-vf", `scale=${width}:${height}:flags=lanczos,format=yuv420p`]
      : ["-filter_complex", graph, "-map", "[out]"]),
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    "20",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    out,
  ],
  { stdio: ["pipe", "inherit", "inherit"] }
)
const done = new Promise((resolve, reject) => {
  ffmpeg.on("exit", (code) =>
    code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))
  )
})

const started = Date.now()
for (let n = 0; n < total; n += 1) {
  await page.evaluate((t) => window.__draw(t), n / fps)
  const jpeg = await page.screenshot({ type: "jpeg", quality: 95 })
  if (!ffmpeg.stdin.write(jpeg)) {
    await new Promise((resolve) => ffmpeg.stdin.once("drain", resolve))
  }
  if (n % 100 === 0) {
    console.error(
      `frame ${n}/${total}, ${((Date.now() - started) / 1000).toFixed(0)} s`
    )
  }
}
ffmpeg.stdin.end()
await done
await browser.close()
console.error(`wrote ${out}`)
