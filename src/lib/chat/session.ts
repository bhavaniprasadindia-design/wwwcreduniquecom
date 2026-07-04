/**
 * Client-safe helpers for the advisor chat session.
 *
 * A conversation is keyed by an unguessable session id stored in localStorage,
 * so an anonymous public visitor keeps one continuous conversation across
 * reloads and route changes without needing an account. Signed-in Studio users
 * still get the same continuity; the server also stamps their user id.
 *
 * Sessions are per-browser/per-device (localStorage only — never shared across
 * devices), and they auto-expire after 48h of inactivity so a genuinely new
 * visit — or a repeat tester — always starts clean rather than resuming a
 * days/weeks-old thread.
 */

const SESSION_KEY = "cu_advisor_session_id";
const LAST_ACTIVE_KEY = "cu_advisor_last_active";

/** Inactivity window after which a stored session is discarded (7 days). */
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `s_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

function writeLastActive(now: number): void {
  try {
    window.localStorage.setItem(LAST_ACTIVE_KEY, String(now));
  } catch {
    /* ignore */
  }
}

export function getChatSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    const now = Date.now();
    let id = window.localStorage.getItem(SESSION_KEY);

    // Expire a stale session (no activity for > TTL) and start fresh.
    if (id) {
      const raw = window.localStorage.getItem(LAST_ACTIVE_KEY);
      const lastActive = raw ? Number(raw) : NaN;
      const expired = !Number.isFinite(lastActive) || now - lastActive > SESSION_TTL_MS;
      if (expired) {
        window.localStorage.removeItem(SESSION_KEY);
        window.localStorage.removeItem(LAST_ACTIVE_KEY);
        id = null;
      }
    }

    if (!id) {
      id = newId();
      window.localStorage.setItem(SESSION_KEY, id);
      writeLastActive(now);
    } else if (!window.localStorage.getItem(LAST_ACTIVE_KEY)) {
      // Backfill for sessions created before expiry tracking existed.
      writeLastActive(now);
    }
    return id;
  } catch {
    return newId();
  }
}

/**
 * Mark the current session as active now. Call on every message sent so an
 * ongoing conversation keeps its 48h window rolling forward.
 */
export function touchChatSession(): void {
  if (typeof window === "undefined") return;
  writeLastActive(Date.now());
}

export function resetChatSession(): string {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(SESSION_KEY);
      window.localStorage.removeItem(LAST_ACTIVE_KEY);
    } catch {
      /* ignore */
    }
  }
  return getChatSessionId();
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}
