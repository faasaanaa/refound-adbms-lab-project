"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { formatDate } from "../lib/items";

type ReviewAction = "approve" | "reject";
type AdminSummary = {
  groups: { _id: { category: string; type: string }; total: number }[];
  claims: {
    _id: string;
    itemId: string;
    title?: string;
    location?: string;
    sapId?: string;
    proof: string;
    createdAt: string;
  }[];
};

export default function ClaimRequests({ onOpenItem, onReviewed }: {
  onOpenItem: (itemId: string) => void;
  onReviewed: () => void;
}) {
  const [data, setData] = useState<AdminSummary | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<{ id: string; action: ReviewAction } | null>(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api<AdminSummary>("/admin/summary", { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(issue => {
      if (!controller.signal.aborted) {
        setError(issue instanceof Error ? issue.message : "Could not load the claim requests.");
      }
    });
    return () => controller.abort();
  }, [refresh]);

  async function review(id: string, action: ReviewAction) {
    if (pending) return;
    setPending({ id, action });
    setError("");
    try {
      const result = await api<{ message: string }>(`/admin/claims/${id}/${action}`, { method: "POST" });
      setData(current => current && {
        ...current,
        claims: current.claims.filter(claim => claim._id !== id),
      });
      toast.success(result.message);
      onReviewed();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not review the claim.");
    } finally {
      setRefresh(value => value + 1);
      setPending(null);
    }
  }

  return (
    <section className="archive-section" aria-labelledby="claim-requests-title">
      <h1 className="editorial section-heading" id="claim-requests-title">Claim Requests</h1>
      <h2 className="mt-6 mb-3 font-semibold">Pending claims</h2>
      {error && <p role="alert" className="mb-4 text-[#f0b49b]">{error}</p>}
      {!data && !error && <p role="status">Loading claim requests…</p>}
      {!data && error && (
        <button className="glass-button" onClick={() => { setError(""); setRefresh(value => value + 1); }}>
          Retry
        </button>
      )}
      {data && (
        <>
          {!data.claims.length && <p className="muted">No claims to review.</p>}
          <div className="review-list">
            {data.claims.map(claim => (
              <article className="portal-stat review-claim" key={claim._id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold break-words">{claim.title || "Found item"}</h3>
                  {claim.title && (
                    <button className="review-item-link" onClick={() => onOpenItem(claim.itemId)}>
                      View report <ArrowUpRight size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <p className="muted text-sm">{[claim.location, claim.sapId && `Student ${claim.sapId}`, formatDate(claim.createdAt)].filter(Boolean).join(" · ")}</p>
                <p className="my-2 whitespace-pre-wrap break-words">{claim.proof}</p>
                <div className="flex flex-wrap gap-2">
                  <button className="ivory-button" disabled={Boolean(pending)} onClick={() => void review(claim._id, "approve")}>
                    {pending?.id === claim._id && pending.action === "approve" ? "Accepting…" : "Accept claim"}
                  </button>
                  <button className="glass-button" disabled={Boolean(pending)} onClick={() => void review(claim._id, "reject")}>
                    {pending?.id === claim._id && pending.action === "reject" ? "Rejecting…" : "Reject claim"}
                  </button>
                </div>
              </article>
            ))}
          </div>
          <details className="mt-8">
            <summary className="font-semibold cursor-pointer">Open reports by category</summary>
            <div className="grid grid-cols-2 gap-2 mt-3">
              {data.groups.map(row => <div className="portal-stat" key={`${row._id.category}-${row._id.type}`}>
                <span>{row._id.category} · {row._id.type}</span>
                <strong>{row.total.toLocaleString()}</strong>
              </div>)}
              {!data.groups.length && <p className="muted">No open reports.</p>}
            </div>
          </details>
        </>
      )}
    </section>
  );
}
