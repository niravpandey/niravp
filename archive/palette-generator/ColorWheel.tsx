"use client";

import { useState } from "react";

export type WheelPoint = { label: string; hex: string; hue: number; chroma: number; lightness: number };

const SIZE = 240;
const C = SIZE / 2;
const R = SIZE / 2 - 14; // leave room for dots on the rim
const MAX_CHROMA = 0.2; // chroma that reaches the rim

// OKLCH hue ring for the background, sampled every 30° (the browser interpolates between stops).
const RING = Array.from({ length: 13 }, (_, i) => `oklch(0.75 0.13 ${i * 30})`).join(", ");

/** Screen position of a colour: angle = hue (0° at 3 o'clock, clockwise like the conic gradient), radius = √chroma. */
function position(point: WheelPoint) {
  // Square root spreads the low-saturation colours (page, lines, box) out of the very centre.
  const r = Math.sqrt(Math.min(point.chroma / MAX_CHROMA, 1)) * R;
  const a = (point.hue * Math.PI) / 180;
  return { x: C + r * Math.cos(a), y: C + r * Math.sin(a) };
}

/**
 * Colour wheel: every palette colour plotted by hue (angle) and saturation (distance from the centre;
 * greys and near-whites sit in the middle), with a line joining each colour to every other one, so the
 * palette's harmony shows as a shape. Hover a dot (or its legend row) to pick out its links.
 */
export default function ColorWheel({ points }: { points: WheelPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const placed = points.map((p) => ({ ...p, ...position(p) }));

  return (
    <figure className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: SIZE, height: SIZE }}>
        {/* Hue ring, fading to white at the centre (zero saturation). */}
        <div
          aria-hidden
          className="absolute rounded-full"
          style={{
            inset: 14,
            background: `radial-gradient(closest-side, #ffffff, rgba(255,255,255,0.15) 85%, transparent), conic-gradient(from 90deg, ${RING})`,
          }}
        />
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0" role="img" aria-label="Palette colours on a colour wheel">
          {/* Spokes every 30° and two saturation rings, as faint guides. */}
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * 30 * Math.PI) / 180;
            return <line key={i} x1={C} y1={C} x2={C + R * Math.cos(a)} y2={C + R * Math.sin(a)} stroke="#ffffff" strokeOpacity={0.5} strokeWidth={0.75} />;
          })}
          {[0.5, 1].map((f) => (
            <circle key={f} cx={C} cy={C} r={R * f} fill="none" stroke="#ffffff" strokeOpacity={0.6} strokeWidth={0.75} />
          ))}

          {/* Every colour linked to every other one. */}
          {placed.flatMap((a, i) =>
            placed.slice(i + 1).map((b, k) => {
              const j = i + 1 + k;
              const lit = active === null || active === i || active === j;
              return (
                <line
                  key={`${i}-${j}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="#111111"
                  strokeOpacity={lit ? (active === null ? 0.35 : 0.8) : 0.06}
                  strokeWidth={lit && active !== null ? 1.25 : 0.75}
                />
              );
            }),
          )}

          {placed.map((p, i) => (
            <circle
              key={p.label}
              cx={p.x}
              cy={p.y}
              r={active === i ? 9 : 7}
              fill={p.hex}
              stroke="#111111"
              strokeWidth={1.25}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              className="cursor-pointer transition-[r]"
            >
              <title>{`${p.label} ${p.hex} · hue ${Math.round(p.hue)}°`}</title>
            </circle>
          ))}
        </svg>
      </div>

      <figcaption className="grid w-full grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] text-gray-500">
        {points.map((p, i) => (
          <span
            key={p.label}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            className={`flex min-w-0 items-center gap-1.5 ${active === i ? "text-gray-900" : ""}`}
          >
            <span className="h-2.5 w-2.5 shrink-0 border border-gray-400" style={{ background: p.hex }} />
            <span className="truncate">{p.label}</span>
            <span className="ml-auto tabular-nums">{Math.round(p.hue)}°</span>
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
