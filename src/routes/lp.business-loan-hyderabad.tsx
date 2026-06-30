import { createFileRoute } from "@tanstack/react-router";
import { LandingTemplate } from "@/components/lp/LandingTemplate";
import { LP_OFFERS } from "@/lib/lp/offers";

const offer = LP_OFFERS["business-loan-hyderabad"];

export const Route = createFileRoute("/lp/business-loan-hyderabad")({
  head: () => ({
    meta: [
      { title: offer.metaTitle },
      { name: "description", content: offer.metaDescription },
      // Conversion-only paid page — keep out of the organic index so it never
      // competes with the SEO page /business-loan-consultant-hyderabad.
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: offer.metaTitle },
      { property: "og:description", content: offer.metaDescription },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.credunique.com/lp/business-loan-hyderabad" },
    ],
    links: [{ rel: "canonical", href: "https://www.credunique.com/lp/business-loan-hyderabad" }],
  }),
  component: () => <LandingTemplate offer={offer} />,
});
