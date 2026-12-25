"use client";
import { useEffect, useState, useTransition } from "react";
import { formatCents } from "@/lib/money";
import { Modal } from "../modal";
import { box } from "../transactions/ui";
import { assignCard, createIngestKey, dismissWaiting, removeCard, revokeIngestKey } from "./actions";

type Props = {
  keyInfo: { hint: string; last: string | null } | null; // `last`: when the newest event arrived, already worded
  cards: { card: string; count: number; cents: number }[]; // card names no account matches yet
  saved: { card: string; accountId: string }[]; // remembered answers: this card name is that account
  accounts: { id: string; name: string }[];
  endpoint: string;
};

const pill = "pressable inline-flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-medium";
const quiet = `${pill} bg-line/40 text-muted hover:bg-line/70 hover:text-ink`;
const solid = `${pill} bg-ink text-canvas disabled:opacity-40`;
const danger = `${pill} bg-[var(--danger)]/10 text-[var(--danger)]`;
const code = "rounded-md bg-line/50 px-1.5 py-0.5 font-mono text-[13px]";

/** A value to paste into the Shortcut, with its own Copy button ("Copied" for a moment after). */
function Copyable({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <div className="flex items-center gap-2 rounded-xl bg-line/30 p-2 pl-3">
      <code className="min-w-0 flex-1 select-all break-all font-mono text-[13px]">{value}</code>
      <button type="button" aria-label={`Copy ${label}`} className={`${quiet} w-[5.5rem] justify-center bg-surface`}
        onClick={() => navigator.clipboard.writeText(value).then(() => setCopied(true)).catch(() => {})}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

/** Settings → Auto-add (M12). The key the iPhone signs in with (shown once, then only its last 4), the card names
 *  waiting for an account, and the steps to build the Shortcut. */
export function AutoAdd({ keyInfo, cards, saved, accounts, endpoint }: Props) {
  const [fresh, setFresh] = useState<string | null>(null); // the key just made: this is the only time it exists in full
  const [sure, setSure] = useState(false); // Revoke asks once more, in place
  const [asking, setAsking] = useState<string | null>(null); // the Dismiss or Remove that is asking once more
  const [guide, setGuide] = useState(false);
  const [guideIn, setGuideIn] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);
  useEffect(() => {
    if (!asking) return;
    const t = setTimeout(() => setAsking(null), 4000);
    return () => clearTimeout(t);
  }, [asking]);

  const create = () => startTransition(async () => setFresh((await createIngestKey()).key));
  const revoke = () => {
    if (!sure) return setSure(true);
    setSure(false);
    setFresh(null);
    startTransition(async () => void (await revokeIngestKey()));
  };
  const assign = (card: string, accountId: string) => startTransition(async () => {
    const r = await assignCard(card, accountId);
    setNote({ ok: r.ok, text: r.message ?? "" });
  });
  /** Second tap within 4 s runs it; the first only asks. */
  const twice = (what: string, run: () => Promise<{ ok: boolean; message?: string }>, done?: string) => {
    if (asking !== what) return setAsking(what);
    setAsking(null);
    startTransition(async () => {
      const r = await run();
      setNote({ ok: r.ok, text: r.ok ? done ?? r.message ?? "" : r.message ?? "Couldn't do that. Try again." });
    });
  };
  const remap = (card: string, accountId: string) => startTransition(async () => {
    const r = await assignCard(card, accountId);
    setNote({ ok: r.ok, text: r.ok ? "Saved." : r.message ?? "" });
  });
  const header = `Bearer ${fresh ?? `bk_…${keyInfo?.hint ?? ""}`}`;

  return (
    <section aria-labelledby="auto-add" className="rounded-2xl bg-surface p-1 shadow-[inset_0_0_0_1px_var(--line)] md:col-span-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
        <div className="min-w-0 flex-1 basis-48">
          <h2 id="auto-add" className="text-sm font-medium">Auto-add Apple Pay purchases</h2>
          {keyInfo && <p className="swap-in text-xs text-muted">Key ••••{keyInfo.hint} · {keyInfo.last ? `Last purchase ${keyInfo.last}` : "No purchases yet"}</p>}
        </div>
        <button type="button" className={quiet} onClick={() => { setGuide(true); setGuideIn(true); }}>iPhone setup</button>
        {keyInfo
          ? <button type="button" disabled={pending} onClick={revoke} className={sure ? danger : quiet}>{sure ? "Revoke key?" : "Revoke"}</button>
          : <button type="button" disabled={pending} onClick={create} className={solid}>Create key</button>}
      </div>

      {fresh && (
        <div className="swap-in px-4 pb-4">
          <p className="mb-2 text-[13px] font-medium text-muted">Copy it now. It won&apos;t be shown again.</p>
          <Copyable value={fresh} label="key" />
        </div>
      )}

      {cards.length > 0 && (
        <div className="swap-in px-4 pb-3">
          <h3 className="mb-1 flex items-center gap-2 text-[13px] font-medium text-muted">
            Which account is this card?
            {note && <span role="status" className={note.ok ? "text-back" : "text-[var(--danger)]"}>{note.text}</span>}
          </h3>
          <ul className="divide-y divide-line">
            {cards.map((c) => <CardRow key={c.card.toLowerCase()} c={c} accounts={accounts} disabled={pending} onAssign={assign}
              asking={asking === `dismiss:${c.card}`} onDismiss={() => twice(`dismiss:${c.card}`, () => dismissWaiting(c.card))} />)}
          </ul>
        </div>
      )}
      {saved.length > 0 && (
        <div className="swap-in px-4 pb-3">
          <h3 className="mb-1 text-[13px] font-medium text-muted">Remembered cards</h3>
          <ul className="divide-y divide-line">
            {saved.map((m) => (
              <li key={m.card} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm">
                <p className="min-w-0 flex-1 basis-40 truncate font-medium">{m.card}</p>
                <select aria-label={`Account for ${m.card}`} value={accounts.some((a) => a.id === m.accountId) ? m.accountId : ""} disabled={pending}
                  onChange={(e) => remap(m.card, e.target.value)} className={`${box} w-48 max-sm:flex-1 pointer-coarse:h-11`}>
                  <option value="" disabled hidden>Account</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                <button type="button" disabled={pending} onClick={() => twice(`remove:${m.card}`, () => removeCard(m.card))}
                  className={`${asking === `remove:${m.card}` ? danger : quiet} pointer-coarse:h-11`}>{asking === `remove:${m.card}` ? "Remove?" : "Remove"}</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {cards.length === 0 && note?.ok && <p role="status" className="swap-in px-4 pb-3 text-sm text-back">{note.text}</p>}

      {guide && (
        <Modal open={guideIn} width="wide" onClose={() => { setGuideIn(false); setGuide(false); }}>
          <h2 className="mb-4 text-lg font-semibold">Set up on iPhone</h2>
          <ol className="list-decimal space-y-3 pl-5 text-sm marker:font-semibold marker:text-muted">
            <li>Open <b>Shortcuts</b> → <b>Automation</b> → <b>+</b> → <b>Transaction</b>.</li>
            <li>Tick the cards to track, leave Category and Merchant on any, choose <b>Run Immediately</b>, then <b>Next</b> → <b>New Blank Automation</b>.</li>
            <li>Add the action <b>Get Contents of URL</b> with this URL:
              <div className="mt-2"><Copyable value={endpoint} label="URL" /></div>
            </li>
            <li>Tap <b>›</b> on the action. Method: <b>POST</b>. Headers: add <span className={code}>Authorization</span> with this value{!fresh && " (your key in place of the dots)"}:
              <div className="mt-2"><Copyable value={header} label="header" /></div>
            </li>
            <li>Request Body: <b>JSON</b>. Add three <b>Text</b> fields, each set from <b>Shortcut Input</b>:
              <dl className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5">
                {[["amount", "Amount"], ["merchant", "Merchant"], ["card", "Card or Pass"]].map(([k, v]) => (
                  <div key={k} className="contents"><dt><span className={code}>{k}</span></dt><dd>Shortcut Input → {v}</dd></div>
                ))}
              </dl>
            </li>
            <li>Tap <b>Done</b>. Your next tap lands in Transactions.</li>
          </ol>
          <div className="mt-6 flex justify-end">
            <button type="button" className={solid} onClick={() => setGuideIn(false)}>Done</button>
          </div>
        </Modal>
      )}
    </section>
  );
}

/** One unmatched card: what's waiting on it, an account to pick and Add (remembered for next time), or Dismiss (asks once more). */
function CardRow({ c, accounts, disabled, onAssign, asking, onDismiss }: {
  c: Props["cards"][number]; accounts: Props["accounts"]; disabled: boolean; onAssign: (card: string, accountId: string) => void;
  asking: boolean; onDismiss: () => void;
}) {
  const [accountId, setAccountId] = useState("");
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm">
      <div className="min-w-0 flex-1 basis-40">
        <p className="truncate font-medium">{c.card}</p>
        <p className="truncate text-xs text-muted">{c.count} waiting · <span className="amount">{formatCents(Math.abs(c.cents))}</span></p>
      </div>
      <select aria-label={`Account for ${c.card}`} value={accountId} onChange={(e) => setAccountId(e.target.value)} className={`${box} w-48 max-sm:flex-1 pointer-coarse:h-11`}>
        <option value="" disabled hidden>Account</option>
        {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <button type="button" disabled={disabled || !accountId} onClick={() => onAssign(c.card, accountId)} className={`${solid} pointer-coarse:h-11`}>Add</button>
      <button type="button" disabled={disabled} onClick={onDismiss} className={`${asking ? danger : quiet} pointer-coarse:h-11`}>{asking ? `Delete ${c.count}?` : "Dismiss"}</button>
    </li>
  );
}
