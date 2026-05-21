import { MessageCircle } from "lucide-react";
import { waLink } from "@/lib/contact";

export function StickyWhatsApp() {
  return (
    <a
      href={waLink()}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat on WhatsApp"
      className="group fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[var(--whatsapp)] px-4 py-3 text-sm font-semibold text-[var(--whatsapp-foreground)] shadow-2xl shadow-black/25 ring-1 ring-black/5 transition-transform hover:-translate-y-0.5 active:translate-y-0 sm:bottom-6 sm:right-6"
    >
      <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-[var(--whatsapp)]/40" aria-hidden />
      <MessageCircle className="size-5" />
      <span className="hidden sm:inline">Chat with us</span>
    </a>
  );
}
