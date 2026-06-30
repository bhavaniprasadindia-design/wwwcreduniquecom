import { createFileRoute } from "@tanstack/react-router";
import { LandingTemplate } from "@/components/lp/LandingTemplate";
import { LP_OFFERS } from "@/lib/lp/offers";

const offer = LP_OFFERS["lap-hyderabad"];

export const Route = createFileRoute("/lp/lap-hyderabad")({
  head: () => ({
    meta: [
      { title: offer.metaTitle },
      { name: "description", content: offer.metaDescription },
      // Conversion-only paid page — keep out of the organic index so it never
      // competes with the SEO page /loan-against-property-hyderabad.
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: offer.metaTitle },
      { property: "og:description", content: offer.metaDescription },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.credunique.com/lp/lap-hyderabad" },
    ],
    links: [{ rel: "canonical", href: "https://www.credunique.com/lp/lap-hyderabad" }],
  }),
  component: () => <LandingTemplate offer={offer} />,
});
