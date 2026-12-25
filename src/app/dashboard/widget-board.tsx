"use client";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useTransition } from "react";
import { DEFAULT_LAYOUT, SIZES, WIDGETS, type Layout, type Size, type WidgetId } from "@/lib/widgets";
import { saveLayout } from "../settings/actions";
import { Swipe } from "../swipe";
import { Icon } from "../ui-icon";

// Wide screens get 6 columns: a third (s), half (m) or all (l). Tablets 2, phones 1.
const SPAN: Record<Size, string> = { s: "xl:col-span-2", m: "xl:col-span-3", l: "md:col-span-2 xl:col-span-6" };
const COLS = { md: { s: 1, m: 1, l: 2 }, xl: { s: 2, m: 3, l: 6 } } as const;
const MD = ["", "md:col-span-1", "md:col-span-2"];
const XL = ["", "", "xl:col-span-2", "xl:col-span-3", "xl:col-span-4", "xl:col-span-5", "xl:col-span-6"];

/** Column spans with no holes: a tile that ends a row early (the next one doesn't fit, or it's the last) stretches
 *  to the row's end, so a lone half-width tile never leaves an empty half beside it (UI review, Dec 18). */
function filled(layout: Layout, cols: 2 | 6, size: Record<Size, number>): number[] {
  const spans = layout.map((w) => size[w.size]);
  let used = 0;
  spans.forEach((n, i) => {
    used += n;
    const next = spans[i + 1];
    if (next == null || used + next > cols) { spans[i] += cols - used; used = 0; }
  });
  return spans;
}
const SIZE_NAME: Record<Size, string> = { s: "Small", m: "Medium", l: "Large" };
const grid = "grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-6";

/** The home page as tiles (Colby, Dec 16; iOS home-screen editing). Customize → drag tiles to reorder (the others
 *  slide out of the way), pick a size, remove, or add back. Done saves it to your account. */
export function WidgetBoard({ layout: saved, widgets }: { layout: Layout; widgets: Record<WidgetId, React.ReactNode> }) {
  const [editing, setEditing] = useState(false);
  const [layout, setLayout] = useState(saved);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), // a tap on a button isn't a drag
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }), // Space to lift, arrows to move
  );
  const hidden = (Object.keys(WIDGETS) as WidgetId[]).filter((id) => !layout.some((w) => w.id === id));

  const drop = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    setLayout((l) => arrayMove(l, l.findIndex((w) => w.id === active.id), l.findIndex((w) => w.id === over.id)));
  };
  const resize = (id: WidgetId, size: Size) => setLayout((l) => l.map((w) => (w.id === id ? { ...w, size } : w)));
  const remove = (id: WidgetId) => setLayout((l) => l.filter((w) => w.id !== id));
  const add = (id: WidgetId) => setLayout((l) => [...l, DEFAULT_LAYOUT.find((w) => w.id === id) ?? { id, size: "m" }]);
  const done = () => start(async () => {
    const r = await saveLayout(layout);
    if (r.ok) { setEditing(false); setError(""); } else setError(r.message ?? "Couldn't save.");
  });
  const cancel = () => { setLayout(saved); setEditing(false); setError(""); };

  const bar = "pressable h-9 rounded-full px-4 text-sm font-medium";
  if (!editing) {
    const md = filled(layout, 2, COLS.md), xl = filled(layout, 6, COLS.xl);
    // Phone: the month's overview stays a full card; each run of other tiles becomes one row you swipe through.
    const runs: number[][] = [];
    layout.forEach((w, i) => {
      if (w.id === "overview" || i === 0 || layout[i - 1].id === "overview") runs.push([]);
      runs.at(-1)!.push(i);
    });
    return (
      <div>
        <div className={grid}>
          {runs.map((run) => (
            <Swipe key={layout[run[0]].id} count={run.length} label="Charts">
              {run.map((i) => <div key={layout[i].id} className={`min-w-0 [&>*]:h-full ${run.length > 1 ? "swipe-item" : ""} ${MD[md[i]]} ${XL[xl[i]]}`}>{widgets[layout[i].id]}</div>)}
            </Swipe>
          ))}
        </div>
        <div className="mt-8 flex justify-center">
          <button type="button" onClick={() => setEditing(true)} className={`${bar} flex items-center gap-2 bg-surface/85 text-muted shadow-sm backdrop-blur hover:bg-surface hover:text-ink`}>
            <Icon size={16} d="M3 5h8M15 5h2M3 15h2M9 15h8M13 3v4M7 13v4" /> Customize home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Sticky so Done is always in reach while dragging down a long page. */}
      <div className="sticky top-2 z-20 mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface/90 p-2 pl-4 shadow-[0_8px_24px_rgb(0_0_0/0.08)] backdrop-blur">
        <span className="mr-auto text-sm font-medium">Drag tiles to move them. Pick a size, or remove.</span>
        {error && <span role="status" className="text-sm text-[var(--danger)]">{error}</span>}
        <button type="button" onClick={() => setLayout(DEFAULT_LAYOUT)} className={`${bar} text-muted hover:bg-line/60 hover:text-ink`}>Reset</button>
        <button type="button" onClick={cancel} className={`${bar} text-muted hover:bg-line/60 hover:text-ink`}>Cancel</button>
        <button type="button" onClick={done} disabled={pending} className={`${bar} bg-ink text-canvas disabled:opacity-50`}>{pending ? "Saving…" : "Done"}</button>
      </div>
      {hidden.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Add:</span>
          {hidden.map((id) => (
            <button key={id} type="button" onClick={() => add(id)}
              className="pressable h-8 rounded-full border border-dashed border-muted/50 px-3 text-muted hover:border-ink hover:text-ink">+ {WIDGETS[id]}</button>
          ))}
        </div>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={drop}>
        <SortableContext items={layout.map((w) => w.id)} strategy={rectSortingStrategy}>
          <div className={grid}>
            {layout.map((w) => (
              <Tile key={w.id} id={w.id} size={w.size} onResize={(s) => resize(w.id, s)} onRemove={() => remove(w.id)}>
                {widgets[w.id]}
              </Tile>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

/** One tile while customizing: the widget dimmed under a toolbar; the whole tile is the drag handle. */
function Tile({ id, size, onResize, onRemove, children }: {
  id: WidgetId; size: Size; onResize: (s: Size) => void; onRemove: () => void; children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  // The mouse/finger can grab anywhere on the tile; keyboard and screen readers use the handle (Space, arrows, Space).
  return (
    <section ref={setNodeRef} {...listeners} aria-label={WIDGETS[id]}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`relative min-w-0 cursor-grab touch-none rounded-2xl outline-2 outline-dashed outline-offset-4 ${SPAN[size]} ${
        isDragging ? "z-10 cursor-grabbing outline-ink shadow-2xl" : "outline-muted/40"}`}>
      <div className="pointer-events-none h-full select-none opacity-60 [&>*]:h-full" inert>{children}</div>
      <button ref={setActivatorNodeRef} type="button" {...attributes} {...listeners} aria-label={`Move ${WIDGETS[id]}`}
        aria-roledescription="draggable widget"
        className="absolute left-2 top-2 flex size-9 cursor-grab items-center justify-center rounded-full border border-line bg-surface text-muted shadow-sm hover:text-ink">
        <svg aria-hidden width="14" height="14" viewBox="0 0 20 20" fill="currentColor">
          {[6, 10, 14].flatMap((y) => [7, 13].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.4" />))}
        </svg>
      </button>
      <div className="absolute right-2 top-2 flex items-center gap-1 rounded-full border border-line bg-surface p-1 shadow-sm"
        onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
        {SIZES.map((s) => (
          <button key={s} type="button" aria-label={SIZE_NAME[s]} aria-pressed={size === s} onClick={() => onResize(s)}
            className={`h-7 min-w-7 rounded-full px-2 text-xs font-semibold uppercase ${size === s ? "bg-ink text-canvas" : "text-muted hover:bg-line/60"}`}>{s}</button>
        ))}
        <button type="button" aria-label={`Remove ${WIDGETS[id]}`} onClick={onRemove}
          className="flex size-7 items-center justify-center rounded-full text-muted hover:bg-[var(--danger)]/10 hover:text-[var(--danger)]">
          <Icon size={13} d="M5 5l10 10M15 5L5 15" />
        </button>
      </div>
    </section>
  );
}
