"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUp, ArrowUpRight, MessageCircle, RotateCcw, X } from "lucide-react";
import { api } from "../lib/api";
import type { Item, ReportDraft } from "../lib/items";

type AssistantResult = {
  draft: ReportDraft;
  matches: Pick<Item, "_id" | "title" | "location" | "type">[];
  question: string | null;
  choices: string[];
  reply: string;
  action?: "claim" | "inbox";
  mode: "grok" | "local" | "unavailable";
  ready: boolean;
};

type ChatMessage = { role: "assistant" | "user"; text: string };

const welcome: ChatMessage = {
  role: "assistant",
  text: "Hi! Tell me what you lost or found, and I’ll help you search campus reports or put together a post.",
};

const starters = [
  { label: "Report lost", message: "I lost an item." },
  { label: "Report found", message: "I found an item." },
  { label: "How do I claim?", message: "How do I claim an item?" },
];

export default function FloatingAssistant({
  onSearch,
  onReport,
  onItem,
  onMatchCheck,
  onClaim,
  onPublished,
}: {
  onSearch: (query: string) => void;
  onReport: (type: Item["type"], draft?: ReportDraft) => void;
  onItem: (id: string) => void;
  onMatchCheck: () => void;
  onClaim: () => void;
  onPublished: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([welcome]);
  const [result, setResult] = useState<AssistantResult | null>(null);
  const [busy, setBusy] = useState<"reply" | "publish" | null>(null);
  const [error, setError] = useState("");
  const [failedMessage, setFailedMessage] = useState("");
  const composer = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (open) composer.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (open && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [open, messages, busy, error]);

  function close() {
    setOpen(false);
    launcher.current?.focus({ preventScroll: true });
  }

  function startOver() {
    setMessages([welcome]);
    setResult(null);
    setError("");
    setFailedMessage("");
    setMessage("");
    composer.current?.focus();
  }

  async function send(value: string, retry = false) {
    const text = value.trim();
    if (!text || busy) return;
    if (!retry) {
      setMessages(previous => [...previous, { role: "user", text }]);
      setMessage("");
    }
    setBusy("reply");
    setError("");
    setFailedMessage("");
    try {
      const next = await api<AssistantResult>("/assistant", {
        method: "POST",
        body: JSON.stringify({ message: text, draft: result?.draft, question: result?.question }),
      });
      setResult(next);
      setMessages(previous => [...previous, { role: "assistant", text: next.reply }]);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not reach the assistant.");
      setFailedMessage(text);
    } finally {
      setBusy(null);
    }
  }

  async function publish() {
    if (busy || !result?.ready) return;
    setBusy("publish");
    setError("");
    setFailedMessage("");
    try {
      await api("/items", { method: "POST", body: JSON.stringify(result.draft) });
      setResult(null);
      setMessages(previous => [...previous, { role: "assistant", text: "Your report is published. You can find it in My activity." }]);
      onPublished();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not publish this report.");
    } finally {
      setBusy(null);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(message);
  }

  const mode = result?.mode === "grok" ? "Grok assisted"
    : result?.mode === "unavailable" ? "Guided mode · Grok unavailable" : "Guided mode";

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.aside
            id="recovery-assistant"
            className="ai-panel"
            aria-labelledby="recovery-assistant-title"
            onKeyDown={event => { if (event.key === "Escape") close(); }}
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          >
            <header className="assistant-header">
              <span className="assistant-avatar" aria-hidden="true"><MessageCircle size={20} /></span>
              <div className="flex-1 min-w-0">
                <h3 id="recovery-assistant-title" className="font-semibold">Refound Assistant</h3>
                <p className="muted text-xs">{result ? mode : "Campus lost & found"}</p>
              </div>
              {messages.length > 1 && (
                <button type="button" className="icon-button" aria-label="Start a new chat"
                  title="Start a new chat" disabled={Boolean(busy)} onClick={startOver}>
                  <RotateCcw size={17} />
                </button>
              )}
              <button type="button" className="icon-button" onClick={close} aria-label="Close assistant">
                <X size={20} />
              </button>
            </header>

            <div ref={transcript} className="assistant-transcript">
              <div className="assistant-log" role="log" aria-label="Conversation" aria-live="polite">
                {messages.map((entry, index) => (
                  <div key={index} className={`assistant-turn ${entry.role}`}>
                    <span className="sr-only">{entry.role === "user" ? "You: " : "Refound: "}</span>
                    <p>{entry.text}</p>
                  </div>
                ))}
              </div>

              {busy && (
                <p role="status" className="assistant-turn assistant">
                  {busy === "reply" ? "Refound is typing…" : "Publishing your report…"}
                </p>
              )}

              {error && <p role="alert" className="text-sm text-[#f0b49b]">{error}</p>}
              {failedMessage && (
                <button type="button" className="filter-button" onClick={() => void send(failedMessage, true)}>
                  Try sending again
                </button>
              )}

              {messages.length === 1 && (
                <div className="assistant-choices" aria-label="Chat starters">
                  {starters.map(option => (
                    <button type="button" className="filter-button" key={option.label}
                      onClick={() => void send(option.message)}>{option.label}</button>
                  ))}
                  <button type="button" className="filter-button" onClick={() => { close(); onSearch(""); }}>
                    Browse archive
                  </button>
                </div>
              )}

              {!busy && !failedMessage && result && (
                <div className="assistant-results">
                  {result.action === "claim" && (
                    <button type="button" className="glass-button" onClick={() => { close(); onClaim(); }}>
                      Browse claimable items <ArrowUpRight size={15} />
                    </button>
                  )}
                  {result.action === "inbox" && (
                    <button type="button" className="glass-button" onClick={() => { close(); onMatchCheck(); }}>
                      Open notifications <ArrowUpRight size={15} />
                    </button>
                  )}
                  {result.matches.length > 0 && (
                    <div className="assistant-matches">
                      <h4 className="muted text-xs">Possible matches</h4>
                      {result.matches.map(item => (
                        <button type="button" className="portal-list-row" key={item._id}
                          onClick={() => { close(); onItem(item._id); }}>
                          <span>{item.title}<small>{item.location} · {item.type}</small></span>
                          <ArrowUpRight size={16} aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  )}
                  {result.choices.length > 0 && (
                    <div className="assistant-choices" aria-label="Suggested replies">
                      {result.choices.map(choice => (
                        <button type="button" key={choice} className="filter-button"
                          onClick={() => void send(choice)}>{choice}</button>
                      ))}
                    </div>
                  )}
                  {result.ready && result.draft.type && (
                    <section className="assistant-draft" aria-label="Report draft">
                      <h4 className="muted text-xs">Report draft</h4>
                      <p><strong>{result.draft.title}</strong> · {result.draft.type} · {result.draft.category}</p>
                      <p className="muted">{result.draft.location} · {new Date(result.draft.occurredAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</p>
                      {result.draft.description && <p>{result.draft.description}</p>}
                      <div className="flex flex-wrap gap-2">
                        <button type="button" className="ivory-button" onClick={() => void publish()}>Publish report</button>
                        <button type="button" className="glass-button" onClick={() => {
                          if (!result.draft.type) return;
                          close();
                          onReport(result.draft.type, result.draft);
                        }}>Edit draft</button>
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>

            <footer className="assistant-footer">
              <form onSubmit={submit} className="assistant-composer">
                <textarea
                  ref={composer}
                  value={message}
                  onChange={event => setMessage(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      void send(message);
                    }
                  }}
                  placeholder="Tell me what happened…"
                  aria-label="Message Refound"
                  rows={2}
                  maxLength={600}
                />
                <button className="search-submit" type="submit" aria-label="Send message" disabled={Boolean(busy) || !message.trim()}>
                  <ArrowUp size={19} />
                </button>
              </form>
            </footer>
          </motion.aside>
        )}
      </AnimatePresence>

      <motion.button
        ref={launcher}
        type="button"
        whileTap={reducedMotion ? {} : { scale: 0.96 }}
        onClick={() => open ? close() : setOpen(true)}
        className="ai-launcher"
        aria-label={open ? "Close Refound chat" : "Chat with Refound"}
        aria-expanded={open}
        aria-controls={open ? "recovery-assistant" : undefined}
      >
        {open ? <X size={22} /> : <><MessageCircle size={21} /><span>Chat with Refound</span></>}
      </motion.button>
    </>
  );
}
