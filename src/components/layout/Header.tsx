import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { waLink } from "@/lib/contact";
import logoHorizontal from "@/assets/logo-horizontal-transparent.png";
import logoMark from "@/assets/logo-mark-transparent.png";
void logoMark;

const nav = [
  { label: "Home", to: "/" },
  { label: "Services", to: "/" },
  { label: "About", to: "/" },
  { label: "Contact", to: "/contact" },
];

export function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-24 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" aria-label="CredUnique — Home" className="flex items-center py-2">
          <img
            src={logoHorizontal}
            alt="CredUnique — Strategic Loan Guidance"
            className="hidden h-16 w-auto md:block lg:h-[68px]"
          />
          <img
            src={logoHorizontal}
            alt="CredUnique"
            className="h-12 w-auto md:hidden"
          />
        </Link>


        <nav className="hidden items-center gap-10 md:flex">

          {nav.map((n) => (
            <Link
              key={n.label}
              to={n.to}
              className="text-sm font-medium text-foreground/80 transition-colors hover:text-primary"
            >
              {n.label}
            </Link>
          ))}
          <a href={waLink()} target="_blank" rel="noreferrer">
            <Button className="bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90">
              <MessageCircle /> WhatsApp
            </Button>
          </a>
        </nav>

        <div className="md:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetTitle className="mb-6 flex items-center">
                <img src={logoHorizontal} alt="CredUnique" className="h-8 w-auto" />
              </SheetTitle>
              <div className="flex flex-col gap-1">
                {nav.map((n) => (
                  <Link
                    key={n.label}
                    to={n.to}
                    onClick={() => setOpen(false)}
                    className="rounded-md px-3 py-2 text-base font-medium text-foreground hover:bg-muted"
                  >
                    {n.label}
                  </Link>
                ))}
                <a href={waLink()} target="_blank" rel="noreferrer" className="mt-4">
                  <Button className="w-full bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90">
                    <MessageCircle /> Talk on WhatsApp
                  </Button>
                </a>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
