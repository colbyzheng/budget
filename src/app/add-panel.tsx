"use client";
import { useEffect, useState } from "react";
import { EntryForm } from "./transactions/entry-form";
import { Modal } from "./transactions/modal";

/** The + button and slide-in Add panel, on every signed-in page (Colby, Dec 4).
 *  Stays open after Add for the next receipt; closing keeps what you typed. Press `n` to open. */
export function AddPanel(props: React.ComponentProps<typeof EntryForm>) {
  const [open, setOpen] = useState(false);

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
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button type="button" aria-label="Add transaction (n)" onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-10 size-14 rounded-full bg-zinc-900 text-3xl text-white shadow-lg dark:bg-white dark:text-black">
        +
      </button>
      <Modal side open={open} onClose={() => setOpen(false)}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Add transaction</h2>
          <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="text-zinc-500">✕</button>
        </div>
        <EntryForm {...props} />
      </Modal>
    </>
  );
}
