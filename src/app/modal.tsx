"use client";
import { useEffect, useRef, useState } from "react";

/** A pop-up over the page, styled by `dialog.sheet` in globals.css (Dec 15, from the motion research):
 *  - phone: an iOS-style sheet that springs up from the bottom while the page shrinks behind it;
 *    drag the handle down to dismiss (Vaul's feel);
 *  - desktop: a centred panel that pops in from 96% with a fade (Linear/Raycast).
 *  Escape, the backdrop, or a flick closes it. `instant` skips the opening animation (keyboard opens shouldn't animate).
 *  Closing plays an exit (the reverse motion, quicker) and only then calls `onClose`, so a parent that unmounts the
 *  modal in onClose still gets the animation: set `open` to false to close it, then unmount in onClose.
 *  The Add panel keeps it mounted and toggles `open`, so a half-typed receipt survives closing. */
const WIDTHS = { narrow: "22rem", normal: "32rem", wide: "48rem" };
const EXIT_MS = 220; // matches dialog.sheet.closing in globals.css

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
  // Exit: `.closing` moves the still-open dialog to its closed look (CSS), then the real close() runs.
  // Reduced motion skips straight to close(), as the CSS has no exit for it.
  const leave = useRef<ReturnType<typeof setTimeout>>(undefined);
  const requestClose = () => {
    const d = ref.current;
    if (!d?.open || leave.current) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return d.close();
    d.classList.add("closing");
    leave.current = setTimeout(() => { leave.current = undefined; d.classList.remove("closing"); d.close(); }, EXIT_MS);
  };
  useEffect(() => {
    const d = ref.current; // the browser's own modal: focus trap for free
    if (open && leave.current) { clearTimeout(leave.current); leave.current = undefined; d?.classList.remove("closing"); } // reopened mid-exit
    if (open && !d?.open) d?.showModal();
    if (!open) requestClose();
  }, [open]); // requestClose only reads refs
  useEffect(() => () => clearTimeout(leave.current), []);

  // Phone keyboard: iOS lays the page out as if the keyboard weren't there, so a bottom sheet ends up under it.
  // Track the visible area (visualViewport) and hand the sheet two variables: --kb lifts it above the keyboard,
  // --vvh caps its height to what's still visible (CSS in globals.css). No keyboard: both are no-ops.
  useEffect(() => {
    const vv = window.visualViewport, d = ref.current;
    if (!vv || !d) return;
    const fit = () => {
      d.style.setProperty("--kb", `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`);
      d.style.setProperty("--vvh", `${vv.height}px`);
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
  }, []);
  // A field that gets focus scrolls into the sheet's visible part once the keyboard has finished sliding up.
  const reveal = (e: React.FocusEvent) => {
    const el = e.target as HTMLElement;
    if (el.matches("input, textarea, select")) setTimeout(() => el.scrollIntoView({ block: "nearest" }), 300);
  };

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
    if (dy > 120 || speed > 0.5) requestClose();
  };

  return (
    <dialog ref={ref} onClose={onClose}
      // Escape: play the exit instead of the browser's instant close.
      onCancel={(e) => { e.preventDefault(); requestClose(); }}
      // A press that starts on the dialog itself (not the inner box) is on the dimmed backdrop.
      // pointerdown, not click: dragging out of a text box and letting go on the backdrop won't close it.
      onPointerDown={(e) => e.target === ref.current && requestClose()}
      onFocus={reveal}
      className={`sheet ${instant ? "instant" : ""}`} style={{ "--sheet-width": WIDTHS[width] } as React.CSSProperties}>
      <div className="flex h-7 cursor-grab touch-none items-end justify-center sm:hidden"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { y: e.clientY, t: e.timeStamp }; }}
        onPointerMove={move} onPointerUp={release} onPointerCancel={release}>
        <span aria-hidden className="h-1.5 w-10 rounded-full bg-line" />
      </div>
      <div className="sheet-scroll overflow-y-auto transition-[height] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] " style={{ height: size.h || undefined, transitionDuration: size.glide ? undefined : "0ms" }}>
        <div ref={inner} className="p-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pt-6 sm:pb-6">{children}</div>
      </div>
    </dialog>
  );
}
