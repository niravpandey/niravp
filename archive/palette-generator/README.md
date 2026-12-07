# Palette generator (archived)

A dev tool that searches for a site colour palette from your feedback. It found the site's current default
palette, `palette-1` in `app/globals.css`. It's parked here as a possible standalone project; nothing on the
site imports it.

## Files

- `PaletteGenerator.tsx`: the panel, the search and the preference model (client component).
- `ColorWheel.tsx`: the colour wheel visualiser. Each colour is placed by hue (angle) and saturation
  (√chroma as radius), and every colour is linked to every other.

## How it works

1. **Palette recipe.** A palette is a few numbers (`Params`):
   - base hue
   - harmony and the second-hue offset
   - accent and highlight chroma
   - background tint
   - navbar style: matches links, matches highlight, or charcoal

   `build()` turns those into CSS custom properties.
2. **Rules (heuristics, not laws).**
   - **Harmonies:** complementary, split-complementary, triadic, analogous, monochrome, plus `free`, which
     breaks the rules on purpose.
   - **Muddy band:** the base hue avoids 75°–115° (yellow/olive turns brown when darkened), except in `free`.
   - **Contrast targets (always enforced):** lightness is solved by binary search, not picked:

     | Colour | Target |
     |---|---|
     | Titles | ≥ 10:1 on the page |
     | Links | ≥ 4.5:1 (WCAG AA) |
     | Highlight | ≥ 3.5:1 |
     | White navbar text | ≥ 7:1 |

     A 3% margin absorbs hex rounding.
   - **Gamut:** chroma is cut until the colour fits sRGB.
3. **Exploration phase (first 10 palettes).** Each palette is the most different of 80 rule-following
   candidates from everything already shown (farthest-point sampling), so the first votes cover the wheel.
4. **Suggestion phase.** Each "Next" builds 300 candidates: tweaks of liked palettes and fresh ones. Each is
   scored by:
   - **per-colour votes:** Gaussian kernels in OKLab, per role (navbar, titles, links, highlight, lines, box,
     page);
   - **per-aspect votes:** scheme, navbar style, saturation, background tint;
   - **whole-palette Like/Nope:** a small L2-regularised logistic regression over features. These are soft
     hue bins for the link and highlight hues, navbar style, scheme, saturation and tint. The regression
     assigns credit: it learns what your Nopes share that your Likes don't;
   - **a novelty bonus** that fades as votes accumulate.

   It then picks from the top 8 with softmax weights.
5. **Votes are staged.** Mark several colours or aspects, then press Next, which uses them all at once.
6. **Saving.** "Save palette" names the palette and each colour. Copy CSS gives a ready-to-paste
   `[data-palette="…"]` block.

Votes, favourites and saved palettes live in `localStorage` (`palette-feedback-v3`,
`palette-favourites-v3`, `palette-saved-v1`).

## Reviving it

To use it on the site again, render it in dev only from `app/layout.tsx`:

```tsx
import PaletteGenerator from "@/archive/palette-generator/PaletteGenerator";
// …inside <body>:
{process.env.NODE_ENV === "development" && <PaletteGenerator />}
```

For a standalone app, the colour maths (OKLCH ↔ sRGB, contrast, gamut fitting), the search and the model
have no dependencies beyond React. They could become a small library, with the panel as its demo.
