# Caribbean Estates — Design

A family holiday board, read on phones at night on a veranda in Port Edward. Every decision below serves that scene: dark surroundings, one hand, patchy signal, mid-range Android phones, and people who are laughing, not studying.

The look is **a Caribbean twilight seen through black glass, lit by gold**. Warm, quiet, a little ceremonial. Never neon, never "tech".

---

## 1. Principles

1. **Night first.** Design against a near-black sky. Light is the accent, not the canvas.
2. **One gold.** Gold marks the active choice, the primary action and the cup. If everything glows, nothing does.
3. **Houses carry the colour.** The four house colours are the only saturated hues. They tint, label and celebrate; they never become page backgrounds at full strength.
4. **Material over decoration.** Surfaces are obsidian glass with a real rim of light. No drop-shadow soup, no gradient borders that aren't simulating a bevel.
5. **Motion is weather.** The sky drifts, lanterns float, the wordmark shimmers once. Interface motion is short and settles; nothing loops in the foreground.
6. **Zero added weight.** No new fonts or images. Three.js 0.170 from the CDN is already loaded by the 3D scenes. Interface springs may load Motion and Ola from jsDelivr, with a silent CSS/native fallback if the CDN is blocked. Everything else is CSS, SVG paths and shaders.

### Anti-slop checklist

Reject a change if it:

- adds a purple/blue "AI gradient", glassmorphism with white frost, or emoji as iconography;
- puts gold on more than one competing element in the same viewport;
- uses a house colour as body text on the dark background below 4.5:1 contrast (Barbados `#3d7ec4` and Bahamas `#1f9a90` are label/swatch colours, not text colours);
- introduces a looping animation in the reading area;
- adds a third typeface, a new weight file, or an icon font;
- writes copy longer than the screen needs. Short sentences. Plain words.

---

## 2. Palette tokens

Defined in `css/app.css` `:root`.

| Token | Value | Use |
| --- | --- | --- |
| `--sea` | `#071510` | Page base, theme colour, CSS fallback behind the sky |
| `--ink` | `#eef6f0` | Primary text |
| `--muted` | `#b7c9be` | Secondary text, idle nav labels |
| `--gold` | `#e2b43a` | Active state, primary buttons, focus rings |
| `--spice` | `#f0a3c2` | Spice points only |
| `--line` | `rgba(233, 246, 238, 0.10)` | Hairlines and panel borders |
| `--hairline` | `rgba(244, 234, 210, 0.16)` | Button and chrome rims |
| `--panel` | `#080d0c` | Flat panels and tiles |
| `--obsidian` | `#080d0c` | Reading cards that must stay opaque over the sky |
| `--danger` | `#ffb4ae` | Errors |

Supporting values used in place:

- **Parchment** `#f7f1df` — text over photographs and the curtain.
- **Gold ink** `#1a1404` — text on gold.
- **Sky** (shader, linear RGB): zenith `0.010, 0.018, 0.045`, mid-sky `0.028, 0.062, 0.098`, dusk band `0.19, 0.10, 0.12`, moon `1.0, 0.93, 0.78`.
- **Neutral lantern** `#f0b45c` and **neutral water** `#6f9fb0` — the sky's tints when no single house leads.

## 3. House colour system

Source of truth: `teams` in `js/house.js` (`colour` and `ink`).

| House | Colour | Ink on colour | Crest animal |
| --- | --- | --- | --- |
| Jamaica | `#e2b43a` | `#1a1404` | Hummingbird |
| Barbados | `#3d7ec4` | `#f4f8ff` | Flying fish |
| Trinidad | `#d4534c` | `#fff6f5` | Scarlet ibis |
| Bahamas | `#1f9a90` | `#04211e` | Conch |

Rules:

- Pass a house colour to components as `--c`. Components decide how strongly to use it: 3px top rule, swatch dot, 22% `color-mix` wash, or full fill with the house `ink`.
- Jamaica shares the UI gold. When Jamaica leads, the active UI and the house tint will agree; this is intended.
- **The leading house tints the night.** `js/sky.js` eases lantern and water colour to the cup holder's colour over about 2 seconds (exponential, τ = 0.5s). Ties and an empty cup return to the neutral lantern and water. Lanterns are mixed 30% toward warm amber so blue and teal houses still read as lamplight.

## 4. Typography

Two families, already loaded from Google Fonts. No other faces.

- **Fraunces** (opsz 9–144, weights 560 and 650) — headings, the wordmark, numbers worth celebrating. Tracking `-0.03em`, line-height 0.82–0.95.
- **Outfit** (400–700) — everything else.

| Role | Family | Size | Weight | Notes |
| --- | --- | --- | --- | --- |
| Display (hall, quests) | Fraunces | `clamp(40px, 8vw, 64px)` up to `clamp(72px, 16vw, 132px)` | 650 | `text-wrap: balance` |
| Wordmark / h1 | Fraunces | 34px | 650 | Brushed gold chrome, see §6 |
| h2 | Fraunces | 28px | 650 | |
| h3 / sheet titles | Fraunces | 18–20px | 560–650 | |
| Body | Outfit | 16px | 400 | line-height 1.45 |
| Secondary | Outfit | 13px | 500 | `--muted` |
| Kicker | Outfit | 11px | 600 | uppercase, `0.14em` tracking |
| Dock label | Outfit | 11px | 600 | `0.02em` tracking |

## 5. Black liquid glass — `.liquid`

The one surface material for chrome that floats over content: the nav and mobile dock, the More sheet, the draft HUD, and the text dialogs (Captain code, awards, import, wall photo).

Recipe (`css/app.css`):

- **Body:** `rgba(5, 9, 10, 0.82)` obsidian. Dialogs use `0.92` because they carry paragraphs. Inner-page sticky nav uses `0.92` so scrolled content does not read through the pill.
- **Sheen:** a top-down white gradient from 4% to 0 by 38% height. No gold bloom on the glass.
- **Blur:** `backdrop-filter: blur(18px) saturate(120%)`. Without backdrop-filter support the body rises to 94% opacity so text never sits on raw stars.
- **Rim:** a 1px masked gradient ring (`::before`, `mask-composite: exclude`) that is brightest at the top-left (28% parchment), fades through the sides, and catches a 10% gold kick at the bottom-right. Dialogs skip the pseudo-element, because their content scrolls, and use only the inset rims.
- **Bevel:** `inset 0 1px 0` parchment at 16% (top specular), `inset 0 -1px 0` black at 45% (bottom shadow).
- **Lift:** one ambient shadow, `0 14px 32px -16px rgba(0, 0, 0, 0.72)`.
- **Radius:** pill (`999px`) for the desktop nav, 26px for the dock and dialogs, 24px for sheets, 20px for the HUD.

Readability: over the night sky the glass body settles near `#06090a`, which keeps `--ink` text above 15:1 and `--muted` above 8:1. Reading cards (game rows, house pulse, bets binder, wall empty state) use `--obsidian` so stars and the moon never sit behind body copy. Never put `.liquid` directly over a photograph without the 82% body.

Do not set `position` on `.liquid`; hosts are already positioned (sticky nav, fixed dock, modal dialog) or set `position: relative` themselves (`.draft-hud`).

## 6. Gold chrome wordmark — `.wordmark`

`Caribbean Estates` in Fraunces 650, filled with three clipped background layers (`css/home.css`):

1. **Sweep:** a narrow 100° highlight band on a 250%-wide layer.
2. **Brushing:** a 4px repeating horizontal grain at 7% contrast.
3. **Chrome:** a vertical metal ramp. Pale highlight `#fff6d2`, gold `#e2b43a`, a dark horizon line `#8d5f13` at 53%, then a bright lower reflection back to `#fff0c0`.

Two `drop-shadow` filters give a 1px engraved lower edge and lift it off photographs; `text-shadow` is disabled because it bleeds through clipped text. The sweep runs **once**, 1.7s after a 0.75s delay, and then the wordmark rests with the band off the glyphs. With reduced motion there is no sweep. Without `background-clip: text` the wordmark falls back to solid `#ecc65a`.

## 7. Navigation

- **Desktop (> 800px):** a sticky glass pill holding all six sections. The active tab is a solid gold pill with a 1px inner highlight and no underglow. On Home it docks to the bottom of the curtain.
- **Mobile (≤ 800px):** a fixed bottom glass dock, `min(420px, 100% − 24px)` wide, sitting `max(10px, safe-area)` from the bottom. Four 54px targets: **Home, House, Bets, More**. Each has a 22px line icon (1.7 stroke) and an 11px label. The active item gets a quiet gold well with a 1px gold hairline; it is never a solid fill.
- **More** opens a glass sheet just above the dock with **Games, Quests, Wall**. Each row is 60px high with an icon tile, a Fraunces title and a one-line description. It closes on choice, outside tap, Escape, or when the viewport widens to desktop. While one of those sections is open, More shows as active.
- Content reserves `104px + safe-area` at the bottom on mobile so the dock never covers the last control.

## 8. Motion

| Moment | Duration | Easing |
| --- | --- | --- |
| Tap feedback (scale 0.97 → 1) | spring | Motion `stiffness: 380, damping: 32, mass: 0.9` |
| Colour and state changes | 160ms | `ease` |
| Sheet / dialog open and close | spring | same damped spring, 10–12px settle, no overshoot |
| Page change | 180ms fade + 6px settle | `cubic-bezier(0.16, 1, 0.3, 1)` |
| House Cup score roll-up | ~520ms | Ola, or the same damped spring if Ola is unavailable |
| Header arrival on Home | 900ms | `cubic-bezier(0.16, 1, 0.3, 1)` |
| Wordmark shimmer (once) | 1.7s + 0.75s delay | `cubic-bezier(0.45, 0, 0.2, 1)` |
| House tint shift in the sky | ~2s (τ 0.5s) | exponential |
| Sky: star twinkle | 0.35–1.45 rad/s per star | sine |
| Sky: lantern rise | 90–280s per crossing | linear |

`prefers-reduced-motion: reduce` removes the sky canvas entirely (the CSS gradient shows), the shimmer, the sheet rise, the tap scales and page transitions.

## 9. Living night sky — `js/sky.js`

One fixed, full-screen WebGL canvas (`.sky-gl`, `z-index: -1`) behind the app, drawn by a single fragment shader on a two-triangle quad:

- vertical twilight gradient with a warm dusk band on the horizon;
- two layers of hashed, twinkling stars that fade toward the horizon and around the moon;
- a low moon with a soft halo and value-noise maria;
- a perspective sea in the bottom 19–24% of the screen, with a shimmering moon path and glints tinted by the leading house;
- 5 slowly rising lantern bokeh discs and 6 drifting fireflies, both dimmer and slower than the first sky pass so the background stays cinematic behind type.

## 10. Mobile performance budgets

| Budget | Limit | How it's enforced |
| --- | --- | --- |
| Added asset weight | 0 KB of fonts and images | Shader and CSS; Three.js, Motion and Ola load from the CDN, with silent fallbacks |
| Sky resolution | 0.5× of the effective DPR | `setPixelRatio(min(dpr, 1.5) × 0.5)` |
| Sky DPR cap | 1.5 | as above |
| Sky frame rate | 30 fps max | frame skipping in the rAF loop |
| Sky shader | ≤ 30 loop iterations per pixel, no textures | 5 lanterns + 6 fireflies + 2 star cells |
| Sky while hidden | 0 draws | paused on `visibilitychange` and while the opaque Home curtain covers it |
| Sky failure | silent fallback | no WebGL2 context, a lost context or reduced motion removes the canvas and leaves the CSS gradient |
| Concurrent WebGL contexts | sky + at most one page scene | page scenes stop on every route change |
| Backdrop blur | ≤ 18px, on ≤ 3 visible surfaces | nav or dock, one sheet or HUD, one dialog |
| Tap targets | ≥ 44px (dock 54px) | |
| Console | 0 errors on every route | checked headless at 390×844 and 1440×900 |

## 11. Buttons

Three families, used everywhere:

- **Primary gold.** Solid `--gold`, gold-ink `#1a1404`, 1px inner highlight. One primary action per cluster.
- **Secondary obsidian hairline.** `.ghost`, Spin, Inspect, Sound, Captain. Solid 1px `--hairline`, ink text, no dashed stroke.
- **Quiet chip.** Hairline pill on obsidian. The selected chip is gold fill, matching the desktop nav.

Focus rings are 2px gold with 2px offset.

## 12. Cache busting

Stylesheets and `js/app.js` carry `?v=` query strings in `index.html`, and modules import siblings with their own `?v=`. Bump the number on any file you change, and on every importer of a changed module. `js/motion.js` is the Motion/Ola helper.
