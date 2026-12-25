"use client";
import { useEffect, useRef, useState } from "react";
import { usePhone } from "./phone-shell";

/** Phone: its cards sit side by side and you swipe between them (App Store rows: the next card peeks in at the edge,
 *  dots show where you are), so a stack of cards costs one card of height instead of a long scroll. Each card
 *  carries `swipe-item`. Desktop: not there at all (display: contents), the cards lay out as they always did.
 *  data-no-swipe (phones only): Home's swipe-to-change-month leaves this row alone. */
export function Swipe({ count, label, className = "", children }: { count: number; label: string; className?: string; children: React.ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const phone = usePhone();
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    // The card under the row's middle; the last one counts as soon as the row can't scroll further.
    const read = () => {
      const cards = [...el.querySelectorAll<HTMLElement>(".swipe-item")], box = el.getBoundingClientRect();
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 && el.scrollLeft > 0) return setAt(cards.length - 1);
      const i = cards.findIndex((c) => c.getBoundingClientRect().right > box.left + box.width / 2);
      setAt(Math.max(i, 0));
    };
    read(); // the row is new when count goes from 1 to 2: start the dots from where it is
    el.addEventListener("scroll", read, { passive: true });
    return () => el.removeEventListener("scroll", read);
  }, [count]);
  if (count < 2) return <div className={`sm:contents ${className}`}>{children}</div>;
  return (
    <div className={`min-w-0 sm:contents ${className}`}>
      <div ref={row} role="group" aria-label={label} data-no-swipe={phone || undefined} className="swipe sm:contents">{children}</div>
      <div aria-hidden className="mt-3 flex h-1.5 justify-center gap-1.5 sm:hidden">
        {Array.from({ length: count }, (_, i) => <span key={i} className={`size-1.5 rounded-full transition-colors duration-200 ${i === at ? "bg-ink" : "bg-ink/20"}`} />)}
      </div>
    </div>
  );
}
