/**
 * Client-safe helpers for the advisor chat session.
 *
 * A conversation is keyed by an unguessable session id stored in localStorage,
 * so an anonymous public visitor keeps one continuous conversation across
 * reloads and route changes without needing an account. Signed-in Studio users
 * still get the same continuity; the server also stamps their user id.
 */

const SESSION_KEY = "cu_advisor_session_id";

export function getChatSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = window.localStorage.getItem(SESSION_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `s_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      window.localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return `s_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  }
}

export function resetChatSession(): string {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(SESSION_KEY);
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
