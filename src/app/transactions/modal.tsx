"use client";
import { useEffect, useRef } from "react";

/** A pop-up over the page. Escape or a click outside closes it, dropping unsaved changes (Colby, Dec 4).
 *  Render it only while open: each open mounts fresh, so nothing carries over. */
export function Modal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []); // the browser's own modal: focus trap + Escape for free
  return (
    <dialog ref={ref} onClose={onClose}
      // The click landed on the dialog itself (not the inner box), i.e. on the dimmed backdrop.
      onClick={(e) => e.target === ref.current && ref.current.close()}
      className="m-auto w-full max-w-2xl rounded-lg bg-white p-0 text-inherit backdrop:bg-black/40 dark:bg-zinc-950">
      <div className="p-6">{children}</div>
    </dialog>
  );
}
