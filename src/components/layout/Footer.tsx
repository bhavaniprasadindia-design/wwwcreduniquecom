import { Link } from "@tanstack/react-router";
import { Facebook, Instagram, Linkedin, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import {
  EMAIL_INFO,
  FACEBOOK_URL,
  INSTAGRAM_URL,
  LINKEDIN_URL,
  PARENT_COMPANY_NAME,
  PARENT_COMPANY_URL,
  PHONE,
  waLink,
} from "@/lib/contact";
import { trackContact } from "@/lib/meta-pixel";
import { trackAdsConversion } from "@/lib/ga4";
import logoHorizontalWhite from "@/assets/logo-horizontal-white.svg";

export function Footer() {
  return (
    <footer className="border-t border-border bg-primary text-primary-foreground">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div>
            <img
              src={logoHorizontalWhite}
              alt="CredUnique — Strategic Loan Guidance"
              width={1648}
              height={424}
              className="h-10 w-auto sm:h-12"
            />
            <p className="mt-2 text-[10px] font-medium uppercase tracking-[0.22em] text-primary-foreground/65">
              Strategic Loan Guidance
            </p>

            <p className="mt-6 text-sm leading-relaxed text-primary-foreground/75">
              Strategic loan guidance, business banking solutions and financial advisory services
              for individuals, professionals and businesses across India.
            </p>
            <p className="mt-4 text-xs text-primary-foreground/55">
              CredUnique is a brand of{" "}
              <a
                href={PARENT_COMPANY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline-offset-2 hover:text-primary-foreground hover:underline"
              >
                {PARENT_COMPANY_NAME}
              </a>
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold">Quick Links</h4>
            <ul className="mt-4 space-y-2 text-sm text-primary-foreground/75">
              {[
                { label: "Home", to: "/" },
                { label: "Services", to: "/services" },
                { label: "Credit Resolution & Funding Readiness", to: "/credit-resolution-funding-readiness" },
                { label: "Partner Program", to: "/partners" },
                { label: "About", to: "/about" },
                { label: "Contact", to: "/contact" },
              ].map((l) => (
                <li key={l.label}>
                  <Link to={l.to} className="hover:text-primary-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold">Contact</h4>
            <ul className="mt-4 space-y-3 text-sm text-primary-foreground/75">
              <li className="flex items-start gap-2">
                <Phone className="mt-0.5 size-4 shrink-0" />
                <a
                  href={`tel:+91${PHONE}`}
                  className="hover:text-primary-foreground"
                  onClick={() => {
                    trackContact({ content_name: "Footer Call" });
                    trackAdsConversion("lead", { content_name: "Footer Call" });
                  }}
                >
                  +91 {PHONE}
                </a>
              </li>
              <li className="flex items-start gap-2">
                <MessageCircle className="mt-0.5 size-4 shrink-0" />
                <a
                  href={waLink()}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-primary-foreground"
                  onClick={() => {
                    trackContact({ content_name: "Footer WhatsApp" });
                    trackAdsConversion("lead", { content_name: "Footer WhatsApp" });
                  }}
                >
                  WhatsApp Chat
                </a>
              </li>
              <li className="flex items-start gap-2">
                <Mail className="mt-0.5 size-4 shrink-0" />
                <a href={`mailto:${EMAIL_INFO}`} className="hover:text-primary-foreground">
                  {EMAIL_INFO}
                </a>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                <span>India</span>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold">Follow</h4>
            <div className="mt-4 flex gap-3">
              <a
                href={FACEBOOK_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="flex size-9 items-center justify-center rounded-md border border-primary-foreground/20 hover:bg-primary-foreground/10"
              >
                <Facebook className="size-4" />
              </a>
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="flex size-9 items-center justify-center rounded-md border border-primary-foreground/20 hover:bg-primary-foreground/10"
              >
                <Instagram className="size-4" />
              </a>
              <a
                href={LINKEDIN_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn"
                className="flex size-9 items-center justify-center rounded-md border border-primary-foreground/20 hover:bg-primary-foreground/10"
              >
                <Linkedin className="size-4" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-primary-foreground/15 pt-6 text-xs text-primary-foreground/55 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} CredUnique. All rights reserved.</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link to="/privacy" className="hover:text-primary-foreground">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-primary-foreground">
              Terms &amp; Conditions
            </Link>
            <Link to="/disclaimer" className="hover:text-primary-foreground">
              Disclaimer
            </Link>
          </div>
        </div>
        <p className="mt-4 text-xs text-primary-foreground/70">
          Loans are subject to lender approval and applicable T&amp;Cs.
        </p>
      </div>
    </footer>
  );
}
