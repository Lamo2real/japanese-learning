# Design: Yozakura (night cherry blossoms)

The world: a spring evening under lantern-lit cherry trees. A deep ink-indigo sky, blossom branches silhouetted at the edges, and petals drifting down the whole time. The UI floats on refractive glass panels that bend the petals and branches behind them.

## Mode
Operate (app UI). Brand lives in the backdrop, the glass, the type and the result moment. Controls stay familiar and big.

## Color (OKLCH, defined in src/styles.css)
- Sky: ink-indigo `oklch(0.18 0.04 275)` deepening to `oklch(0.12 0.03 280)`.
- Blossom: `oklch(0.86 0.07 355)` (petal), `oklch(0.72 0.13 355)` (deep pink).
- Lantern (primary action): vermilion `oklch(0.66 0.19 35)` and amber glow `oklch(0.82 0.13 75)`.
- Matcha (correct): `oklch(0.78 0.13 140)`. Beni (wrong): `oklch(0.68 0.17 20)`.
- Text: warm paper `oklch(0.96 0.01 80)`, secondary `oklch(0.80 0.02 300)`.
- Light theme "Haru" (spring morning): pale sky `oklch(0.95 0.03 250)`, ink text, the same accents.

## Type
- Display and large kana: Shippori Mincho (brush-like mincho), self-hosted via fontsource.
- UI and reading: Zen Kaku Gothic New, self-hosted. The kana unicode-range subsets keep the download small.
- Kana prompts run very large (clamp 4rem to 9rem); they are the hero of each exercise.

## Material
- Refractive glass (`.glass`): an SVG turbulence and displacement filter in backdrop-filter, a light blur, and a 1px lit top edge. Safari falls back to blur and saturation.
- Shadows have an offset and a soft blur. No hard offset shadows.

## Motion
- Ambient: a canvas of falling petals (tumbling 3D flip, drift, wind gusts), reduced to a still scene under prefers-reduced-motion or when the setting is off.
- The one authored moment: the result screen. The grade counts up and a burst of petals erupts from the grade.
- Feedback sheets slide up with an exponential ease-out (cubic-bezier(0.16, 1, 0.3, 1)).

## Icons
lucide-react, 2px stroke, everywhere. No emoji as icons.
