"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

/** Just what the graph needs from the grouped notes (keeps the client payload small). */
export type GraphSubject = {
  name: string;
  topics: { name: string; notes: { id: string; slug: string; title: string }[] }[];
};

type Kind = "subject" | "topic" | "note";

type GraphNode = {
  id: string;
  kind: Kind;
  label: string;
  slug?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
};

type GraphLink = { source: number; target: number; length: number };

// Drawing space; the SVG scales it to the box.
const WIDTH = 320;
const HEIGHT = 200;

const RADIUS: Record<Kind, number> = { subject: 7, topic: 4.5, note: 2.5 };

// Zoom limits and the step for the +/- buttons.
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const ZOOM_STEP = 1.4;

/** Pan / zoom: drawing point p shows at p * k + (x, y). */
type View = { k: number; x: number; y: number };
const HOME_VIEW: View = { k: 1, x: 0, y: 0 };

/** Zoom by `factor`, keeping the drawing point under (px, py) (in viewBox units) fixed on screen. */
function zoomAt(view: View, factor: number, px: number, py: number): View {
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.k * factor));
  const ratio = k / view.k;
  return { k, x: px - (px - view.x) * ratio, y: py - (py - view.y) * ratio };
}

// Physics, tuned by eye for a few dozen nodes.
const REPULSION = 700; // pushes every pair of nodes apart (falls off with distance squared)
const SPRING = 0.06; // pulls linked nodes toward their rest length
const GRAVITY = 0.012; // keeps the whole graph near the centre
const DAMPING = 0.82; // velocity kept each tick
const ALPHA_DECAY = 0.985; // the simulation cools and stops once alpha is tiny
const ALPHA_MIN = 0.01;

/** Subject → topic → note as nodes and links. Start positions are deterministic (same on server and client). */
function buildGraph(subjects: GraphSubject[]) {
  const nodes: GraphNode[] = [];
  const links: GraphLink[] = [];
  const add = (node: Omit<GraphNode, "x" | "y" | "vx" | "vy">) => {
    // Spread start positions on a spiral so nothing begins stacked on top of anything else.
    const i = nodes.length;
    const angle = i * 2.399963; // golden angle
    const r = 6 * Math.sqrt(i + 1);
    nodes.push({ ...node, x: WIDTH / 2 + r * Math.cos(angle), y: HEIGHT / 2 + r * Math.sin(angle), vx: 0, vy: 0 });
    return i;
  };

  for (const subject of subjects) {
    const s = add({ id: `s:${subject.name}`, kind: "subject", label: subject.name });
    for (const topic of subject.topics) {
      const t = add({ id: `t:${subject.name}/${topic.name}`, kind: "topic", label: topic.name });
      links.push({ source: s, target: t, length: 80 });
      for (const note of topic.notes) {
        const n = add({ id: `n:${note.id}`, kind: "note", label: note.title, slug: note.slug });
        links.push({ source: t, target: n, length: 38 });
      }
    }
  }

  return { nodes, links };
}

/** One step of the simulation, scaled by alpha (how "hot" it still is). The dragged node stays put. */
function tick(nodes: GraphNode[], links: GraphLink[], alpha: number, pinned: number | null) {
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d2 = dx * dx + dy * dy;
      if (d2 < 0.01) {
        dx = 0.1;
        dy = 0.1;
        d2 = 0.02;
      }
      const d = Math.sqrt(d2);
      const f = (REPULSION / Math.max(d2, 16)) * alpha;
      a.vx -= (dx / d) * f;
      a.vy -= (dy / d) * f;
      b.vx += (dx / d) * f;
      b.vy += (dy / d) * f;
    }
  }

  for (const link of links) {
    const a = nodes[link.source];
    const b = nodes[link.target];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
    const f = (d - link.length) * SPRING * alpha;
    a.vx += (dx / d) * f;
    a.vy += (dy / d) * f;
    b.vx -= (dx / d) * f;
    b.vy -= (dy / d) * f;
  }

  nodes.forEach((node, i) => {
    if (i === pinned) {
      node.vx = 0;
      node.vy = 0;
      return;
    }
    node.vx = (node.vx + (WIDTH / 2 - node.x) * GRAVITY * alpha) * DAMPING;
    node.vy = (node.vy + (HEIGHT / 2 - node.y) * GRAVITY * alpha) * DAMPING;
    // Keep nodes inside the box.
    node.x = Math.min(WIDTH - 8, Math.max(8, node.x + node.vx));
    node.y = Math.min(HEIGHT - 8, Math.max(8, node.y + node.vy));
  });
}

/**
 * A small force-directed graph of the notes: subjects linked to their topics, topics to their notes. It settles
 * on load, then stops; drag a node to shake it up. Hover shows a node's name below; click a note to open it.
 */
export default function NotesGraph({ subjects }: { subjects: GraphSubject[] }) {
  const router = useRouter();
  // Fixed per render: node names / kinds, links and deterministic start positions.
  const graph = useMemo(() => buildGraph(subjects), [subjects]);
  // The simulation moves its own copy of the nodes (a ref); each frame's positions are copied into state to draw.
  const simRef = useRef<GraphNode[]>([]);
  const [positions, setPositions] = useState(() => graph.nodes.map(({ x, y }) => ({ x, y })));
  const [hovered, setHovered] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>(HOME_VIEW);
  // Latest view for event handlers (kept in sync after each render).
  const viewRef = useRef(view);
  useEffect(() => {
    viewRef.current = view;
  }, [view]);
  const panRef = useRef<{ startX: number; startY: number; from: View } | null>(null);
  const alphaRef = useRef(1);
  const dragRef = useRef<{ index: number; moved: boolean } | null>(null);
  const runningRef = useRef(false);

  const snapshot = () => setPositions(simRef.current.map(({ x, y }) => ({ x, y })));

  // Runs the animation loop until the graph cools. Reduced motion: settle in one go, no animation.
  function start() {
    if (runningRef.current) return;
    runningRef.current = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = () => {
      do {
        tick(simRef.current, graph.links, alphaRef.current, dragRef.current?.index ?? null);
        // Hold some heat while dragging so neighbours follow.
        alphaRef.current = dragRef.current ? Math.max(alphaRef.current, 0.3) : alphaRef.current * ALPHA_DECAY;
      } while (reduced && !dragRef.current && alphaRef.current > ALPHA_MIN);
      snapshot();
      if (alphaRef.current > ALPHA_MIN || dragRef.current) requestAnimationFrame(step);
      else runningRef.current = false;
    };
    requestAnimationFrame(step);
  }

  useEffect(() => {
    simRef.current = graph.nodes.map((node) => ({ ...node }));
    alphaRef.current = 1;
    start();
    // start() only reads refs and the memoised graph.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph]);

  // Wheel / trackpad zoom around the cursor. Attached by hand: React's wheel listener can't preventDefault,
  // and the page shouldn't scroll while zooming the graph.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = svg.getBoundingClientRect();
      const px = ((event.clientX - rect.left) / rect.width) * WIDTH;
      const py = ((event.clientY - rect.top) / rect.height) * HEIGHT;
      setView((v) => zoomAt(v, Math.exp(-event.deltaY * 0.002), px, py));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  // Pointer position in viewBox units (the box), and in drawing units (after undoing pan / zoom).
  function toBox(event: ReactPointerEvent) {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
    };
  }
  function toGraph(event: ReactPointerEvent) {
    const { x, y } = toBox(event);
    const v = viewRef.current;
    return { x: (x - v.x) / v.k, y: (y - v.y) / v.k };
  }

  // Dragging empty space pans.
  function onBackgroundPointerDown(event: ReactPointerEvent) {
    (event.target as Element).setPointerCapture(event.pointerId);
    const { x, y } = toBox(event);
    panRef.current = { startX: x, startY: y, from: viewRef.current };
  }

  // +/- buttons zoom around the centre of the box.
  const zoomBy = (factor: number) => setView((v) => zoomAt(v, factor, WIDTH / 2, HEIGHT / 2));

  function onPointerDown(event: ReactPointerEvent, index: number) {
    event.preventDefault();
    (event.target as Element).setPointerCapture(event.pointerId);
    dragRef.current = { index, moved: false };
    alphaRef.current = Math.max(alphaRef.current, 0.3);
    start();
  }

  function onPointerMove(event: ReactPointerEvent) {
    const pan = panRef.current;
    if (pan) {
      const { x, y } = toBox(event);
      setView({ ...pan.from, x: pan.from.x + x - pan.startX, y: pan.from.y + y - pan.startY });
      return;
    }
    const drag = dragRef.current;
    const node = drag && simRef.current[drag.index];
    if (!drag || !node) return;
    const { x, y } = toGraph(event);
    if (Math.abs(node.x - x) + Math.abs(node.y - y) > 1) drag.moved = true;
    node.x = x;
    node.y = y;
  }

  function onPointerUp(index: number) {
    const drag = dragRef.current;
    dragRef.current = null;
    const slug = graph.nodes[index].slug;
    // A click (no drag) on a note opens it.
    if (drag && !drag.moved && slug) router.push(`/notes/${slug}`);
  }

  const at = (i: number) => positions[i] ?? graph.nodes[i];

  const counts = {
    subjects: subjects.length,
    topics: subjects.reduce((sum, s) => sum + s.topics.length, 0),
    notes: subjects.reduce((sum, s) => sum + s.topics.reduce((n, t) => n + t.notes.length, 0), 0),
  };
  const hoveredNode = hovered === null ? null : graph.nodes[hovered];

  return (
    <figure className="relative border border-line bg-white">
      {/* Zoom controls: plain text buttons in the corner (scroll to zoom and drag empty space to pan also work). */}
      <div className="absolute right-2 top-2 z-10 flex gap-1 text-xs">
        {[
          { label: "+", title: "Zoom in", onClick: () => zoomBy(ZOOM_STEP), disabled: view.k >= MAX_ZOOM },
          { label: "−", title: "Zoom out", onClick: () => zoomBy(1 / ZOOM_STEP), disabled: view.k <= MIN_ZOOM },
          { label: "reset", title: "Reset zoom", onClick: () => setView(HOME_VIEW), disabled: view === HOME_VIEW },
        ].map((button) => (
          <button
            key={button.label}
            type="button"
            title={button.title}
            aria-label={button.title}
            onClick={button.onClick}
            disabled={button.disabled}
            className="inline-flex h-6 min-w-6 items-center justify-center border border-line bg-surface px-1.5 text-gray-700 transition-colors hover:border-accent hover:bg-accent hover:text-white disabled:pointer-events-none disabled:opacity-40"
          >
            {button.label}
          </button>
        ))}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="block h-auto w-full touch-none select-none"
        role="img"
        aria-label={`Graph of ${counts.notes} notes in ${counts.topics} topics across ${counts.subjects} subjects`}
        onPointerMove={onPointerMove}
        onPointerUp={() => (panRef.current = null)}
      >
        {/* Empty space behind everything: dragging it pans. */}
        <rect
          width={WIDTH}
          height={HEIGHT}
          fill="transparent"
          className="cursor-grab active:cursor-grabbing"
          onPointerDown={onBackgroundPointerDown}
        />
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
        {graph.links.map((link) => {
          const a = at(link.source);
          const b = at(link.target);
          const lit = hovered === link.source || hovered === link.target;
          return (
            <line
              key={`${graph.nodes[link.source].id}-${graph.nodes[link.target].id}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className={cn("transition-colors", lit ? "stroke-gray-700" : "stroke-gray-300")}
              strokeWidth={lit ? 1 : 0.75}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}

        {graph.nodes.map((node, i) => {
          const { x, y } = at(i);
          return (
          <g
            key={node.id}
            className={cn("cursor-grab active:cursor-grabbing", node.slug && "cursor-pointer")}
            onPointerDown={(event) => onPointerDown(event, i)}
            onPointerUp={() => onPointerUp(i)}
            onPointerEnter={() => setHovered(i)}
            onPointerLeave={() => setHovered((h) => (h === i ? null : h))}
          >
            {/* Bigger invisible hit area so small nodes are easy to grab. */}
            <circle cx={x} cy={y} r={RADIUS[node.kind] + 4} fill="transparent" />
            <circle
              cx={x}
              cy={y}
              r={RADIUS[node.kind] + (hovered === i ? 1 : 0)}
              className={cn(
                node.kind === "subject" && "fill-accent-2",
                node.kind === "topic" && "fill-gray-500",
                node.kind === "note" && (hovered === i ? "fill-accent" : "fill-gray-300"),
              )}
            />
            {/* Subjects and topics are labelled; notes show their title below on hover. */}
            {node.kind !== "note" && (
              <text
                x={x}
                y={y - RADIUS[node.kind] - 3}
                textAnchor="middle"
                // White outline behind the letters so links passing underneath don't cut through them.
                style={{ paintOrder: "stroke", stroke: "var(--surface)", strokeWidth: 3, strokeLinejoin: "round" }}
                className={cn(
                  "pointer-events-none fill-gray-700",
                  node.kind === "subject" ? "text-[9px] font-semibold" : "text-[7px]",
                )}
              >
                {node.label}
              </text>
            )}
          </g>
          );
        })}
        </g>
      </svg>

      <figcaption className="truncate border-t border-line px-3 py-1.5 text-xs text-gray-500">
        {hoveredNode
          ? `${hoveredNode.kind}: ${hoveredNode.label}`
          : `${counts.subjects} ${counts.subjects === 1 ? "subject" : "subjects"} · ${counts.topics} ${
              counts.topics === 1 ? "topic" : "topics"
            } · ${counts.notes} ${counts.notes === 1 ? "note" : "notes"}`}
      </figcaption>
    </figure>
  );
}
