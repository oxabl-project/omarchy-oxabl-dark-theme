# Oxabl Dark — Omarchy Theme

Dark [Omarchy](https://omarchy.org) theme built from the [oxabl](https://github.com/oxabl-project/oxabl) design palette (`oxabl_web/DESIGN.md`), paired with a seamless 60 s `1920×1920` looping video wallpaper rendered from the site's WebGL2 Dyson-sphere engine.

The `1920×1920` square frame maps `1:1` on both `1920×1080` landscape and `1080×1920` portrait monitors with no upscaling.

![Oxabl Dark wallpaper still](backgrounds/2-oxabl-engine-still.jpg)

Looking for the light variant? See [oxabl-project/omarchy-oxabl-light-theme](https://github.com/oxabl-project/omarchy-oxabl-light-theme).

## Install

```bash
omarchy theme install https://github.com/oxabl-project/omarchy-oxabl-dark-theme
```

Cycle between the looping video (`1-oxabl-engine.mp4`) and the still (`2-oxabl-engine-still.jpg`) with:

```bash
omarchy theme bg next
```

## Regenerating the wallpapers and palettes

Regenerating the videos requires a local checkout of [oxabl-project/oxabl_web](https://github.com/oxabl-project/oxabl_web) (which provides the WebGL2 renderer and Playwright dependency) plus `ffmpeg`.

```bash
# 1. Start the oxabl_web dev server
cd /path/to/oxabl_web
pnpm install
pnpm exec astro dev --port 4399 &

# 2. Render dark and/or light 60s 1920x1920 loops
node /path/to/omarchy-oxabl-dark-theme/scripts/capture.mjs \
  --web-dir /path/to/oxabl_web \
  --theme dark \
  --out /path/to/omarchy-oxabl-dark-theme/backgrounds/1-oxabl-engine.mp4

ffmpeg -y -ss 5 \
  -i /path/to/omarchy-oxabl-dark-theme/backgrounds/1-oxabl-engine.mp4 \
  -frames:v 1 -q:v 2 \
  /path/to/omarchy-oxabl-dark-theme/backgrounds/2-oxabl-engine-still.jpg

# 3. Regenerate colors.toml for both themes (optional)
node /path/to/omarchy-oxabl-dark-theme/scripts/gen-omarchy-theme.mjs /tmp/oxabl-themes
```

Useful flags for `scripts/capture.mjs`: `--width`, `--height`, `--fps`, `--seconds`, `--fade`, `--radius`, `--scale`, `--orbits`, `--pitch`, `--pitch-amp`, `--pace`, and `--frames <n>` for a short test clip.
