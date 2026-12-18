"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useTransition, type ComponentProps } from "react";

// `replace`: swap the history entry instead of adding one (search as you type).
type Go = (href: string, now?: () => void, replace?: boolean) => void;
const Ctx = createContext<{ pending: boolean; go: Go } | null>(null);

/** Home's month and account switches (Colby, Dec 17-18: "make the transition between accounts smoother").
 *  The new view loads inside a transition, so the old one stays on screen (dimmed by .switch-dim) instead of snapping,
 *  then numbers tween and bars glide to their new values. */
export function Switcher({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  // `now` runs inside the transition, so an optimistic highlight (the tapped chip, the new month name) shows at once.
  const go: Go = (href, now, replace) => start(() => { now?.(); router[replace ? "replace" : "push"](href, { scroll: false }); });
  return <Ctx value={{ pending, go }}><div data-pending={pending || undefined}>{children}</div></Ctx>;
}

/** The switch in use; outside a Switcher (category page) it's the same push without the shared dim. */
export function useSwitch(): Go {
  const router = useRouter();
  const ctx = useContext(Ctx);
  const [, start] = useTransition();
  return ctx?.go ?? ((href, now, replace) => start(() => { now?.(); router[replace ? "replace" : "push"](href, { scroll: false }); }));
}

/** A Link that switches in place. Cmd/Ctrl/middle clicks still open a new tab as usual. */
export function SwitchLink({ href, onSwitch, ...rest }: ComponentProps<typeof Link> & { href: string; onSwitch?: () => void }) {
  const go = useSwitch();
  return (
    <Link href={href} scroll={false} {...rest} onClick={(e) => {
      rest.onClick?.(e);
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      go(href, onSwitch);
    }} />
  );
}
