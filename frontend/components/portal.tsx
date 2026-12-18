
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  ScanSearch,
  ArrowRight,
  Search,
  PackageCheck,
  LogOut,
  MapPin,
  ChevronLeft,
  ChevronRight,
  X,
  Bell,
  Tag,
} from "lucide-react";

import { toast } from "sonner";
import { api } from "../lib/api";
import { type Item, type ItemResponse, type ReportDraft, claimRestriction, formatDate } from "../lib/items";
import type { User } from "./auth-form";

import ItemCard from "./item-card";
import ReportForm from "./report-form";
import FloatingAssistant from "./floating-assistant";
import ClaimRequests from "./claim-requests";
import { ClaimForm, Notifications, PortalDialog, type Inbox } from "./portal-tools";

const filters = [
  "All items",
  "Lost",
  "Found",
  "Claimable",
  "Electronics",
  "Accessories",
  "Documents",
  "Bags",
  "Other",
];

export default function Portal({
  user,
  onLogout,
  claimRequests,
}: {
  user: User;
  onLogout: () => void;
  claimRequests: boolean;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("All items");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [mine, setMine] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [failed, setFailed] = useState(false);
  const [report, setReport] = useState<"lost" | "found" | null>(null);
  const [selected, setSelected] = useState<Item | null>(null);
  const [claimItem, setClaimItem] = useState<Item | null>(null);
  const [submittedClaims, setSubmittedClaims] = useState<Set<string>>(() => new Set());
  const [draft, setDraft] = useState<ReportDraft>();
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [home, setHome] = useState(true);

  const reducedMotion = useReducedMotion();
  const selectedRestriction = selected && claimRestriction(selected, user._id);

  useEffect(() => {
    const controller = new AbortController();
    const load = () => api<Inbox>("/notifications", { signal: controller.signal }).then(setInbox).catch(() => {});
    void load();
    const interval = window.setInterval(load, 15000);
    return () => { controller.abort(); window.clearInterval(interval); };
  }, [refresh]);

  useEffect(() => {
    if (claimRequests) return;
    const controller = new AbortController();

    async function loadItems() {
      setLoading(true);
      setFailed(false);

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "9",
          q: query,
          mine: String(mine),
        });

        if (filter === "Lost" || filter === "Found") {
          params.set("type", filter.toLowerCase());
        } else if (filter === "Claimable") {
          params.set("claimable", "true");
        } else if (filter !== "All items") {
          params.set("category", filter);
        }

        const result = await api<ItemResponse>(
          `/items?${params.toString()}`,
          { signal: controller.signal }
        );

        if (!controller.signal.aborted) {
          setItems(result.items);
          setPages(result.pages);
          setTotal(result.total);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setFailed(true);
          toast.error(
            error instanceof Error
              ? error.message
              : "Unable to load items"
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadItems();

    return () => controller.abort();
  }, [claimRequests, filter, query, page, mine, refresh]);

  function scrollToArchive() {
    document.getElementById("archive")?.scrollIntoView({
      behavior: reducedMotion ? "instant" : "smooth",
      block: "start",
    });
  }

  function performSearch(value: string) {
    setHome(false);
    setSearch(value);
    setQuery(value);
    setMine(false);
    setFilter("All items");
    setPage(1);
    scrollToArchive();
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    performSearch(search);
  }

  function showClaimable() {
    performSearch("");
    setFilter("Claimable");
  }

  function showActivity() {
    setHome(false);
    setMine(true);
    setPage(1);
    setFilter("All items");
    setQuery("");
    setSearch("");
    scrollToArchive();
  }

  function openReport(type: "lost" | "found", details?: ReportDraft) {
    setDraft(details);
    setReport(type);
  }

  async function openItem(id: string) {
    try {
      const result = await api<{ item: Item }>(`/items/${id}`);
      setSelected(result.item);
    } catch (issue) { toast.error(issue instanceof Error ? issue.message : "Could not load report."); }
  }

  function goHome() {
    setHome(true);
    setMine(false);
    setSearch("");
    setQuery("");
    setFilter("All items");
    setPage(1);
    window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" });
  }

  function openInbox() {
    setInboxOpen(true);
    api<Inbox>("/notifications").then(setInbox).catch(() => setInbox(null));
  }

  function published() {
    setReport(null);
    setMine(false);
    setPage(1);
    setFilter("All items");
    setQuery("");
    setSearch("");
    setRefresh((value) => value + 1);
    scrollToArchive();
  }

  return (
    <main className="portal">
      <nav className={`portal-nav${claimRequests ? " review-nav" : ""}`}>
        {claimRequests ? (
          <Link href="/" className="portal-logo">
            <ScanSearch size={27} strokeWidth={1.4} />
            refound.
          </Link>
        ) : (
          <button className="portal-logo" onClick={goHome}>
            <ScanSearch size={27} strokeWidth={1.4} />
            refound.
          </button>
        )}

        <div className="nav-links">
          {claimRequests ? <Link href="/">Home</Link> : (
            <>
              <button className={home ? "active" : ""} onClick={goHome}>Home</button>
              <button className={!home && !mine ? "active" : ""} onClick={() => performSearch("")}>Discover</button>
              <button className={mine ? "active" : ""} onClick={showActivity}>My activity</button>
            </>
          )}
          {user.role === "admin" && (
            <Link href="/claim-requests" className={claimRequests ? "active" : undefined}
              aria-current={claimRequests ? "page" : undefined}>
              Claim Requests
            </Link>
          )}
        </div>

        <div className="user-tools">
          <button className="icon-button relative" onClick={openInbox} aria-label={`Notifications (${inbox?.unread || 0} unread)`}>
            <Bell size={20} />
            {Boolean(inbox?.unread) && <span className="notification-dot" aria-hidden="true" />}
          </button>
          <div
            title={user.profile?.name}
            className="user-avatar hidden sm:grid"
          >
            {user.profile?.name
              .split(" ")
              .slice(0, 2)
              .map((word) => word[0])
              .join("")}
          </div>

          <button className="icon-button" onClick={onLogout} title="Sign out" aria-label="Sign out">
            <LogOut size={19} />
          </button>
        </div>
      </nav>

      {claimRequests ? (
        user.role === "admin" ? (
          <ClaimRequests onOpenItem={openItem} onReviewed={() => setRefresh(value => value + 1)} />
        ) : (
          <section className="archive-section">
            <h1 className="editorial section-heading">Admin access required</h1>
            <Link href="/" className="glass-button mt-4">Return to the campus archive</Link>
          </section>
        )
      ) : <>
      <section className="hero-section">
        <div className="hero-photo" />
        <div className="hero-overlay" />

        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.9 }}
          className="hero-content"
        >
          <p className="hero-label">
            UOL lost & found network
          </p>

          <h1 className="editorial cinematic-heading">
            Lost isn’t the end
            <br />
            of the story.
          </h1>

          <p className="hero-description">
            A smarter, faster way for students to recover the things that matter on campus.
          </p>

          <div className="action-row">
            <button className="ivory-button" onClick={() => openReport("lost")}>
              <Tag size={19} />
              Report Lost
            </button>

            <button className="glass-button" onClick={() => openReport("found")}>
              <PackageCheck size={19} />
              Report Found
            </button>

            <button className="glass-button" onClick={showClaimable}>
              <ScanSearch size={19} />
              Claim an Item
            </button>
          </div>

          <form className="search-bar" onSubmit={submitSearch}>
            <Search size={22} strokeWidth={1.5} />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Describe what you've lost..."
              aria-label="Search campus items"
            />

            <button type="submit" className="search-submit" aria-label="Search the archive">
              <ArrowRight size={20} />
            </button>
          </form>
        </motion.div>
      </section>

      <section
        className="archive-section scroll-mt-24"
        id="archive"
      >
        <p className="hero-label mb-4">
          {mine ? "Your campus activity" : "The campus archive"}
        </p>

        <div className="flex justify-between items-end gap-4">
          <h2 className="editorial section-heading">
            {mine ? "Your reports." : filter === "Claimable" ? "Claim an item" : "Recent discoveries."}
          </h2>

          <p className="text-sm text-[#a49f96]">
            {total.toLocaleString()} items
          </p>
        </div>

        <div className="filter-row">
          {filters.filter(value => !mine || value !== "Claimable").map((value) => (
            <button
              key={value}
              className={`filter-button ${filter === value ? "active" : ""}`}
              aria-pressed={filter === value}
              onClick={() => {
                setFilter(value);
                setPage(1);
              }}
            >
              {value}
            </button>
          ))}
        </div>

        {query && (
          <div className="flex gap-3 items-center mb-6 text-sm">
            Results for &quot;{query}&quot;
            <button onClick={() => performSearch("")}>
              <X size={16} />
            </button>
          </div>
        )}

        {loading ? (
          <div className="item-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-[340px] rounded-xl bg-white/5 animate-pulse motion-reduce:animate-none" />
            ))}
          </div>
        ) : failed ? (
          <button className="glass-button" onClick={() => setRefresh((n) => n + 1)}>
            Could not load items. Retry
          </button>
        ) : items.length === 0 && filter === "Claimable" ? (
          <div className="text-center py-16 border border-dashed border-white/15 rounded-xl">
            <h3 className="editorial text-3xl mb-3">No items available to claim</h3>
            <p className="muted">You can claim open found reports posted by other students. Demo records are excluded.</p>
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-24 border border-dashed border-white/15 rounded-xl">
            <ScanSearch size={45} strokeWidth={1} className="mx-auto mb-5 text-[#a49f96]" />
            <h3 className="editorial text-3xl mb-3">
              No discoveries yet.
            </h3>
            <p className="muted mb-6">
              Try another search or publish a new report.
            </p>
            <button className="ivory-button" onClick={() => openReport("found")}>
              Publish a report
              <ArrowRight size={16} />
            </button>
          </div>
        ) : (
          <div className="item-grid">
            {items.map((item) => (
              <ItemCard
                key={item._id}
                item={item}
                onDetails={() => setSelected(item)}
                onClaim={claimRestriction(item, user._id) ? undefined : () => setClaimItem(item)}
                claimSubmitted={submittedClaims.has(item._id)}
              />
            ))}
          </div>
        )}

        {pages > 1 && !loading && !failed && (
          <div className="flex justify-center items-center gap-6 mt-12">
            <button
              className="glass-button"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft size={18} />
            </button>

            <span className="text-sm text-[#a49f96]">
              {page} / {pages}
            </span>

            <button
              className="glass-button"
              disabled={page >= pages}
              onClick={() => setPage(page + 1)}
              aria-label="Next page"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </section>

      <FloatingAssistant
        onSearch={performSearch}
        onReport={openReport}
        onItem={openItem}
        onMatchCheck={openInbox}
        onClaim={showClaimable}
        onPublished={published}
      />

      {report && (
        <ReportForm
          type={report}
          draft={draft}
          onClose={() => setReport(null)}
          onPublished={published}
        />
      )}
      </>}

      {selected && !claimItem && (
        <div className="modal-backdrop">
          <section className="portal-modal" role="dialog" aria-modal="true" aria-label="Item details">
            <div className="flex justify-between mb-5">
              <span className={`item-tag ${selected.type}`}>
                {selected.type.toUpperCase()}
              </span>

              <button onClick={() => setSelected(null)} aria-label="Close item">
                <X size={22} />
              </button>
            </div>

            {selected.imageUrl && (
              <Image
                src={selected.imageUrl}
                alt={selected.title}
                width={900}
                height={600}
                unoptimized
                className="w-full max-h-72 object-cover rounded-xl mb-6"
              />
            )}

            <h2 className="editorial text-4xl mb-4">
              {selected.title}
            </h2>

            <p className="flex gap-2 items-center text-[#a49f96] text-sm">
              <MapPin size={16} />
              {selected.location}
            </p>

            {selected.type === "found" && (
              <div className="mt-4">
                {selectedRestriction || submittedClaims.has(selected._id) ? (
                  <p className="muted text-sm">{selectedRestriction || "Claim submitted"}</p>
                ) : (
                  <button className="ivory-button" onClick={() => setClaimItem(selected)}>Claim this item</button>
                )}
              </div>
            )}

            <p className="my-5 leading-relaxed text-[#d5cec3]">
              {selected.description || "No additional description provided."}
            </p>

            <div className="grid grid-cols-2 gap-5 border-t border-white/10 pt-5 text-sm">
              <div>
                <p className="muted">Category</p>
                {selected.category}
              </div>
              <div>
                <p className="muted">Date {selected.type}</p>
                {formatDate(selected.occurredAt)}
              </div>
              <div>
                <p className="muted">Colour</p>
                {selected.color || "Not provided"}
              </div>
              <div>
                <p className="muted">Brand</p>
                {selected.brand || "Not provided"}
              </div>
            </div>
          </section>
        </div>
      )}
      {claimItem && (
        <PortalDialog title="Claim this item" onClose={() => setClaimItem(null)}>
          <p className="font-medium break-words">{claimItem.title}</p>
          <p className="muted text-sm mt-1">{claimItem.location}</p>
          <ClaimForm
            key={claimItem._id}
            id={claimItem._id}
            onSubmitted={() => setSubmittedClaims(previous => new Set(previous).add(claimItem._id))}
          />
        </PortalDialog>
      )}
      {inboxOpen && <PortalDialog title="Notifications" onClose={() => setInboxOpen(false)}>
        <Notifications inbox={inbox} onSelect={async notification => {
          try {
            await api(`/notifications/${notification._id}`, { method: "PATCH" });
            setRefresh(value => value + 1);
            setInboxOpen(false);
            if (notification.itemId) await openItem(notification.itemId);
          } catch (issue) { toast.error(issue instanceof Error ? issue.message : "Could not open notification."); }
        }} />
      </PortalDialog>}
    </main>
  );
}
