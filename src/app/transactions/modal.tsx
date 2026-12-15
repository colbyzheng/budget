"use client";
import { useEffect, useRef } from "react";

const PLACEMENT = {
  center: "m-auto w-full max-w-2xl rounded-lg",
  // Full screen on a phone, a panel on the right from `sm` up.
  side: "m-0 ml-auto h-dvh max-h-dvh w-full max-w-none sm:max-w-md sm:border-l sm:border-zinc-200 dark:sm:border-zinc-800",
};

/** A pop-up over the page. Escape or a click outside calls onClose.
 *  ⋯ edit renders it only while open, so each open starts fresh (Colby, Dec 4).
 *  The Add panel keeps it mounted and toggles `open`, so a half-typed receipt survives closing. */
export function Modal({ open = true, side, onClose, children }: {
  open?: boolean; side?: boolean; onClose: () => void; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current; // the browser's own modal: focus trap + Escape for free
    if (open && !d?.open) d?.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose}
      // A press that starts on the dialog itself (not the inner box) is on the dimmed backdrop.
      // pointerdown, not click: dragging out of a text box and letting go on the backdrop won't close it.
      onPointerDown={(e) => e.target === ref.current && ref.current.close()}
      className={`${PLACEMENT[side ? "side" : "center"]} bg-white p-0 text-inherit backdrop:bg-black/40 dark:bg-zinc-950`}>
      <div className="p-6">{children}</div>
    </dialog>
  );
}
