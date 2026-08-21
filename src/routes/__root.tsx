import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";

import appCss from "../styles.css?url";
import { META_PIXEL_BASE_SNIPPET, trackPageView } from "@/lib/meta-pixel";
import {
  GA4_BASE_SNIPPET,
  GA4_MEASUREMENT_ID,
  GOOGLE_ADS_CONFIG_SNIPPET,
  trackPageView as trackGa4PageView,
} from "@/lib/ga4";
import { AdvisorChat } from "@/components/chat/AdvisorChat";
import { FloatingContactBar } from "@/components/layout/FloatingContactBar";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "CredUnique — Independent Loan & Banking Advisory" },
      { name: "description", content: "Independent loan and banking advisory for Indian businesses and professionals — we advise before we connect you to a lender, not after." },
      { property: "og:site_name", content: "CredUnique" },
      { property: "og:title", content: "CredUnique — Independent Loan & Banking Advisory" },
      { property: "og:description", content: "Independent loan and banking advisory for Indian businesses and professionals — we advise before we connect you to a lender, not after." },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "en_IN" },
      { property: "og:url", content: "https://www.credunique.com/" },
      { property: "og:image", content: "https://www.credunique.com/og-image.jpg?v=3" },
      { property: "og:image:secure_url", content: "https://www.credunique.com/og-image.jpg?v=3" },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "CredUnique — Strategic Loan Guidance" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "CredUnique — Independent Loan & Banking Advisory" },
      { name: "twitter:description", content: "Independent loan and banking advisory for Indian businesses and professionals — we advise before we connect you to a lender, not after." },
      { name: "twitter:image", content: "https://www.credunique.com/og-image.jpg?v=3" },
      { name: "twitter:image:alt", content: "CredUnique — Strategic Loan Guidance" },
      { name: "theme-color", content: "#0f1b3d" },
      { name: "google-site-verification", content: "5JvEQrwCR_cFsVk_s-RKOCL1ORGLCupy4-oXjDTHis8" },
      { name: "facebook-domain-verification", content: "tbcesn62ntm55jag6dvkr7pk0ficah" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap" },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16x16.png" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/site.webmanifest" },
      // Calendly popup widget stylesheet — powers the in-page booking popup
      // opened by the "Free Consultation" buttons (openCalendly in contact.ts).
      // Warm up the Calendly connections early: assets.calendly.com serves the
      // widget script/css, and calendly.com serves the actual booking iframe.
      // Preconnecting both means the popup's iframe opens near-instantly instead
      // of paying DNS + TLS + TCP cost only after the user clicks.
      { rel: "preconnect", href: "https://assets.calendly.com", crossOrigin: "anonymous" },
      { rel: "preconnect", href: "https://calendly.com", crossOrigin: "anonymous" },
      { rel: "dns-prefetch", href: "https://calendly.com" },
      { rel: "stylesheet", href: "https://assets.calendly.com/assets/external/widget.css" },

    ],
    scripts: [
      // Meta Pixel base code (frontend only). Initialises the pixel; PageView
      // is fired on each route change by the in-app tracker below.
      { children: META_PIXEL_BASE_SNIPPET },
      // Google Analytics 4 (gtag.js) loader + init. Automatic page_view is
      // disabled in the snippet; page_view is fired on each route change by the
      // in-app tracker so SPA navigations are counted without duplicates.
      { src: `https://www.googletagmanager.com/gtag/js?id=${GA4_MEASUREMENT_ID}`, async: true },
      { children: GA4_BASE_SNIPPET },
      // Google Ads tag — registers the AW- conversion id on the shared gtag
      // loader. Empty (no script) until a Google Ads id is pasted into ga4.ts.
      ...(GOOGLE_ADS_CONFIG_SNIPPET ? [{ children: GOOGLE_ADS_CONFIG_SNIPPET }] : []),
      // Calendly popup widget — powers the in-page booking popup opened by the
      // "Free Consultation" buttons (openCalendly in contact.ts). Loaded async
      // so it never blocks first paint; openCalendly falls back to a new tab if
      // this hasn't finished loading yet.
      { src: "https://assets.calendly.com/assets/external/widget.js", async: true },
      // NOTE: the Zoho scripts (PageSense + SalesIQ) are deliberately NOT listed
      // here. Rendering them through the router's scripts array caused them to be
      // injected/executed twice (SSR markup + client hydration), which re-ran the
      // widgets and made the Zoho cookie-consent banner and SalesIQ
      // "accept terms and proceed" prompt re-appear repeatedly. They are now
      // injected exactly once per page load by <ZohoScripts /> below.
    ],




  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function AnalyticsPageView() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    trackPageView();
    trackGa4PageView(pathname);
  }, [pathname]);

  return null;
}

/**
 * Zoho PageSense + SalesIQ loader.
 *
 * Injected once per page load, guarded by element ids, so the widgets can never
 * be initialised twice. Double initialisation was making Zoho's cookie-consent
 * banner and the SalesIQ "accept document terms and proceed" prompt re-appear
 * over and over during a visitor's session.
 *
 * SalesIQ is intentionally skipped on /studio/* routes — Vaikunta Studio is an
 * internal creative tool with no external visitors, so the chat bubble has no
 * place there. PageSense is also skipped on /studio/* for the same reason.
 */
function ZohoScripts() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isStudioRoute = pathname.startsWith("/studio");

  // Show / hide an ALREADY-mounted SalesIQ widget. Needed because this is an
  // SPA: a visitor can load a public page (widget injected) and then
  // client-side-navigate into /studio without a reload, so simply not adding
  // the script is not enough — the live widget must be actively hidden.
  useEffect(() => {
    const STYLE_ID = "zsiq-hide-style";

    const applyVisibility = () => {
      const w = window as unknown as {
        $zoho?: {
          salesiq?: {
            floatbutton?: { visible?: (mode: "show" | "hide") => void };
            floatwindow?: { visible?: (mode: "show" | "hide") => void };
            chatwindow?: {
              visible?: (mode: "show" | "hide") => void;
              close?: () => void;
              minimize?: () => void;
            };
            chat?: { close?: () => void };
          };
        };
      };
      const siq = w.$zoho?.salesiq;
      const mode = isStudioRoute ? "hide" : "show";
      try {
        // On Studio routes the widget can already be AUTO-OPENED (Zoho-side
        // setting), so hiding the launcher button alone is not enough — the
        // open conversation window has to be closed/hidden as well.
        if (isStudioRoute) {
          siq?.chatwindow?.close?.();
          siq?.chatwindow?.minimize?.();
          siq?.chat?.close?.();
        }
        siq?.chatwindow?.visible?.(mode);
        siq?.floatwindow?.visible?.(mode);
        siq?.floatbutton?.visible?.(mode);
      } catch {
        // SalesIQ not ready yet — the CSS fallback below still hides it.
      }
      return Boolean(siq?.floatbutton?.visible);
    };

    // CSS fallback so every part of the widget disappears instantly even if the
    // SalesIQ API isn't ready yet (or its method names change on Zoho's side).
    // Verified against the live rendered markup: the CLOSED launcher is
    // #zsiq_float / #zs_fl_close, and the OPEN conversation panel is
    // #zsiq_chat_wrap wrapping the #siq_chatwindow iframe, inside a
    // .zsiq_theme1 container. The prefix selectors cover any sibling nodes
    // Zoho adds later.
    const existingStyle = document.getElementById(STYLE_ID);
    if (isStudioRoute) {
      if (!existingStyle) {
        const style = document.createElement("style");
        style.id = STYLE_ID;
        style.textContent =
          '#zsiq_float,#zs_fl_close,#zsiq_agtpic,#zsiq_chat_wrap,#siq_chatwindow,#siqiframe,#zsiqchat,.zsiq_floatmain,.siqembed,.chat-iframe-wrap,[class*="zsiq_theme"],[id^="zsiq"],[id^="siq_"],[class^="zsiq"]{display:none !important;visibility:hidden !important;opacity:0 !important;pointer-events:none !important;}';
        document.head.appendChild(style);
      }
    } else if (existingStyle) {
      existingStyle.remove();
    }

    // Retry: on a fresh load the widget script may still be loading, and Zoho's
    // auto-open can fire seconds after the API becomes available, so keep
    // re-applying for a while instead of stopping at the first success.
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      applyVisibility();
      if (tries > 60) window.clearInterval(timer);
    }, 250);
    applyVisibility();
    return () => window.clearInterval(timer);
  }, [isStudioRoute]);


  useEffect(() => {
    if (isStudioRoute) return;

    // Zoho Marketing Automation (PageSense) — visitor tracking + cookie consent.
    if (!document.getElementById("zps-script")) {
      const ps = document.createElement("script");
      ps.id = "zps-script";
      ps.src = "https://cdn-in.pagesense.io/js/60077369991/57f6aff992a74692b68d798ccba1a370.js";
      ps.async = true;
      document.head.appendChild(ps);
    }

    // Zoho SalesIQ live chat — the only floating chat widget on the site.
    if (!document.getElementById("zsiqscript")) {
      const w = window as unknown as { $zoho?: { salesiq?: { ready?: () => void } } };
      w.$zoho = w.$zoho || {};
      w.$zoho.salesiq = w.$zoho.salesiq || { ready: () => {} };

      const siq = document.createElement("script");
      siq.id = "zsiqscript";
      siq.src =
        "https://salesiq.zohopublic.in/widget?wc=siq3eb2ad43317dcd95ed79ecd436a6104a7049601725d27ef4a1a4f1cd3532f1b60f67bae6346c6698775e04054e82ff26";
      siq.defer = true;
      document.body.appendChild(siq);
    }
  }, [isStudioRoute]);

  return null;
}



function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  // Zoho SalesIQ is now the only floating chat/contact widget on the site, so
  // both the floating contact bar and Nithya (AdvisorChat) are hidden site-wide.
  // Components are kept intact so they can be re-enabled by flipping these flags.
  useRouterState({ select: (s) => s.location.pathname });
  const hideContactBar = true;
  const hideNithya = true;


  return (
    <QueryClientProvider client={queryClient}>
      <AnalyticsPageView />
      <ZohoScripts />
      <Outlet />
      {!hideContactBar && <FloatingContactBar />}
      {!hideNithya && <AdvisorChat surface="public" />}
    </QueryClientProvider>
  );
}
