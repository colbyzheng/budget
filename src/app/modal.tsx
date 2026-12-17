"use client";
import { useEffect, useRef, useState } from "react";

/** A pop-up over the page, styled by `dialog.sheet` in globals.css (Dec 15, from the motion research):
 *  - phone: an iOS-style sheet that springs up from the bottom while the page shrinks behind it;
 *    drag the handle down to dismiss (Vaul's feel);
 *  - desktop: a centred panel that pops in from 96% with a fade (Linear/Raycast).
 *  Escape, the backdrop, or a flick closes it. `instant` skips the animation (keyboard opens shouldn't animate).
 *  ⋯ edit renders it only while open, so each open starts fresh (Colby, Dec 4).
 *  The Add panel keeps it mounted and toggles `open`, so a half-typed receipt survives closing. */
const WIDTHS = { narrow: "22rem", normal: "32rem", wide: "48rem" };

export function Modal({ open = true, width = "normal", instant, onClose, children }: {
  open?: boolean; width?: keyof typeof WIDTHS; instant?: boolean; onClose: () => void; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ y: number; t: number } | null>(null);
  // Content changes (another transaction type, the split section) glide to the new height instead of jumping:
  // measure the inner box and animate the outer one to it.
  const inner = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ h?: number; glide: boolean }>({ glide: false });
  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    // From 0 (the dialog was shut) it snaps, so opening isn't a grow animation on top of the slide-in.
    const ro = new ResizeObserver(() => setSize((old) => ({ h: el.offsetHeight, glide: !!old.h && el.offsetHeight > 0 })));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const d = ref.current; // the browser's own modal: focus trap + Escape for free
    if (open && !d?.open) d?.showModal();
    if (!open && d?.open) d.close();
  }, [open]);

  // Drag-to-dismiss on the handle: follow the finger, then close if pulled far or flicked fast.
  const move = (e: React.PointerEvent) => {
    if (!drag.current || !ref.current) return;
    const dy = Math.max(0, e.clientY - drag.current.y);
    ref.current.style.transition = "none";
    ref.current.style.translate = `0 ${dy}px`;
  };
  const release = (e: React.PointerEvent) => {
    const d = ref.current, start = drag.current;
    drag.current = null;
    if (!d || !start) return;
    const dy = e.clientY - start.y, speed = dy / Math.max(1, e.timeStamp - start.t); // px per ms
    d.style.transition = d.style.translate = "";
    if (dy > 120 || speed > 0.5) d.close();
  };

  return (
    <dialog ref={ref} onClose={onClose}
      // A press that starts on the dialog itself (not the inner box) is on the dimmed backdrop.
      // pointerdown, not click: dragging out of a text box and letting go on the backdrop won't close it.
      onPointerDown={(e) => e.target === ref.current && ref.current.close()}
      className={`sheet ${instant ? "instant" : ""}`} style={{ "--sheet-width": WIDTHS[width] } as React.CSSProperties}>
      <div className="flex h-7 cursor-grab touch-none items-end justify-center sm:hidden"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { y: e.clientY, t: e.timeStamp }; }}
        onPointerMove={move} onPointerUp={release} onPointerCancel={release}>
        <span aria-hidden className="h-1.5 w-10 rounded-full bg-line" />
      </div>
      <div className="max-h-[85dvh] overflow-y-auto transition-[height] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] sm:max-h-[85vh]" style={{ height: size.h || undefined, transitionDuration: size.glide ? undefined : "0ms" }}>
        <div ref={inner} className="p-6 pt-3 sm:pt-6">{children}</div>
      </div>
    </dialog>
  );
}
