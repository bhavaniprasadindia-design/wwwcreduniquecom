/**
 * CredUnique Advisor — floating AI chat widget.
 *
 * A launcher button (bottom-left, to avoid the bottom-right WhatsApp / contact
 * bar) opens a chat panel where visitors ask about services and loan guidance.
 * Replies stream from /api/chat and the conversation persists per session, so
 * it continues across reloads and route changes. Rendered globally on both the
 * public site and inside Studio.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { MessageSquareText, X, Send, Loader2, RotateCcw } from "lucide-react";
import { getChatSessionId, resetChatSession, type ChatMessage } from "@/lib/chat/session";
import { generateEventId, trackLead } from "@/lib/meta-pixel";
import { trackGenerateLead, trackAdsConversion } from "@/lib/ga4";
import { cn } from "@/lib/utils";

interface AdvisorChatProps {
  surface?: "public" | "studio";
  /** Optional signed-in user id (Studio) — stamped on stored messages. */
  userId?: string | null;
}

const SUGGESTIONS = [
  "What services do you offer?",
  "Help me understand business loan eligibility",
  "How does the advisory process work?",
];

// Hidden machine-readable lead block Meera appends once she has all four
// fields, e.g. <<LEAD>>{"name":"..","phone":"..","email":"..","requirement":".."}<<END>>
const LEAD_BLOCK_RE = /<<LEAD>>\s*([\s\S]*?)\s*<<END>>/;
const LEAD_SAVED_KEY = "cu_advisor_lead_saved";
const TEASER_SEEN_KEY = "cu_advisor_teaser_seen";

interface ParsedLead {
  name: string;
  phone: string;
  email: string;
  requirement: string;
}

/** Strip the hidden lead block (complete or still streaming) from displayed text. */
function stripLeadBlock(text: string): string {
  return text
    .replace(LEAD_BLOCK_RE, "")
    .replace(/<<LEAD>>[\s\S]*$/, "")
    .trimEnd();
}

/** Parse a complete lead block into fields, or null if absent/invalid. */
function parseLeadBlock(text: string): ParsedLead | null {
  const match = text.match(LEAD_BLOCK_RE);
  if (!match) return null;
  try {
    const obj = JSON.parse(match[1]) as Partial<ParsedLead>;
    if (obj && obj.name && obj.phone && obj.email) {
      return {
        name: String(obj.name),
        phone: String(obj.phone),
        email: String(obj.email),
        requirement: obj.requirement ? String(obj.requirement) : "",
      };
    }
  } catch {
    /* ignore malformed block */
  }
  return null;
}

export function AdvisorChat({ surface = "public", userId = null }: AdvisorChatProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [loadedHistory, setLoadedHistory] = useState(false);
  const [showTeaser, setShowTeaser] = useState(false);

  const sessionRef = useRef<string>("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const leadSavedRef = useRef(false);

  // Ensure a session id exists once mounted (client only), and restore the
  // once-per-session lead guard so we never re-save on a returning visit.
  useEffect(() => {
    const session = getChatSessionId();
    sessionRef.current = session;
    try {
      if (window.localStorage.getItem(LEAD_SAVED_KEY) === session) {
        leadSavedRef.current = true;
      }
    } catch {
      /* ignore */
    }
  }, []);

  // Proactive teaser bubble ~6s after load — public site only, never auto-opens
  // the panel, shown once per browser.
  useEffect(() => {
    if (surface !== "public" || open) return;
    let seen = false;
    try {
      seen = window.localStorage.getItem(TEASER_SEEN_KEY) === "1";
    } catch {
      /* ignore */
    }
    if (seen) return;
    const t = setTimeout(() => setShowTeaser(true), 6000);
    return () => clearTimeout(t);
  }, [surface, open]);

  const dismissTeaser = useCallback(() => {
    setShowTeaser(false);
    try {
      window.localStorage.setItem(TEASER_SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
  }, []);

  const saveLeadFromReply = useCallback(async (reply: string) => {
    const lead = parseLeadBlock(reply);
    if (!lead || leadSavedRef.current) return;
    const session = sessionRef.current || getChatSessionId();
    // Optimistically claim the guard so concurrent replies can't double-save.
    leadSavedRef.current = true;
    const eventId = generateEventId();
    try {
      const res = await fetch("/api/chat/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...lead, meta_event_id: eventId }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      if (data?.ok) {
        try {
          window.localStorage.setItem(LEAD_SAVED_KEY, session);
        } catch {
          /* ignore */
        }
        trackLead(eventId, { content_name: "chat_advisor_lead" });
        trackGenerateLead({ method: "chat_advisor" });
        trackAdsConversion("lead", { method: "chat_advisor" });
      } else {
        // Validation failed silently server-side — allow a later valid capture.
        leadSavedRef.current = false;
      }
    } catch {
      leadSavedRef.current = false;
    }
  }, []);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, []);

  // Load saved history the first time the panel opens.
  useEffect(() => {
    if (!open || loadedHistory) return;
    setLoadedHistory(true);
    const session = sessionRef.current || getChatSessionId();
    (async () => {
      try {
        const res = await fetch(`/api/chat?session=${encodeURIComponent(session)}`);
        if (res.ok) {
          const data = (await res.json()) as { messages?: ChatMessage[] };
          if (Array.isArray(data.messages) && data.messages.length) {
            setMessages(data.messages);
            scrollToBottom();
          }
        }
      } catch {
        /* offline / first visit — start fresh */
      }
    })();
  }, [open, loadedHistory, scrollToBottom]);

  // Keep the input focused when the panel opens and after replies finish.
  useEffect(() => {
    if (open && !streaming) inputRef.current?.focus();
  }, [open, streaming]);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || streaming) return;
      const session = sessionRef.current || getChatSessionId();

      setInput("");
      setMessages((prev) => [...prev, { role: "user", content: trimmed }, { role: "assistant", content: "" }]);
      setStreaming(true);
      scrollToBottom();

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId: session, surface, userId, message: trimmed }),
        });

        if (!res.ok || !res.body) {
          const fallback =
            res.status === 429
              ? "We're getting a lot of questions right now — please try again in a moment, or reach us on WhatsApp."
              : "Sorry, I couldn't respond just now. Please try again, or contact us on WhatsApp.";
          setMessages((prev) => {
            const next = [...prev];
            next[next.length - 1] = { role: "assistant", content: fallback };
            return next;
          });
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let acc = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += decoder.decode(value, { stream: true });
          setMessages((prev) => {
            const next = [...prev];
            next[next.length - 1] = { role: "assistant", content: acc };
            return next;
          });
          scrollToBottom();
        }

        // Once the full reply is in, look for the hidden lead block and, if
        // present, save it (once per session) — never interrupts the chat.
        void saveLeadFromReply(acc);
      } catch {
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = {
            role: "assistant",
            content: "Sorry, something went wrong. Please try again or contact us on WhatsApp.",
          };
          return next;
        });
      } finally {
        setStreaming(false);
        scrollToBottom();
      }
    },
    [streaming, surface, userId, scrollToBottom, saveLeadFromReply],
  );

  const startNew = useCallback(() => {
    sessionRef.current = resetChatSession();
    setMessages([]);
    inputRef.current?.focus();
  }, []);

  return (
    <>
      {/* Launcher + proactive teaser */}
      {!open && (
        <div className="fixed bottom-4 left-4 z-50 flex flex-col items-start gap-2 sm:bottom-6 sm:left-6">
          {showTeaser && (
            <div className="relative max-w-[240px] rounded-2xl rounded-bl-sm border border-border bg-background px-3.5 py-2.5 pr-7 text-sm text-foreground shadow-xl shadow-black/20">
              <button
                type="button"
                onClick={dismissTeaser}
                aria-label="Dismiss"
                className="absolute right-1.5 top-1.5 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <p className="font-medium">Need help with a loan?</p>
              <p className="text-muted-foreground">Ask me anything — I'm Meera.</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              dismissTeaser();
            }}
            aria-label="Chat with Meera, the CredUnique Advisor"
            className="flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-2xl shadow-black/25 ring-1 ring-black/5 transition-transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-foreground/15 text-xs font-bold text-primary-foreground ring-2 ring-gold">
              M
            </span>
            <span className="hidden sm:inline">Ask Meera</span>
          </button>
        </div>
      )}

      {/* Panel */}
      {open && (
        <div className="fixed inset-x-3 bottom-3 z-50 flex max-h-[80vh] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl shadow-black/30 sm:inset-x-auto sm:bottom-6 sm:left-6 sm:h-[560px] sm:w-[380px]">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 bg-primary px-4 py-3 text-primary-foreground">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/15 text-sm font-bold text-primary-foreground ring-2 ring-gold">
                M
              </div>
              <div className="leading-tight">
                <p className="text-sm font-semibold">Meera</p>
                <p className="text-[11px] text-primary-foreground/70">Your CredUnique Advisor</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={startNew}
                aria-label="Start a new conversation"
                className="rounded-md p-1.5 text-primary-foreground/80 transition-colors hover:bg-primary-foreground/15 hover:text-primary-foreground"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="rounded-md p-1.5 text-primary-foreground/80 transition-colors hover:bg-primary-foreground/15 hover:text-primary-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-muted/30 px-3 py-4">
            {messages.length === 0 && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Hi! I'm Meera, your CredUnique Advisor. Ask me about our services, loan guidance, or how we work.
                </p>
                <div className="flex flex-col gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-left text-sm text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div
                key={i}
                className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
              >
                {m.role === "user" ? (
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-sm text-primary-foreground">
                    {m.content}
                  </div>
                ) : (
                  <div className="max-w-[90%] text-sm text-foreground">
                    {m.content ? (
                      <div className="prose prose-sm max-w-none prose-p:my-1.5 prose-ul:my-1.5 prose-li:my-0.5 prose-headings:my-2 prose-a:text-primary">
                        <ReactMarkdown>{stripLeadBlock(m.content)}</ReactMarkdown>
                      </div>
                    ) : (
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-end gap-2 border-t border-border bg-background p-3"
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              rows={1}
              placeholder="Ask about loans, banking, our process…"
              className="max-h-28 min-h-[40px] flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </form>
          <p className="px-3 pb-2 text-center text-[10px] text-muted-foreground">
            AI advisor — general guidance only, not a lending decision.
          </p>
        </div>
      )}
    </>
  );
}
