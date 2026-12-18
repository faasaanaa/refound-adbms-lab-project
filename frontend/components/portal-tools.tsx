"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, X } from "lucide-react";
import { api } from "../lib/api";
import { formatDate } from "../lib/items";

type Notification = { _id: string; itemId?: string; message: string; read: boolean; createdAt: string };
export type Inbox = { notifications: Notification[]; unread: number };

export function Notifications({ inbox, onSelect }: { inbox: Inbox | null; onSelect: (item: Notification) => void }) {
  if (!inbox) return <p className="muted">Notifications are unavailable. Open the inbox again to retry.</p>;
  if (!inbox.notifications.length) return <p className="muted">New matches and claim updates will appear here.</p>;
  return <div className="space-y-2">{inbox.notifications.map(item =>
    <button key={item._id} className="portal-list-row" onClick={() => onSelect(item)}>
      <span className="min-w-0 break-words">{item.read ? "" : "New · "}{item.message}<small>{formatDate(item.createdAt)}</small></span>
      <ArrowRight size={16} />
    </button>
  )}</div>;
}

export function PortalDialog({ title, children, onClose }: {
  title: string; children: React.ReactNode; onClose: () => void;
}) {
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [onClose]);
  return <div className="modal-backdrop" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="portal-modal" aria-label={title} role="dialog" aria-modal="true">
      <div className="flex justify-between gap-3 items-center mb-5">
        <h2 className="editorial text-4xl">{title}</h2>
        <button className="icon-button" aria-label="Close" onClick={onClose}><X size={21} /></button>
      </div>
      {children}
    </section>
  </div>;
}

export function ClaimForm({ id, onSubmitted }: { id: string; onSubmitted: () => void }) {
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const proof = inputRef.current?.value.trim() || "";
    setError("");
    if (busy) return;
    if (proof.length < 5) {
      setError("Enter at least 5 characters of identifying detail.");
      return;
    }
    setBusy(true);
    try {
      const result = await api<{ message: string }>(`/items/${id}/claims`, { method: "POST", body: JSON.stringify({ proof }) });
      setConfirmation(result.message);
      onSubmitted();
    } catch (issue) { setError(issue instanceof Error ? issue.message : "Could not submit claim."); }
    finally { setBusy(false); }
  }

  if (confirmation) return <p className="mt-5" role="status">{confirmation}</p>;
  return <form className="mt-5 border-t border-white/10 pt-5" onSubmit={submit}>
    <label className="portal-label" htmlFor="claim-proof">What detail shows this item is yours?</label>
    <textarea ref={inputRef} id="claim-proof" name="proof" className="portal-input" rows={3}
      placeholder="Describe a mark, accessory, or other detail only you would know."
      required minLength={5} maxLength={2000} disabled={busy} />
    {error && <p role="alert" className="mt-2 text-[#f0b49b]">{error}</p>}
    <button type="submit" className="ivory-button mt-3" disabled={busy}>{busy ? "Sending…" : "Submit claim"}</button>
  </form>;
}
