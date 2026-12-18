"use client";
import { useEffect, useRef, useState } from "react";

/** A number that glides to each new target instead of jumping (400ms, ease-out), like a bank app's balance.
 *  Reduced motion: jumps straight there. Returns whole cents, so the display never shows fractions. */
export function useTween(target: number, ms = 400) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    if (start === target || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = target;
      setShown(target);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      const v = Math.round(start + (target - start) * (1 - (1 - p) ** 3)); // ease-out cubic
      from.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
}
