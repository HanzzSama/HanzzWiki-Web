# DESIGN.md — Halde One

Style rules for every section, component, and future change on the Halde Audio product site.

## Vibe

Industrial design catalogue, calm and tactile, like a product page from a small Scandinavian hardware brand. Warm light greys, real oiled oak, one cobalt button colour. Big light-weight wide type, generous whitespace, and one central object: a CSS 3D speaker you can turn, take apart, and hear.

## Palette

Use CSS custom properties from `css/tokens.css`:

- **Stone (page ground):** `#E8E5DF`
- **Paper (tiles, light text on dark):** `#F3F1EC`
- **Ink:** `#1B1A18`
- **Ink soft:** `rgba(27, 26, 24, 0.66)`
- **Hairline:** `rgba(27, 26, 24, 0.12)`
- **Cobalt (primary button, chart curve, active states, focus ring):** `#2B45E8`
- **Cobalt base (tactile key underside):** `#101A5C`
- **Oak:** `#C99C69` to `#B98955`
- **Finishes (shell / shade):**
  - Chalk: `#E4E0D8 / #C9C3B8`
  - Sage: `#B9C3AE / #98A48C`
  - Butter: `#EBD8A2 / #CDB97F`
- **Pinned story chapter backgrounds:** `#E8E5DF` (hero), `#EBDFCC` (sand), `#DCE3E4` (mist), `#E3E6D6` (pale sage), `#E8E5DF` (inside).

## Typography

- **Primary face:** `Archivo` variable (`wdth,wght@62..125,100..900`).
  - Display headings: `font-stretch: 118%`, weight `300`, letter-spacing `-0.045em`, line-height `0.9` to `0.98`.
  - Wordmark and big numerals: `font-stretch: 125%`, weight `500` to `800`.
  - Body text: `100%` width, `15px` to `17px`, line-height `1.55`.
- **Measurements only:** `IBM Plex Mono` for spec values, chart axes, volume readout, and hardware silkscreen labels.
- **Scale:** Hero headline `clamp(2.7rem, 6.4vw, 6.6rem)`, section titles `clamp(2.4rem, 4.8vw, 4.6rem)`.

## Buttons and Interactive Controls

- **Tactile Add to Bag key:** Dark `#101A5C` base `5px` taller than a cobalt `#2B45E8` cap (`border-radius: 14px`). Pointer down or Space/Enter pushes the cap `5px` down via spring (`900/28`). Hover sweeps a `105deg` white sheen (`32%` center). Click rolls label to "Added to bag" with a check and bottom progress hairline.
- **Play button:** Round ink key with play/pause icon swap (rotate/scale `0.32s`) and a `1.5px` cobalt ring that scales with the kick envelope.
- **Cursors:** `cursor: pointer` on every `a`, `button`, `[role=radio]`, `[role=tab]`. Draggable surfaces use `cursor: grab` and `grabbing` while held.
- **Focus:** `2px solid #2B45E8` with `3px` offset (`:focus-visible`).

## Spacing and Layout

- Fixed `64px` top bar (`1fr auto 1fr` grid from `768px` upward).
- Max content width `1440px` with responsive gutter `clamp(1.25rem, 3.2vw, 2.75rem)`.
- Tiles use `border-radius: 16px`, buttons `14px`, compact controls `8px` to `10px`.
- Use CSS `position: sticky` for the story stage and buy details column.
- Breakpoints: `700px` (dot field cell size), `768px` (nav grid), `900px` (story & buy layout), `1024px` (story rail & nav track label), `1280px` (nav price link).

## Motion

- **Single easing curve:** `cubic-bezier(0.16, 1, 0.3, 1)` (`--ease` in CSS, `halde` in GSAP `CustomEase`). No bounce.
- **Entrances:** `0.7s`, opacity `0 -> 1` and y `24px -> 0`, once at `15%` intersection. Colours `0.2s`.
- **One clock:** `gsap.ticker` drives Lenis, springs, speaker rendering, dot field, and level bars. No extra `requestAnimationFrame` loops.
- **Properties:** Animate `transform` and `opacity` only. Exceptions: accordion height, SVG chart path `stroke-dashoffset`, nav play button width, and the owners quote blur crossfade.
- **Reduced motion:** Respect `prefers-reduced-motion` dynamically (disable Lenis, load assembly, float, tilt, finish spin, flying box, sheen, dial kick, and review rotation; keep scroll-linked poses and opacity/colour fades).

## Things to Avoid

- No gradients in text.
- No glassmorphism (`backdrop-filter`).
- No pill badges or marketing eyebrows.
- No ALL CAPS eyebrows.
- No emoji.
- No em dashes in UI copy.
- No 3D libraries, frameworks, TypeScript, Tailwind, build steps, or external audio files.
