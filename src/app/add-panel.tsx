"use client";
import { useEffect, useState } from "react";
import { EntryForm } from "./transactions/entry-form";
import { Modal } from "./modal";
import { Icon } from "./ui-icon";

/** The + button and slide-in Add panel, on every signed-in page (Colby, Dec 4).
 *  Stays open after Add for the next receipt; closing keeps what you typed. Press `n` to open. */
export function AddPanel(props: React.ComponentProps<typeof EntryForm>) {
  const [open, setOpen] = useState(false);
  const [instant, setInstant] = useState(false); // opened with the `n` key: no animation

  // Opened from the home-screen icon (start_url "/?add=1"): show the panel, then tidy the address.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("add") !== "1") return;
    setOpen(true); // eslint-disable-line react-hooks/set-state-in-effect -- reading the URL once on load
    url.searchParams.delete("add");
    window.history.replaceState(null, "", url);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      const typing = t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
      if (e.key === "n" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault(); // don't type "n" into the form's first field
        setInstant(true);
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      {/* press-inner: the circle shrinks on press but the hit area doesn't, so a press near the edge still counts. */}
      <button type="button" aria-label="Add transaction (n)" onClick={() => { setInstant(false); setOpen(true); }}
        className="fab press-inner fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-6 z-10 size-14">
        <span className="flex size-full items-center justify-center rounded-full bg-ink text-canvas shadow-[0_6px_16px_rgb(0_0_0/0.18)]">
          <Icon d="M10 4v12M4 10h12" size={22} />
        </span>
      </button>
      <Modal open={open} instant={instant} onClose={() => setOpen(false)}>
        <EntryForm {...props} header={(recent) => (
          <div className="mb-4 flex items-center gap-2">
            <h2 className="mr-auto text-lg font-semibold">Add transaction</h2>
            {recent}
            <button type="button" aria-label="Close" onClick={() => setOpen(false)}
              className="-mr-2 flex size-11 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
              <Icon d="M5 5l10 10M15 5L5 15" size={18} />
            </button>
          </div>
        )} />
      </Modal>
    </>
  );
}
