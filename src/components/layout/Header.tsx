import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { waLink } from "@/lib/contact";
import { trackContact } from "@/lib/meta-pixel";
import { trackAdsConversion } from "@/lib/ga4";
import logoHorizontal from "@/assets/logo-horizontal.svg";

const nav = [
  { label: "Home", to: "/" },
  { label: "Services", to: "/services" },
  { label: "Partner Program", to: "/partners" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

export function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6 md:h-24 lg:h-28 lg:px-8">
        <Link to="/" aria-label="CredUnique — Home" className="flex items-center py-2">
          <img
            src={logoHorizontal}
            alt="CredUnique — Strategic Loan Guidance"
            width={1648}
            height={424}
            className="hidden h-12 w-auto md:block lg:h-14"
          />
          <img
            src={logoHorizontal}
            alt="CredUnique"
            width={1648}
            height={424}
            className="h-11 w-auto md:hidden"
          />
        </Link>


        <nav className="hidden items-center gap-10 md:flex">

          {nav.map((n) => (
            <Link
              key={n.label}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              activeProps={{
                className:
                  "text-primary after:scale-x-100 after:opacity-100",
              }}
              className="relative text-sm font-medium text-foreground/70 transition-colors hover:text-primary after:absolute after:left-0 after:-bottom-1.5 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-accent after:opacity-0 after:transition-transform after:duration-200"
            >
              {n.label}
            </Link>
          ))}
          <a
            href={waLink()}
            target="_blank"
            rel="noreferrer"
            onClick={() => {
              trackContact({ content_name: "Header WhatsApp" });
              trackAdsConversion("lead", { content_name: "Header WhatsApp" });
            }}
          >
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
                <img src={logoHorizontal} alt="CredUnique" width={1648} height={424} className="h-14 w-auto" />
              </SheetTitle>
              <div className="flex flex-col gap-1">
                {nav.map((n) => (
                  <Link
                    key={n.label}
                    to={n.to}
                    activeOptions={{ exact: n.to === "/" }}
                    activeProps={{
                      className:
                        "bg-muted text-primary border-l-2 border-accent",
                    }}
                    onClick={() => setOpen(false)}
                    className="rounded-md border-l-2 border-transparent px-3 py-2 text-base font-medium text-foreground hover:bg-muted"
                  >
                    {n.label}
                  </Link>
                ))}
                <a
                  href={waLink()}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4"
                  onClick={() => {
                    trackContact({ content_name: "Mobile Menu WhatsApp" });
                    trackAdsConversion("lead", { content_name: "Mobile Menu WhatsApp" });
                    setOpen(false);
                  }}
                >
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
